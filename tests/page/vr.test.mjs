// 真的进一次 VR（模拟的 Quest 3），用几秒长的短谱打完一局，再看一段预览。只有圆屏该每帧上传贴图
import assert from 'node:assert/strict';
import {mode,openXR,pageTest,ready,until} from '../helpers/browser.mjs';
import {maidata,taps} from '../helpers/fixtures.mjs';

const before=page=>page.addInitScript(()=>{
  // 数每张画布上传了几次。圆屏是网页里 #disc 那一张
  let seen=new Map();const G=WebGL2RenderingContext.prototype;
  for(const k of ['texImage2D','texSubImage2D']){const real=G[k];G[k]=function(...x){const c=x.at(-1);if(c instanceof HTMLCanvasElement)seen.set(c,(seen.get(c)??0)+1);return real.apply(this,x);};}
  window.__uploads=()=>{const mine=document.querySelector('#disc canvas'),out={mine:seen.get(mine)??0,big:[]};for(const [c,n] of seen)if(c!==mine&&c.width>=256&&c.height>=256)out.big.push(c.width+'×'+c.height+' '+n);seen=new Map();return out;};
});
pageTest('VR 打一局短谱',()=>openXR({width:640,height:480,before}),async(page,t)=>{
  const press=key=>page.evaluate(async k=>{const c=__xr.controllers.right;c.updateButtonValue(k,1);await new Promise(r=>setTimeout(r,900));c.updateButtonValue(k,0);},key),uploads=()=>page.evaluate(()=>__uploads());
  await page.waitForFunction(()=>document.querySelector('#loading').hidden);
  await page.setInputFiles('#file',{name:'short.txt',mimeType:'text/plain',buffer:Buffer.from(maidata({title:'测试短谱',charts:{4:taps(10)}}))});
  await page.waitForFunction(()=>document.querySelector('#track').selectedOptions[0].text==='测试短谱');await ready(page);
  await t.test('点“进入 VR”能进',async()=>{await page.click('#xr');await page.waitForFunction(()=>document.querySelector('#scene').dataset.xr==='immersive');await page.waitForTimeout(1500);});
  await t.test('按 A 开始；打歌时只有圆屏在更新',async s=>{
    await press('a-button');await until(page,'playing');await page.waitForTimeout(1200);await uploads();await page.waitForTimeout(1500);const u=await uploads();assert.equal(await mode(page),'playing');
    s.diagnostic('1.5 秒里：圆屏 '+u.mine+' 次，其他大贴图：'+(u.big.join('，')||'无'));assert.ok(u.mine>0);assert.deepEqual(u.big,[]);
  });
  await t.test('打完给出结算，结算画面不再每帧重画',async()=>{await until(page,'result');await page.waitForTimeout(600);await uploads();await page.waitForTimeout(1000);const u=await uploads();assert.ok(u.mine<=3,'结算后 1 秒里圆屏还更新了 '+u.mine+' 次');});
  await t.test('成绩记了下来',async()=>{const [r]=await page.evaluate(()=>JSON.parse(localStorage.getItem('dx-webxr-scores')));assert.equal(r.title,'测试短谱');assert.equal(r.mode,'VR');assert.equal(r.partial,false);});
  await t.test('结算时按 B 回到选歌；预览会让圆屏动起来，再点就停',async()=>{
    await press('b-button');await until(page,'idle',10000);await page.waitForTimeout(500);await uploads();await page.waitForTimeout(700);assert.ok((await uploads()).mine<=2,'待机时圆屏不该一直更新');
    await page.evaluate(()=>document.querySelector('#play').click());await page.waitForTimeout(1000);assert.ok((await uploads()).mine>3);
    await page.evaluate(()=>document.querySelector('#play').click());await page.waitForTimeout(300);await uploads();await page.waitForTimeout(700);assert.ok((await uploads()).mine<=2);
  });
  await t.test('退出 VR 回到网页',async()=>{await page.evaluate(()=>document.querySelector('#xr').click());await page.waitForFunction(()=>!document.querySelector('#scene').dataset.xr);assert.ok(await page.isVisible('#join'));});
});
