// 没开始时随便拍试手感：灯光、触碰声、叠上的判定音
import assert from 'node:assert/strict';
import {openBlank,pageTest} from '../helpers/browser.mjs';

pageTest('待机时试拍',()=>openBlank({sounds:true}),async(page,t)=>{
  const got=await page.evaluate(async()=>{
    const {round,nap}=await import('/tests/fake-xr.mjs'),pads=Array.from({length:8},()=>({emissiveIntensity:0,emissive:{setHex(){}}})),lit=()=>pads.flatMap((m,i)=>m.emissiveIntensity>.1?[i+1]:[]);
    const {g}=round('(120){4}1,E',{size:400,pads});g.setVR(true);g.unlock();
    g.sample('perfect');for(let i=0;i<200&&!__sounds.length;i++)await nap(20);if(!__sounds.length)throw Error('音效一直没准备好'); // 等音效准备好
    const out={},tap=async(name,x,y)=>{await nap(90);const n=__sounds.length;g.put('手',{x,y,r:.05});g.refresh();const on=lit();g.lift('手');g.refresh();out[name]={heard:__sounds.slice(n).map(s=>s.name+(s.options.dull?'·压暗':'')),lit:on,after:lit(),mode:g.mode};},a=1.5*Math.PI/4;
    await tap('按键',Math.sin(a)*1.3,Math.cos(a)*1.3);await tap('屏幕边上',.33,.79);await tap('屏幕中间',0,0);
    g.feel.set({trial:0});await tap('只要触碰声',0,0);g.feel.set({trial:2});await tap('叠普通击中',.33,.79);
    g.setVR(false);await tap('网页上',.33,.79);return out;
  });
  const check=(name,heard,lit)=>t.test(name,()=>{const r=got[name];assert.deepEqual(r.heard,heard);assert.deepEqual(r.lit,lit);assert.deepEqual(r.after,[],'松手后灯要灭');assert.equal(r.mode,'idle');});
  await check('按键',['key','tap'],[2]);await check('屏幕边上',['pad','tap'],[]);await check('屏幕中间',['pad','touch'],[]);
  await check('只要触碰声',['pad'],[]);await check('叠普通击中',['pad','tap·压暗'],[]);await check('网页上',[],[]);
});
