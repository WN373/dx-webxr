// 真实网页：导入谱包、刷新后还在、坏谱不会拿这首的歌配上一首的谱；校正延迟的流程
import assert from 'node:assert/strict';
import {mode,openSite,pageTest,ready,until} from '../helpers/browser.mjs';
import {maidata,pack,taps} from '../helpers/fixtures.mjs';

const songs=page=>page.$$eval('#track option',o=>o.map(x=>x.text)),chosen=page=>page.$eval('#track',s=>s.selectedOptions[0].text);
const give=(page,name,data)=>page.setInputFiles('#file',{name,mimeType:'application/octet-stream',buffer:Buffer.from(data)});
const pick=async(page,title)=>{await page.selectOption('#track',{label:title});};

pageTest('导入谱包',()=>openSite(),async(page,t)=>{
  const builtin=await songs(page),listed=async want=>{await page.waitForFunction(n=>document.querySelector('#track').options.length===n,want.length);assert.deepEqual((await songs(page)).sort(),want.slice().sort());};
  await t.test('导入两个，都进了列表，选中刚导入的',async()=>{
    await give(page,'a.adx',await pack({title:'测试曲 A',charts:{4:taps(10),5:taps(20)},seconds:12}));await listed([...builtin,'测试曲 A']);await ready(page);
    await give(page,'b.adx',await pack({title:'测试曲 B',charts:{3:taps(8)}}));await listed([...builtin,'测试曲 A','测试曲 B']);await ready(page);assert.equal(await chosen(page),'测试曲 B');
  });
  await t.test('同一个文件再导入一次，不会多出一份',async()=>{await give(page,'b.adx',await pack({title:'测试曲 B',charts:{3:taps(9)}}));await ready(page);await listed([...builtin,'测试曲 A','测试曲 B']);});
  await t.test('刷新后还在，不打断默认选中的内置曲',async()=>{await page.waitForTimeout(500);await page.reload();await listed([...builtin,'测试曲 A','测试曲 B']);await ready(page);assert.equal(await chosen(page),builtin[0]);});
  await t.test('导入的歌能换难度、能打',async()=>{
    await pick(page,'测试曲 A');await ready(page);assert.equal(await page.$eval('#diff',s=>s.options.length),2);await page.selectOption('#diff',{index:1});await ready(page);
    await page.click('#join');await until(page,'playing');await page.keyboard.press('Escape');await until(page,'paused');await page.keyboard.press('Escape');await until(page,'idle');
  });
  await t.test('读不了的谱面：停在那里，不会拿它的歌去配上一首的谱',async()=>{
    await give(page,'bad.adx',await pack({title:'测试坏谱',charts:{4:'(120){#0.25}1,2,3,E'}}));await page.waitForFunction(()=>document.querySelector('#track').selectedOptions[0].text==='测试坏谱');
    await page.waitForTimeout(1500);assert.ok(await page.isDisabled('#play'),'“预览谱面”应当点不了');
    await page.evaluate(()=>{window.__modes=[];new MutationObserver(()=>__modes.push(document.querySelector('#stage').dataset.mode)).observe(document.querySelector('#stage'),{attributes:true,attributeFilter:['data-mode']});});
    await page.click('#join');await page.waitForFunction(()=>__modes.at(-1)==='idle');await page.waitForTimeout(500);assert.equal(await mode(page),'idle');assert.ok(!(await page.evaluate(()=>__modes)).includes('playing'),'不该开打');
  });
  await t.test('不是谱包的文件：给出说明，列表不变',async()=>{
    const old=await songs(page);await page.$eval('#status',e=>{e.textContent='';});await give(page,'图片.adx',new Uint8Array(100));await page.waitForFunction(()=>document.querySelector('#status').textContent);assert.deepEqual(await songs(page),old);
  });
  await t.test('换回好的歌就恢复正常',async()=>{await pick(page,'测试曲 B');await ready(page);await page.click('#join');await until(page,'playing');});
});
pageTest('校正延迟',()=>openSite(),async(page,t)=>{
  const saved=k=>page.evaluate(k=>{const n=Object.keys(localStorage).find(x=>x.endsWith('-'+k));return n?JSON.parse(localStorage.getItem(n)):null;},k);
  await page.click('#tune');await until(page,'playing');
  // 键盘跟着 120 拍左右轮流按。这里只看流程：偏差数值受渲染影响，会浮动好几帧（准不准由 tests/vr/timing.test.mjs 管）
  await page.evaluate(()=>{const t0=performance.now()+130;let i=0;(function next(){if(i>=32)return;const code=i%2?'KeyO':'KeyW';setTimeout(()=>{dispatchEvent(new KeyboardEvent('keydown',{code}));setTimeout(()=>dispatchEvent(new KeyboardEvent('keyup',{code})),60);i++;next();},t0+(3+i*.5)*1000-performance.now());})();});
  await until(page,'result');await page.waitForTimeout(300);
  await t.test('校正不计入成绩',async()=>assert.equal(await saved('scores'),null));
  await t.test('量出偏差就能一键应用，之后记为已校正',async s=>{
    const off=await page.isVisible('#fix');if(off)await page.click('#fix');await page.waitForTimeout(200);const f=await saved('feel');s.diagnostic(off?'应用后判定延迟 '+f.judge+' 帧（随机器变，只作参考）':'没有偏差，不用调');
    assert.equal(f.tuned,1);if(off){assert.notEqual(f.judge,0);assert.ok(await page.isHidden('#fix'));}
  });
  await t.test('点“好了”回到开头，刷新后还记得已校正',async()=>{await page.click('#done');await until(page,'idle');await page.reload();await ready(page);assert.equal((await saved('feel')).tuned,1);});
});
