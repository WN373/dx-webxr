// 判定：把触点按时刻喂给 live-judge.mjs，核对每种音符的等级
import test from 'node:test';
import assert from 'node:assert/strict';
import {site} from '../helpers/node.mjs';
const {LiveJudge}=await site('live-judge.mjs');
const {readChart}=await site('field.mjs');
const {tapGrade,slideGrade,holdGrade}=await site('dx-rules.mjs');
const {padOf}=await site('vendor/maiengine.mjs');
test('按时刻喂触点，等级都对',()=>{
function session(notes){
 const outcomes=[],pressed=new Set();
 const j=new LiveJudge(notes,{input:{isHeld:b=>pressed.has('K'+b),isAreaHeld:a=>pressed.has(padOf(a))},hooks:{onJudgment:(n,g,early,d)=>outcomes.push({n,g,early,d,detail:j.detail})},layout:()=>({cx:0,cy:0,radius:1})},2);
 j.lateSec=0;j.advance(0,.01);
 return {j,outcomes,pressed};
}
for(const sign of [-1,1])for(const [fr,grade] of [[0,0],[1,0],[1.001,1],[2,1],[2.001,2],[3,2],[3.1,3],[4.01,4],[5.01,5],[6,5],[6.01,6],[9,6],[9.001,7]]){
 assert.equal(tapGrade(sign*fr),grade);
 const {j,outcomes}=session([{kind:'tap',src:{},time:1,button:1}]);
 j.pressButton(1,1+sign*fr/60);j.advance(2,.01);assert.equal(outcomes[0].detail,grade);
}
for(const [fr,g] of [[-36,6],[-28,5],[-24,4],[-19,3],[-17,0],[0,0],[15,0],[15.1,4],[20,5],[24,6],[37,6],[37.01,7]])assert.equal(slideGrade(fr,4),g);
assert.equal(slideGrade(25,50),0);assert.equal(slideGrade(-30,40),6);
assert.equal(holdGrade(0,0,1),0);assert.equal(holdGrade(0,.16,1),1);assert.equal(holdGrade(0,.45,1),3);assert.equal(holdGrade(7,.9,1),6);
{
 const {j,outcomes}=session([{kind:'tap',time:1,src:{isEx:true},button:2}]);j.pressButton(2,.851);
 assert.equal(outcomes[0].detail,0);
}
{
 const {j,outcomes}=session(['B1','E2','B2'].map(area=>({kind:'touch',area,src:{},time:1})));
 j.pressArea('B1',.98);assert.equal(outcomes.length,1);j.pressArea('E2',1);assert.equal(outcomes.length,3);
}
function makeSlide(text='1-5'){
 const n=readChart('(120){4}'+text+'[4:1],E').notes.find(x=>x.kind==='slide');
 const result=session([n]),a=result.j.active[0];return {...result,a,n};
}
for(const text of ['1-5','1-3','1-4','1-5-2','1v2','1V72','1^6','1<6','1>6','1p6','1q6','1pp5','1qq5','1s5','1z5','1w5']){
 const {j,a,n,outcomes,pressed}=makeSlide(text);
 const t=n.end-a.path.tail;assert(t<n.end&&t>n.time+n.slideDelay);
 for(const lane of a.path.lanes)for(const [z] of lane){
   pressed.add(z);j.pressArea(z,t);pressed.delete(z);j.advance(t,.001);
 }
 assert.equal(outcomes.length,1,text);assert.equal(outcomes[0].g,'critical',text);
}
for(const late of [-.48,-.34,0,.34,.46,.55,.551]){
 const {j,a,n,outcomes,pressed}=makeSlide();
 const t=n.end+late;
 for(const z of ['A1','B1','C','B5','A5']){
  pressed.add(z);j.pressArea(z,t);pressed.delete(z);j.advance(t,.001);
 }
 assert.equal(outcomes[0].detail,slideGrade((late+a.path.tail)*60,a.path.tail*60));
}
{
 const {j,a,n,outcomes}=makeSlide();
 j.advance(n.end+.55,.01);assert.equal(outcomes.length,0);
 j.advance(n.end+.551,.01);assert.equal(outcomes[0].g,'miss');
}
{
 const {j,n,outcomes,pressed}=makeSlide();
 for(const z of ['B1','B5']){pressed.add(z);j.pressArea(z,n.end);pressed.delete(z);j.advance(n.end,.01);}
 j.advance(n.end+.551,.01);assert.equal(outcomes[0].g,'good');
}
{
 const {j,n,outcomes}=makeSlide('1w5');
 for(const z of ['A1','B1','C','B5','A5'])j.pressArea(z,n.end);
 assert.equal(outcomes.length,0);j.advance(n.end+.56,.01);assert.equal(outcomes[0].g,'miss');
}
for(const gap of [0,2,3,30]){
 const {j,outcomes,pressed}=session([{kind:'hold',button:1,time:1,duration:1,src:{}}]);
 j.pressButton(1,1);
 for(let i=0;i<=72;i++){
   if(i>=12&&i<12+gap)pressed.delete('K1');else pressed.add('K1');j.advance(1+i/60,1/60);
 }
 assert.equal(outcomes[0].detail,gap===30?6:gap===3?1:0);
}
});
