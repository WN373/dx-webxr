// 透视模式（immersive-ar）：能进能退，退出后还能再进 VR
import assert from 'node:assert/strict';
import {openXR,pageTest} from '../helpers/browser.mjs';

pageTest('透视能进能退',()=>openXR({width:640,height:480,before:page=>page.addInitScript(()=>{
  // 记下网页申请的是哪种模式
  const x=navigator.xr,real=x.requestSession;window.__asked=[];x.requestSession=function(m,...o){__asked.push(m);return real.call(this,m,...o);};
})}),async(page,t)=>{
  const click=id=>page.evaluate(i=>document.getElementById(i).click(),id),inside=v=>page.waitForFunction(v=>(document.querySelector('#scene').dataset.xr==='immersive')===v,v),visible=ids=>page.evaluate(ids=>ids.filter(i=>!document.getElementById(i).hidden),ids);
  await page.waitForFunction(()=>!document.querySelector('#mr').hidden&&!document.querySelector('#xr').hidden);
  for(const [id,want,name] of [['mr','immersive-ar','透视'],['xr','immersive-ar','退出透视后进 VR（用透视会话，先看到游戏厅）'],['mr','immersive-ar','再进一次透视']])await t.test(name,async()=>{
    await click(id);await inside(true);await page.waitForFunction(id=>!document.getElementById(id).disabled,id);await page.waitForTimeout(600);
    assert.equal(await page.evaluate(()=>__asked.at(-1)),want);assert.deepEqual(await visible(['mr','xr']),[id],'进去以后只留“退出”那个按钮');
    await click(id);await inside(false);await page.waitForFunction(()=>!document.querySelector('#mr').hidden&&!document.querySelector('#xr').hidden);
  });
});
