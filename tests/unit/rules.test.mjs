// 判定规则：时间窗口、长条松手、Touch 组、星星走区、只记贴墙学习的数
import test from 'node:test';
import assert from 'node:assert/strict';
import {site} from '../helpers/node.mjs';

const {tapGrade,slideGrade,holdGrade}=await site('dx-rules.mjs'),{touchGrade}=await site('touch-window.mjs'),{findTouchGroups}=await site('touch.mjs');
const {route,progress}=await site('slide-rules.mjs'),{readChart}=await site('field.mjs'),{ranked}=await site('scores.mjs');

test('点按：1 帧内 CRITICAL，9 帧外 MISS，EX 不扣分',()=>{
  assert.deepEqual([0,1,1.5,3,3.5,6,6.5,9,9.1].map(d=>tapGrade(d)),[0,0,1,2,3,5,6,6,7]);assert.equal(tapGrade(-8,true),0);assert.equal(tapGrade(10,true),7);
});
test('Touch 只宽容晚，不宽容早',()=>assert.deepEqual([-10,-9,0,9,10,18,19].map(touchGrade),[7,0,0,0,1,6,7]));
test('长条：松手越久降得越多，头漏了最多 GOOD',()=>{assert.equal(holdGrade(0,0,1),0);assert.equal(holdGrade(0,.2,1),1);assert.equal(holdGrade(0,.5,1),3);assert.equal(holdGrade(0,.9,1),6);assert.equal(holdGrade(7,0,1),6);assert.equal(holdGrade(7,1,1),7);});
test('星星：晚过头算 MISS',()=>{assert.equal(slideGrade(0,10),0);assert.equal(slideGrade(44,10),7);});
test('同一拍相邻的 Touch 算一组，隔开的不算',()=>{
  const n=(area,t=1)=>({kind:'touch',area,t}),g=findTouchGroups([n('B1'),n('B2'),n('C'),n('A5'),n('B1',2)]);
  assert.equal(g.length,1);assert.deepEqual(g[0].notes.map(x=>x.area).sort(),['B1','B2','C']);assert.equal(g[0].needed,2);
});
test('星星按顺序走完每个区才算完，Wi-Fi 要走完三条',()=>{
  const slide=src=>readChart('(120){4}'+src+',E',1).notes.find(n=>n.kind==='slide'),lanes=src=>route(slide(src),()=>[]).lanes;
  assert.equal(lanes('1w5[4:1]').length,3);
  const [lane]=lanes('1-5[4:1]'),s={step:0,held:false};for(const group of lane){progress(lane,s,z=>group.includes(z));}
  progress(lane,s,()=>false);assert.equal(s.step,lane.length);
});
test('最佳成绩不算没打完的',()=>{
  const r=(id,score,partial=false)=>({id,score,partial,mode:'VR',time:score});assert.deepEqual(ranked([r('a',90),r('a',95),r('a',99,true),r('b',50)],'',true).map(x=>[x.id,x.score]).sort(),[['a',95],['b',50]]);
});
