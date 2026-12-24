process.chdir(__dirname);
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),{EventEmitter}=require('node:events');
const {activity,frame}=require('./bridge.cjs');
const item={uri:'spotify:track:'+'x'.repeat(22),metadata:{artist_name:'Minta',title:'Teszt',image_url:'spotify:image:'+'f'.repeat(40)}};
let playing=true,txt='Első próbasor',tick,button,ok,payload;
const Spicetify={Player:{data:{item},isPlaying:()=>playing},PopupModal:{display(){},hide(){}}};
const document={createElement:()=>({style:{},append:(a,b,c)=>{ok=c;b.value='Szerző'}}),body:{appendChild:b=>button=b},querySelectorAll:()=>[{innerText:txt,getClientRects:()=>[1]}]};
const windowMock={Spicetify};vm.runInNewContext(fs.readFileSync('sorjel.js','utf8'),{window:windowMock,Spicetify,document,setInterval:f=>tick=f,AbortSignal,fetch:async(url,opt)=>{payload=JSON.parse(opt.body);return {ok:true}}});
(async()=>{
 await tick();assert.equal(payload.title,'Teszt');button.onclick();await tick();assert.equal(payload,null);button.onclick();ok.onclick();await tick();
 const act=activity(payload);assert.equal(act.state,txt);assert.match(act.assets.large_text,/Szerző/);assert.match(act.assets.large_image,/i\.scdn\.co/);
 assert.equal(activity({...payload,cover:'https://example.org'}).assets,undefined);
 txt='Második próbasor';await tick();assert.equal(payload.line,txt);
 playing=false;await tick();assert.equal(payload,null);
 playing=true;await tick();assert.equal(payload.line,txt);
 item.uri+='1';await tick();assert.equal(payload,null);
 item.uri='spotify:track:'+'y'.repeat(22);
 Spicetify.Player.getProgress=()=>83000;Spicetify.Player.getDuration=()=>225000;
 txt='Egy hosszabb tesztmondat a második sor ellenőrzéséhez';
 await tick();assert.equal(payload.composer,'');assert.equal(payload.line,'');
 await tick();const wrapped=activity(payload);
 assert.equal(wrapped.state+' '+wrapped.assets.large_text,txt);
 assert.equal(wrapped.timestamps.end-wrapped.timestamps.start,225);
 assert.equal(wrapped.details,'Teszt');
 assert.equal(activity({...payload,cover:'',composer:'Szerző'}).details,'Teszt');
 assert.ok(!activity({...payload,tail:''}).assets.large_text.includes('1:23'));
 assert.ok(Math.abs(Date.now()/1000-wrapped.timestamps.start-83)<2);
 assert.match(wrapped.assets.small_image,/open\.spotifycdn\.com/);
 document.querySelectorAll=()=>[];
 const saved={};
 windowMock.localStorage={getItem:k=>saved[k],setItem:(k,v)=>saved[k]=v};
 item.uri='spotify:track:'+'z'.repeat(22);
 saved['lyrics-plus:local-lyrics']=JSON.stringify({[item.uri]:{synced:[{startTime:1000,text:'A teszt'},{startTime:82000,text:'B teszt',endTime:85000}]}});
 await tick();assert.equal(payload.line,'B teszt');
 Spicetify.Player.getProgress=()=>81000;await tick();assert.equal(payload.line,'B teszt');
 Spicetify.Player.getProgress=()=>78000;await tick();assert.equal(payload.forecast.starts[0],3000);
 assert.equal(payload.forecast.line,'B teszt');
 Spicetify.Player.getProgress=()=>2000;await tick();assert.equal(payload.line,'A teszt');assert.equal(payload.forecast,null);
 Spicetify.Player.getProgress=()=>86000;await tick();assert.equal(payload.line,'');
 item.uri='spotify:track:'+'a'.repeat(22);await tick();assert.equal(payload.line,'');
 button.onclick();await tick();assert.equal(payload,null);
 const sock=new EventEmitter(),writes=[];let handler,loop,now=20000;
 sock.write=b=>writes.push(JSON.parse(b.subarray(8)));
 const fake={module:{},process:{argv:['','','123456789012345678'],pid:123},Buffer,console,Date:{now:()=>now},__dirname:'.',setInterval:f=>loop=f};
 fake.require=k=>({'node:net':{connect:()=>sock},'node:http':{createServer:f=>{handler=f;return {listen(){},on(){}}}},'node:fs':{readFileSync:()=>'a'.repeat(64)}}[k]||require(k));
 fake.require.main=fake.module;
 vm.runInNewContext(fs.readFileSync('bridge.cjs','utf8'),fake);
 sock.emit('connect');sock.emit('data',frame(1,{evt:'READY'}));
 function post(key,data={title:'Teszt',artist:'Minta',line:txt}){
 const req=new EventEmitter();const body=JSON.stringify(data);
 Object.assign(req,{headers:{host:'127.0.0.1:38764','content-length':Buffer.byteLength(body)},url:'/'+key,method:'POST',setEncoding(){}});
 let code;handler(req,{writeHead:n=>code=n,end(){}});req.emit('data',body);req.emit('end');return code;
 }
 assert.equal(post('wrong'),403);assert.equal(post('a'.repeat(64)),204);
 loop();assert.equal(writes[1].args.activity.state,txt);
 sock.emit('data',frame(1,{nonce:writes[1].nonce}));now+=1000;txt='Új sor';post('a'.repeat(64));loop();assert.equal(writes.length,2);
 now+=500;loop();assert.equal(writes[2].args.activity.state,txt);
 sock.emit('data',frame(1,{nonce:writes[2].nonce}));now+=6000;loop();assert.equal(writes[3].args.activity,null);
 const times=[20000,21500,27500];
 for(let i=0;i<1200;i++){
   sock.emit('data',frame(1,{nonce:writes.at(-1).nonce}));
   now+=100;txt='Teszt '+i;post('a'.repeat(64));const n=writes.length;loop();
   if(writes.length>n){times.push(now);assert.equal(writes.at(-1).args.activity.state,txt)}
   assert.ok(times.filter(t=>now-t<20000).length<=5);
 }
 assert.ok(times.length>26);
 const ack=()=>sock.emit('data',frame(1,{nonce:writes.at(-1).nonce}));
 const predict=()=>post('a'.repeat(64),{title:'Időzítés',artist:'Minta',line:'Első',forecast:{starts:[1200],line:'Második'}});
 ack();now+=21000;predict();loop();ack();now+=1200;loop();
 assert.equal(writes.at(-1).args.activity.state,'Második');
 ack();now+=21000;predict();loop();ack();now+=500;post('a'.repeat(64),null);loop();ack();now+=1000;loop();
 assert.equal(writes.at(-1).args.activity,null);
 now+=21000;predict();loop();ack();now+=500;txt='Ugrás';post('a'.repeat(64));now+=1600;loop();
 assert.equal(writes.at(-1).args.activity.state,txt);
 console.log('OK: consent, lyrics, pause, track change, pairing, simulated IPC, throttle, timeout');
})();

