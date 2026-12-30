'use strict';
const isHu=Intl.DateTimeFormat().resolvedOptions().locale.startsWith('hu');
const fs=require('node:fs'),net=require('node:net'),http=require('node:http'),crypto=require('node:crypto');
const clean=x=>typeof x==='string'?x.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,125).replace(/[\ud800-\udbff]$/,''):'';
function activity(x){
 if(!x||(!clean(x.title)&&!clean(x.artist)))return null;
 const title=clean(x.title)||'Spotify',artist=clean(x.artist),line=clean(x.line),composer=clean(x.composer);
 const cover=/^(?:spotify:image:|https:\/\/i\.scdn\.co\/image\/)([a-f0-9]{40})$/i.exec(clean(x.cover));
 const album=clean(x.album);
 const type=[0,2,3].includes(x.activityType)?x.activityType:2;
 const a={type,details:title.length===1?'♪ '+title:title,state:line.length>=2?line:clean('♪ '+(line||artist||album||'Spotify')),status_display_type:1};
 const tail=clean(x.tail);
 if(cover){
   const caption=clean([composer?(isHu?'Zeneszerző: ':'Composer: ')+composer:'',album,line?artist:''].filter(Boolean).join(' · '));
   a.assets={large_image:'https://i.scdn.co/image/'+cover[1],large_text:tail.length>=2?tail:tail?'…'+tail:caption.length>=2?caption:a.details};
 }else if(!line&&artist&&album)a.state=clean('♪ '+artist+' · '+album);
 if(!cover&&tail)a.state=clean(a.state+' '+tail);
 if(cover){
   a.assets.small_image='https://open.spotifycdn.com/cdn/images/favicon32.b64ecc03.png';
   a.assets.small_text='Spotify';
 }
 if(Number.isFinite(x.position)&&Number.isFinite(x.duration)&&x.position>=0&&x.position<x.duration&&x.duration<=86400000){
   const start=Math.floor((Date.now()-x.position)/1000);
   a.timestamps={start,end:start+Math.max(1,Math.round(x.duration/1000))};
 }
 return a;
}
function frame(op,obj){
 const b=Buffer.from(JSON.stringify(obj)),h=Buffer.alloc(8);
 h.writeUInt32LE(op);h.writeUInt32LE(b.length,4);return Buffer.concat([h,b]);
}
// Reserve scarce slots for longer lines before the oldest send expires.
function eligible(now,recent,starts,urgent=false){
 if(recent.length>=5)return false;
 if(urgent||!recent.length)return true;
 const elapsed=now-recent[recent.length-1];
 if(!starts)return elapsed>=[0,1500,2500,3500,4000][recent.length];
 if(elapsed<900)return false;
 const horizon=recent[0]+20200;
 const boundaries=starts.filter(t=>t>now&&t<horizon);
 if(!boundaries.length)return true;
 const remaining=boundaries[0]-now;
 if(remaining<400)return false;
 boundaries.push(horizon);
 let longer=0;
 for(let i=1;i<boundaries.length;i++){
   if(boundaries[i]-boundaries[i-1]>remaining+350)longer++;
 }
 return longer<5-recent.length;
}
// Search a bounded set of schedules, scoring milliseconds of visible lyrics.
// A second line earns less than the first, so sparse passages stay single.
function choose(rows,i,t,history,allowPair=true){
 const limit=t+30000;
 let beam=[{sent:history,score:0,first:0,covered:false}];
 for(let j=i;j<rows.length&&j<i+32&&rows[j][0]<limit;j++){
   const row=rows[j],next=rows[j+1],at=Math.max(t,row[0]);
   const end=Math.min(limit,next?.[0]??limit,row[2]>row[0]?row[2]:at+8000);
   const length=Math.max(0,end-at);
   const pair=allowPair&&next&&next[0]-at<=3500&&next[0]-at>=700&&end>=next[0]-250&&
     row[1].trim().length>=2&&next[1].trim().length>=2&&row[1].length<=29&&next[1].length<=29;
   const options=[];
   for(const state of beam){
     const sent=state.sent.filter(x=>at-x<20200);
     const {first,score,covered}=state;
     options.push({sent,first,score:score+(covered?length*.78:0),covered:false});
     if(covered||!row[1].trim()||length<350||sent.length>=5||at-sent.at(-1)<900)continue;
     const use=[...sent,at];
     options.push({sent:use,score:score+length,first:j===i?1:first,covered:false});
     if(pair)options.push({sent:use,score:score+length-180,first:j===i?2:first,covered:true});
   }
   // Retain capacity for later lines even if skipping currently scores less.
   options.sort((a,b)=>b.score-a.score);
   const seen=new Set();
   beam=options.filter(x=>{
     const key=x.sent.length*2+Number(x.covered);
     if(seen.has(key))return false;
     seen.add(key);return true;
   });
 }
 return beam[0].first;
}
function correctClock(old,id,origin,now){
 if(!old||old.meta.trackId!==id||Math.abs(old.origin-origin)>650)return {origin};
 const error=origin-old.origin;
 if(Math.abs(error)<80)return {origin:old.origin};
 if(Number.isFinite(old.sample)&&Math.abs(old.sample-origin)<100){
   if(now-old.sampleTime<80)return {origin:old.origin,sample:old.sample,sampleTime:old.sampleTime};
   return {origin:(old.sample+origin)/2};
 }
 return {origin:old.origin,sample:origin,sampleTime:now};
}
function parseLrc(text){
 const result=[],offset=Number(text.match(/\[offset:([+-]?\d+)\]/i)?.[1]||0);
 for(const row of text.split(/\r?\n/)){
   const pattern=/\[(\d{1,3}):([0-5]\d)(?:[.:](\d{1,3}))?\]/g;
   const words=clean(row.replace(pattern,''));
   for(const [,m,s,f=''] of row.matchAll(pattern)){
     result.push([(Number(m)*60+Number(s))*1000+Number(f.padEnd(3,'0'))-offset,words]);
   }
 }
 return result.sort((a,b)=>a[0]-b[0]);
}
const LIMIT=500_000_000;
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9]{22}$/.test(id);
// Spotify IDs are case sensitive, even on Windows.
function diskCache(root,limit=LIMIT){
 const dir=root+'/Cache';
 function prepare(){
   for(const path of [root,dir]){
     if(!fs.existsSync(path))fs.mkdirSync(path);
     if(!fs.lstatSync(path).isDirectory())throw Error('Unsafe cache directory');
   }
 }
 function file(id){
   if(!validId(id))throw Error('Invalid track');
   return dir+'/'+Buffer.from(id).toString('hex')+'.json';
 }
 function stats(){
   prepare();
   let bytes=0,count=0;
   for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
     if(!entry.isFile()||!/^([a-f0-9]{44})\.json$/.test(entry.name))continue;
     bytes+=fs.lstatSync(dir+'/'+entry.name).size;count++;
   }
   return {bytes,count,limit};
 }
 function read(id){
   const path=file(id);
   if(!fs.existsSync(path))return;
   const stat=fs.lstatSync(path);
   if(!stat.isFile()||stat.size>4194304)throw Error('Invalid file');
   return JSON.parse(fs.readFileSync(path,'utf8'));
 }
 function put(id,song){
   const path=file(id);
   if(![song?.synced,song?.karaoke,song?.unsynced].some(a=>Array.isArray(a)&&a.length))return 422;
   prepare();
   const body=JSON.stringify(song);
   if(fs.existsSync(path)){
     const prior=read(id);
     if(JSON.stringify(prior)===body)return 200;
     return 409;
   }
   if(stats().bytes+Buffer.byteLength(body)>limit)return 507;
   const tmp=path+'.'+crypto.randomUUID()+'.tmp';
   try{
     fs.writeFileSync(tmp,body,{flag:'wx',flush:true});
     if(fs.readFileSync(tmp,'utf8')!==body)throw Error('Verification failed');
     fs.renameSync(tmp,path);
     if(active?.id===id)active=null;
   }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
   return 201;
 }
 let active;
 function timeline(id){
   const now=performance.now();
   if(active?.id===id&&now<active.until)return active.rows;
   const rows=loadRows(id);
   active={id,rows,until:now+15000};
   return rows;
 }
 function loadRows(id){
   if(!fs.existsSync(dir))return [];
   prepare();
   const song=read(id);
   const list=song?.synced?.length?song.synced:song?.karaoke;
   if(!Array.isArray(list))return [];
   return list.filter(r=>Number.isFinite(r?.startTime)).map(r=>[r.startTime,
     typeof r.text==='string'?r.text:Array.isArray(r.text)?r.text.map(w=>w?.word||'').join(''):'',r.endTime])
     .sort((a,b)=>a[0]-b[0]);
 }
 function matches(id,hash){
   try{
     prepare();
     const path=file(id),stat=fs.lstatSync(path);
     return stat.isFile()&&stat.size<=4194304&&crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex')===hash;
   }catch{return false}
 }
 return {stats,put,timeline,matches};
}
const disk=diskCache(__dirname+'/Lyrics');
let localKey='',checkedAt=0,localRows=[];
function localTimeline(data,now){
 if(!validId(data.trackId)||!Number.isFinite(data.position))return;
 const name=clean(data.artist+' - '+data.title).replace(/[<>:"/\\|?*]/g,'_');
 const key=data.trackId+name;
 if(key!==localKey||now-checkedAt>5000){
   localKey=key;checkedAt=now;localRows=[];
   for(const base of [data.trackId,name]){
     try{
       const file=__dirname+'/Lyrics/'+base+'.lrc';
       const stat=fs.lstatSync(file);
       if(!stat.isFile()||stat.size>524288)continue;
       localRows=parseLrc(fs.readFileSync(file,'utf8'));
       if(localRows.length)break;
     }catch{}
   }
 }
 return localRows;
}
// Anchor each confirmed playback position to a monotonic clock. Seeking
// in either direction and skipped timer ticks use the same binary search.
function lineAt(clock,now){
 const t=now-clock.origin+clock.lead,rows=clock.rows;
 let lo=0,hi=rows.length;
 while(lo<hi){
   const mid=(lo+hi)>>1;
   if(rows[mid][0]<=t)lo=mid+1;else hi=mid;
 }
 const row=rows[lo-1];
 const ended=row&&row[2]>row[0]&&t>=row[2];
 return {index:lo,ended:!!ended,text:ended?'':row?.[1]||''};
}
function splitRow(text){
 const str=clean(text);
 if(str.length<=29)return {line:str,tail:''};
 const i=str.lastIndexOf(' ',29);
 return i>0?{line:str.slice(0,i),tail:str.slice(i+1)}:{line:str,tail:''};
}
function main(){
 const id=process.argv[2]||'',preview=id==='0';
 if(!preview&&!/^\d{17,20}$/.test(id))throw Error((isHu?'Érvénytelen Application ID':'Invalid Application ID'));
 const pair=fs.readFileSync(__dirname+'/pair.txt','utf8').trim();
 if(!/^[a-f0-9]{64}$/.test(pair))throw Error((isHu?'Futtasd a telepítőt.':'Run setup first.'));
 let desired=null,seen=0,sent='null',ready=preview,sock,nonce='',deadline=0;
 const recent=[];
 let paired=null,decision=null,plan=null,previous=null,clock=null,cache=null;
 function advance(now){
   if(!clock)return;
   if(now>=clock.end){desired=plan=clock=cache=null;return}
   if(!clock.rows.length){
     if(now-seen>15000&&!clock.metadataOnly){
       clock.metadataOnly=true;
       desired={...activity({...clock.meta,line:'',tail:''}),timestamps:clock.timestamps};
       plan=null;
     }
     return;
   }
   const {index,ended,text}=lineAt(clock,now);
   if(index===clock.index&&ended===clock.ended)return;
   clock.index=index;clock.ended=ended;
   const card=activity({...clock.meta,...splitRow(text)});
   card.timestamps=clock.timestamps;
   desired=card;
   plan={index:index-1,timed:!!text,starts:clock.rows.slice(index,index+32).map(r=>clock.origin+r[0]-clock.lead)};
 }
 let lastImport=null;
 const server=http.createServer((req,res)=>{
   const end=(n,result)=>{res.writeHead(n,{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Private-Network':'true','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'});res.end(result&&JSON.stringify(result))};
   if(req.headers.host!=='127.0.0.1:38764'||req.url!=='/'+pair)return end(403);
   if(req.method==='OPTIONS')return end(204);
   if(req.method!=='POST'||!(Number(req.headers['content-length'])<=4194304))return end(400);
   let body='';req.setEncoding('utf8');req.on('data',s=>body+=s);
   req.on('end',()=>{try{
     const data=JSON.parse(body);
     if(data?.disk){
       if(data.disk==='stats')return end(200,{...disk.stats(),lastImport});
       if(data.disk==='check'&&Array.isArray(data.entries)&&data.entries.length<=16){
         const same=data.entries.filter(x=>validId(x?.id)&&disk.matches(x.id,x.hash)).map(x=>x.id);
         return end(200,{same});
       }
       if(data.disk==='finish'){
         const {total,verified}=data;
         if(!Number.isSafeInteger(total)||!Number.isSafeInteger(verified)||verified<0||verified>total)return end(400);
         lastImport={total,verified};
         return end(200,lastImport);
       }
       if(!validId(data.id)||!['import','save'].includes(data.disk))return end(400);
       const code=disk.put(data.id,data.song);
       if(code===409||code===422)return end(200,{verified:false});
       return end(code,{verified:code===200||code===201});
     }
     const now=performance.now();
     let rows=[],lead=1000;
     if(data){
       if(Number.isInteger(data.revision)){
         if(Array.isArray(data.sheet)){
           const timed=data.sheet.filter(r=>Array.isArray(r)&&Number.isFinite(r[0])&&typeof r[1]==='string')
             .sort((a,b)=>a[0]-b[0]);
           cache={id:data.trackId,rev:data.revision,rows:timed};
         }
         if(!cache||cache.id!==data.trackId||cache.rev!==data.revision)return end(409);
         rows=cache.rows;
         if(Number.isFinite(data.delay))lead+=data.delay;
         delete data.sheet;
       }
       const local=localTimeline(data,now);
       if(local?.length){rows=local;lead=1000}
       else if(!rows.length&&validId(data.trackId)){
         try{rows=disk.timeline(data.trackId)}catch{}
       }
       if(Number.isFinite(data.offset))lead-=Math.max(-5000,Math.min(5000,data.offset));
       if(!data.tail)Object.assign(data,splitRow(data.line));
     }else cache=null;
     const update=activity(data);
     if(update?.timestamps&&desired?.timestamps&&update.details===desired.details&&
        Math.abs(update.timestamps.start-desired.timestamps.start)<=1&&
        Math.abs(update.timestamps.end-desired.timestamps.end)<=1)update.timestamps=desired.timestamps;
     const prior=clock;
     desired=update;seen=now;plan=null;clock=null;
     if(update?.timestamps){
       const corrected=correctClock(prior,data.trackId,now-data.position,now);
       const origin=corrected.origin;
       clock={...corrected,end:origin+data.duration,lead,rows,meta:data,timestamps:update.timestamps};
       if(rows.length){advance(now);return end(204)}
     }
     const f=data?.forecast;
     if(update&&Array.isArray(f?.starts)&&f.starts.length&&f.starts.length<=32&&
       f.starts.every((t,i)=>Number.isFinite(t)&&t>0&&t<=20200&&(!i||t>f.starts[i-1]))){
       const next=activity({...data,line:f.line,tail:f.tail});
       next.timestamps=update.timestamps;
       plan={starts:f.starts.map(t=>seen+t),next};
     }
     end(204)
   }catch{end(400)}});
 });
 server.on('error',()=>fail((isHu?'A helyi port foglalt.':'Local port already in use.')));
 function fail(s){console.error(s);process.exit(1)}
 function start(){
   ready=true;
   server.listen(38764,'127.0.0.1',()=>console.log(preview?(isHu?'ELŐNÉZET • Nincs Discord-kapcsolat.':'PREVIEW • Discord disconnected.'):(isHu?'Discord csatlakoztatva. Válassz dalt a Lyrics Plusban. Ctrl+C: kilépés.':'Discord connected. Select a track. Ctrl+C to exit.')));
 }
 function connect(i){
   if(i>=10)fail((isHu?'Indítsd el az asztali Discordot.':'Open Discord desktop.'));
   const s=net.connect('\\\\?\\pipe\\discord-ipc-'+i);let buf=Buffer.alloc(0),opened=false;
   s.on('error',()=>{if(opened)fail((isHu?'Discord kapcsolati hiba.':'Discord connection error.'))});
   s.on('close',()=>{if(opened)fail((isHu?'A Discord bezárult.':'Discord closed.'));else connect(i+1)});
   s.on('connect',()=>{opened=true;sock=s;deadline=performance.now()+10000;s.write(frame(0,{v:1,client_id:id}))});
   s.on('data',chunk=>{
     buf=Buffer.concat([buf,chunk]);
     while(buf.length>=8){
       const op=buf.readUInt32LE(),len=buf.readUInt32LE(4);
       if(len>1048576)fail((isHu?'Érvénytelen Discord-csomag.':'Invalid Discord packet.'));
       if(buf.length<8+len)return;
       const msg=JSON.parse(buf.subarray(8,8+len));buf=buf.subarray(8+len);
       if(op===3){s.write(frame(4,msg));continue}
       if(op===2||msg.evt==='ERROR')fail((isHu?'A Discord elutasította a kérést. ':'Discord refused the request. ')+clean(msg.data?.message||msg.message));
       if(msg.evt==='READY'&&!ready){deadline=0;start()}
       if(nonce&&msg.nonce===nonce){deadline=0;nonce='';console.log(sent==='null'?(isHu?'Törölve.':'Cleared.'):(isHu?'Discord visszaigazolta a frissítést.':'Discord acknowledged the update.'))}
     }
   });
 }
 if(preview)start();else connect(0);
 setInterval(()=>{
   const now=performance.now();
   if(deadline&&now>deadline)fail((isHu?'Discord válaszidő túllépve.':'Discord timed out.'));
   if(clock)advance(now);
   else if(now-seen>15000){desired=null;plan=null}
   if(plan?.next&&now>=plan.starts[0]){
     desired=plan.next;plan.next=null;plan.starts.shift();
   }
   if(!ready||nonce||JSON.stringify(desired)===sent)return;
   while(recent.length&&now-recent[0]>=20200)recent.shift();
   if(recent.length>=5)return;
   const urgent=!desired||!previous||previous.type!==desired.type||previous.details!==desired.details||
     Math.abs(previous.timestamps?.start-desired.timestamps?.start)>2;
   if(clock&&plan?.timed){
     const {rows,origin,lead,meta}=clock,i=plan.index,t=now-origin+lead;
     const lineKey=j=>JSON.stringify([meta.trackId,meta.title,j,rows[j][0],rows[j][1],lead,desired.type,desired.assets?.large_image]);
     const key=lineKey(i);
     if(!urgent&&paired?.first===key&&rows[i+1]&&paired.second===lineKey(i+1))return;
     if(!urgent&&paired?.second===key)return;
     if(!urgent&&now-recent.at(-1)<900)return;
     if(!urgent&&decision?.key===key&&decision.until>now)return;
     const action=choose(rows,i,t,recent.map(x=>x-origin+lead),!!desired.assets);
     if(!urgent&&!action){
       decision={key,until:Math.min(now+750,(recent[0]??now)+20200)};
       return;
     }
     decision=null;paired=null;
     if(action===2&&desired.assets){
       paired={first:key,second:lineKey(i+1)};
       desired.assets.large_text=clean(rows[i+1][1]);
     }
   }else{
     if(!eligible(now,recent,plan?.starts,urgent))return;
     paired=decision=null;
   }
   previous=desired;
   sent=JSON.stringify(desired);
   if(preview){console.log(desired||(isHu?'Szünet':'Paused'));return}
   recent.push(now);nonce=crypto.randomUUID();deadline=now+10000;
   sock.write(frame(1,{cmd:'SET_ACTIVITY',args:{pid:process.pid,activity:desired},nonce}));
 },40);
}
module.exports={choose,correctClock,diskCache,activity,frame,eligible,parseLrc};
if(require.main===module)main();
