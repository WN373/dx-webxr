// 蹭星星：手不是在划，只是从一个键换到另一个键，途中低低地掠过一条星星。星星不该因此往前走
import assert from 'node:assert/strict';
import {openBlank,pageTest} from '../helpers/browser.mjs';

// [星星形状, 手从哪个键, 换到哪个键]
const SET=[['1-5',8,4],['1-5',1,5],['2-6',1,6],['3-7',2,7],['1>4',1,4],['2-4',1,4],['1-3',8,3],['8<5',8,5],['7-3',8,3],['4-8',4,8],['5-1',6,1],['6-2',5,2]];
// peak 途中最高抬多少米；move 换过去用多少秒；skip 每几格才更新一次
const CASES=[['贴着屏幕掠过（真机也会蹭到，只作参考）',{peak:0},12],['抬 6 cm 掠过（只作参考）',{peak:.06},12],['抬 7 cm 掠过',{peak:.07},2],['抬 8 cm 掠过',{peak:.08},2],['抬 7 cm，25 帧',{peak:.07,skip:3},2],['抬 9 cm，25 帧',{peak:.09,skip:3},2],['抬 7 cm，慢慢移',{peak:.07,move:.3},2]];
pageTest('换键时掠过星星',()=>openBlank(),async(page,t)=>{
  const got=await page.evaluate(async([cases,set])=>{
    const {T,TIP,controller,round,enter,gradeOf,handClock,headset,playThrough}=await import('/tests/fake-xr.mjs');
    const clock=handClock(),out=[],pos=b=>{const a=(b-.5)*Math.PI/4;return [Math.sin(a)*.86,Math.cos(a)*.86];};
    for(const [,{peak,skip=1,move=.16}] of cases){
      const {g,notes}=round('(120){1}'+set.map(s=>s[0]+'[2:1],').join('')+',E'),slides=notes.filter(n=>n.kind==='slide'),vr=enter(g),s=controller('right');delete s.gripSpace;
      let at=new T.Vector3(.2,.6,.2);const frame=headset([s],()=>at.clone().add(new T.Vector3(0,0,TIP)));vr.frame(clock.now,frame);
      await playThrough(g,clock,(t,tick)=>{
        const i=slides.findIndex(n=>t>=n.time-.1&&t<n.time+1.6);at=new T.Vector3(.2,.6,.2);
        if(i>=0){const n=slides[i],a=pos(set[i][1]),z=pos(set[i][2]),u=Math.max(0,Math.min(1,(t-n.time-.15)/move));if(t<n.time+.15+move+.12)at=vr.at(a[0]+(z[0]-a[0])*u,a[1]+(z[1]-a[1])*u,peak*Math.sin(Math.PI*u),true);}
        if(!(tick%skip))vr.frame(clock.now,frame);
      });
      out.push(slides.map((n,i)=>gradeOf(g,n)===7?'':set[i][0]+' 手 '+set[i][1]+'→'+set[i][2]).filter(Boolean));
    }
    return out;
  },[CASES,SET]);
  for(const [i,[name,,most]] of CASES.entries())await t.test(name,s=>{s.diagnostic('蹭掉 '+got[i].length+'/'+SET.length+(got[i].length?'：'+got[i].join('，'):''));assert.ok(got[i].length<=most,'最多允许 '+most);});
});
