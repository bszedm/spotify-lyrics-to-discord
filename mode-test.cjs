'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {activity}=require('./bridge.cjs');
const script=fs.readFileSync(__dirname+'/sorjel.js','utf8');
const settings=new Map();
const localStorage={getItem:k=>settings.get(k)??null,setItem:(k,v)=>settings.set(k,v)};
function session(){
  let items,tick,packet;
  const Menu={
    Item:class{
      constructor(label,on,select){Object.assign(this,{label,on,select})}
      register(){}
      setState(on){this.on=on}
    },
    SubMenu:class{
      constructor(label,entries){items=entries}
      register(){}
    }
  };
  const item={uri:'spotify:track:'+'x'.repeat(22),name:'Test',artists:[{name:'Artist'}]};
  const Spicetify={Menu,Player:{data:{item},isPlaying:()=>true,getDuration:()=>120000,getProgress:()=>5000}};
  const document={createElement:()=>({style:{}}),body:{appendChild(){}},querySelectorAll:()=>[]};
  vm.runInNewContext(script,{window:{Spicetify,localStorage},Spicetify,document,Blob,AbortSignal,
    setInterval:f=>tick=f,fetch:async(url,opt)=>{packet=JSON.parse(opt.body);return {ok:true}}});
  return async(index,type)=>{
    if(index!==null)items[index].select();
    await tick();
    assert.deepEqual(Array.from(items,x=>x.on),[0,2,3].map(x=>x===type));
    assert.equal(packet.activityType,type);
    const card=activity(packet);
    assert.equal(card.type,type);assert.equal(card.details,'Test');assert.ok(card.timestamps.end);
  };
}
(async()=>{
  const check=session();
  await check(null,2);await check(0,0);await session()(null,0);
  await check(2,3);await session()(null,3);await check(1,2);
  settings.set('sorjel.activityType','1');await session()(null,2);
  assert.equal(activity({title:'Test',activityType:4}).type,2);
  console.log('OK: activity menu, three types, persistence, invalid values');
})().catch(err=>{console.error(err);process.exitCode=1});
