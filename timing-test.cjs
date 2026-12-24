const {eligible}=require('./bridge.cjs');
const assert=require('node:assert/strict');
function run(pattern,smart){
 const recent=[],starts=[];
 for(let t=0;t<120000;t+=pattern[starts.length%pattern.length])starts.push(t);
 let shown=-1,correct=0;
 for(let now=0;now<120000;now+=40){
   while(recent.length&&now-recent[0]>=20200)recent.shift();
   const current=starts.findLastIndex(t=>t<=now);
   const future=starts.slice(current+1).filter(t=>t-now<=20200);
   if(current!==shown&&eligible(now,recent,smart&&future.length?future:null)){
     recent.push(now);shown=current;
   }
   assert.ok(recent.length<=5);
   if(shown===current)correct+=40;
 }
 return +(correct/1200).toFixed(1);
}
for(const p of [[6000],[2500,6000,1500,6500,4000],[2000],[3000],[1500,4500,2500,5000]]){
 console.log(p,run(p,false),run(p,true));
}
