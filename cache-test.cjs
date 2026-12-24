'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const db=new Map([['sorjel.paused','yes']]);
const localStorage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
const item={uri:''},saved=new Map();
let tick,menu,now=10000,saves=0,full=false,warnings=0;
const Spicetify={Player:{data:{item}},showNotification:()=>warnings++,Menu:{Item:class{
  constructor(label,on,callback){this.on=on;this.callback=callback}
  setState(on){this.on=on}register(){menu=this}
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
vm.runInNewContext(fs.readFileSync(__dirname+'/sorjel.js','utf8'),{
  window:{Spicetify,localStorage},Spicetify,document,setInterval:f=>tick=f,Date:{now:()=>now}
});
function select(c){
  item.uri=owner.currentTrackUri='spotify:track:'+c.repeat(22);
  owner.state={uri:item.uri,synced:[{startTime:1000,text:'Test'}]};
}
async function poll(){now+=1000;await tick()}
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
  console.log('OK: native cache adapter, delayed load, duplicates, manual saves, stale track, karaoke, menu, quota');
})().catch(e=>{console.error(e);process.exitCode=1});
