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
let localKey='',checkedAt=0,localRows=[];
function localTimeline(data,now){
 if(!/^[a-zA-Z0-9]{22}$/.test(data.trackId)||!Number.isFinite(data.position))return;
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
 let plan=null,previous=null,clock=null,cache=null;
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
   plan={starts:clock.rows.slice(index,index+32).map(r=>clock.origin+r[0]-clock.lead)};
 }
 const server=http.createServer((req,res)=>{
   const end=n=>{res.writeHead(n,{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Private-Network':'true','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'});res.end()};
   if(req.headers.host!=='127.0.0.1:38764'||req.url!=='/'+pair)return end(403);
   if(req.method==='OPTIONS')return end(204);
   if(req.method!=='POST'||!(Number(req.headers['content-length'])<=4194304))return end(400);
   let body='';req.setEncoding('utf8');req.on('data',s=>body+=s);
   req.on('end',()=>{try{
     const data=JSON.parse(body);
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
       if(!data.tail)Object.assign(data,splitRow(data.line));
     }else cache=null;
     const update=activity(data);
     if(update?.timestamps&&desired?.timestamps&&update.details===desired.details&&
        Math.abs(update.timestamps.start-desired.timestamps.start)<=1&&
        Math.abs(update.timestamps.end-desired.timestamps.end)<=1)update.timestamps=desired.timestamps;
     desired=update;seen=now;plan=null;clock=null;
     if(update?.timestamps){
       const origin=now-data.position;
       clock={origin,end:origin+data.duration,lead,rows,meta:data,timestamps:update.timestamps};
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
   if(!eligible(now,recent,plan?.starts,urgent))return;
   previous=desired;
   sent=JSON.stringify(desired);
   if(preview){console.log(desired||(isHu?'Szünet':'Paused'));return}
   recent.push(now);nonce=crypto.randomUUID();deadline=now+10000;
   sock.write(frame(1,{cmd:'SET_ACTIVITY',args:{pid:process.pid,activity:desired},nonce}));
 },40);
}
module.exports={activity,frame,eligible,parseLrc};
if(require.main===module)main();
