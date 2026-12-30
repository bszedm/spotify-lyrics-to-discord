'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const db=new Map([['sorjel.paused','yes']]);
const localStorage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
const item={uri:''},saved=new Map();
let tick,menu,now=10000,saves=0,full=false,warnings=0;
const Spicetify={Player:{data:{item}},showNotification:()=>warnings++,Menu:{Item:class{
  constructor(label,on,callback){this.label=label;this.on=on;this.callback=callback}
  setState(on){this.on=on}register(){if(!this.label.includes('Cache size'))menu=this}
}}};
const owner={
  lyricsSaved:id=>saved.has(id),
  saveLocalLyrics(id,entry){
    if(full)throw Object.assign(Error(),{name:'QuotaExceededError'});
    saves++;saved.set(id,entry);this.state.isCached=true;
  }
};
const root={'__reactFiber$test':{return:{stateNode:owner}}};
const document={createElement:()=>({style:{}}),body:{appendChild(){}},
  querySelectorAll:q=>q==='.lyrics-lyricsContainer-LyricsContainer'?[root]:[]};
const {diskCache}=require('./bridge.cjs');
const dir=fs.mkdtempSync(require('path').join(require('os').tmpdir(),'sorjel-'));
const disk=diskCache(dir);
const a='A'.repeat(22),b='a'.repeat(22);
const old={unsynced:[{text:'Test'}]};
const source=JSON.stringify({['spotify:track:'+a]:old});
db.set('lyrics-plus:local-lyrics',source);
async function fetch(url,opt){
  const {disk:action,id,song,total,verified}=JSON.parse(opt.body);
  if(action==='finish'){assert.equal(total,1);assert.equal(verified,1)}
  if(action==='import')assert.equal(disk.put(id,song),201);
  if(action==='save'){
    if(full)return {status:507,ok:false};
    saves++;saved.set('spotify:track:'+id,song);
  }
  return {ok:true,json:()=>({verified:true})};
}
vm.runInNewContext(fs.readFileSync(__dirname+'/sorjel.js','utf8'),{
  window:{Spicetify,localStorage},Spicetify,document,fetch,AbortSignal,setInterval:f=>tick=f,Date:{now:()=>now}
});
function select(c){
  item.uri=owner.currentTrackUri='spotify:track:'+c.repeat(22);
  owner.state={uri:item.uri,synced:[{startTime:1000,text:'Test'}]};
}
async function poll(){now+=1000;await tick();await new Promise(setImmediate)}
(async()=>{
  select('a');owner.state.loading=true;await poll();assert.equal(saves,0);
  owner.state.loading=false;await poll();await poll();assert.equal(saves,1);
  saved.delete(item.uri);owner.state.isCached=false;await poll();assert.equal(saves,1);
  select('b');saved.set(item.uri,{manual:true});await poll();assert.ok(saved.get(item.uri).manual);
  select('c');owner.state.uri='old';await poll();assert.equal(saves,1);
  owner.state.uri=item.uri;owner.state.synced=null;await poll();assert.equal(saves,1);
  owner.state.karaoke=[{startTime:0,text:[{word:'Test'}]}];await poll();assert.equal(saves,2);
  menu.callback(menu);select('d');await poll();assert.equal(saves,2);
  menu.callback(menu);await poll();assert.equal(saves,3);
  full=true;select('e');await poll();await poll();assert.equal(warnings,1);assert.equal(saves,3);
  assert.equal(db.get('lyrics-plus:local-lyrics'),source);
  assert.equal(disk.put(a,old),200);
  assert.equal(disk.put(a,{synced:[{}]}),409);
  assert.ok(disk.matches(a,require('crypto').createHash('sha256').update(JSON.stringify(old)).digest('hex')));
  assert.equal(disk.matches(b,'missing'),false);
  assert.deepEqual(disk.timeline(b),[]);
  assert.equal(disk.stats().limit,500000000);
  const timed={karaoke:[{startTime:200,text:[{word:'Á'}]}]};
  const size=disk.stats().bytes+Buffer.byteLength(JSON.stringify(timed));
  assert.equal(diskCache(dir,size-1).put(b,timed),507);
  assert.equal(disk.put(b,timed),201);
  assert.equal(disk.timeline(b),disk.timeline(b));
  assert.equal(disk.stats().count,2);
  assert.equal(disk.timeline(b)[0][1],'Á');
  assert.throws(()=>disk.put('../bad',old));
  console.log('OK: disk cache, migration, case-sensitive IDs, exact byte limit, delayed load, duplicates, manual saves, stale track, karaoke, menu, quota');
})().finally(()=>fs.rmSync(dir,{recursive:true})).catch(e=>{console.error(e);process.exitCode=1});
