'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {diskCache,choose,eligible,correctClock}=require('./bridge.cjs');
const dense=Array.from({length:16},(_,i)=>[i*1800,'Line '+i]);
const slow=dense.map(([t,l])=>[t*4,l]);
assert.equal(choose(slow,0,0,[]),1);
assert.equal(choose(dense,0,0,[]),2);
assert.notEqual(choose(dense,0,0,[],false),2);
assert.notEqual(choose([[0,'X'.repeat(35)],...dense.slice(1)],0,0,[]),2);
const old={meta:{trackId:'a'},origin:1000};
assert.equal(correctClock(old,'a',950,5).origin,1000);
const spike=correctClock(old,'a',1250,50);
assert.equal(spike.origin,1000);
assert.equal(correctClock({...old,...spike},'a',1270,160).origin,1260);
assert.equal(correctClock(old,'a',5000,55).origin,5000);
assert.equal(correctClock(old,'b',1150,40).origin,1150);
function simulate(rows,modern,stats){
 let i=0,a=-1,b=-1,recent=[],until=0,prev=-1,future=[];
 const end=rows.at(-1)[0];
 for(let t=0;t<end;t+=40){
   if(t<rows[0][0])continue;
   while(rows[i+1]?.[0]<=t)i++;
   if(i!==prev){until=0;prev=i;future=rows.slice(i+1,i+33).map(r=>r[0])}
   while(recent.length&&t-recent[0]>=20200)recent.shift();
   if(i!==a&&i!==b&&t>=until&&recent.length<5&&!(t-recent.at(-1)<900)){
     const action=modern?choose(rows,i,t,recent):Number(eligible(t,recent,future));
     if(action||a===-1){
       recent.push(t);a=i;b=action===2?i+1:-1;stats.calls++;
     }else if(modern)until=Math.min(t+750,(recent[0]??t)+20200);
   }
   assert.ok(recent.length<=5);
   if(t>=rows[i][0]+Math.min(8000,rows[i][2]>rows[i][0]?rows[i][2]-rows[i][0]:8000))continue;
   stats.total++;stats.first+=+(a===i);stats.visible+=+(i===a||i===b);
 }
}
const root=process.argv[2];
const sets=root?fs.readdirSync(root+'/Cache').filter(f=>/^[a-f0-9]{44}\.json$/.test(f))
 .map(f=>diskCache(root).timeline(Buffer.from(f.slice(0,-5),'hex').toString()).filter(x=>x[1].trim()))
 .filter(rows=>rows.length>=3&&rows.at(-1)[0]>=10000&&rows.at(-1)[0]<=900000):[dense,slow];
for(const modern of [false,true]){
 const stats={total:0,visible:0,first:0,calls:0};
 for(const rows of sets)simulate(rows,modern,stats);
 console.log({modern,tracks:sets.length,visible:100*stats.visible/stats.total,first:100*stats.first/stats.total,calls:stats.calls});
}
