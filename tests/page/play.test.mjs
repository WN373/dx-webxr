// 真实网页：打歌、切走暂停、继续、谱面预览，以及第二次打开
import assert from 'node:assert/strict';
import {BASE,mode,openSite,pageTest,ready,until} from '../helpers/browser.mjs';

const hide=(page,v)=>page.evaluate(v=>{Object.defineProperty(document,'hidden',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'));},v);
const shown=(page,ids)=>page.evaluate(ids=>ids.filter(i=>document.getElementById(i).offsetParent),ids);
const seconds=page=>page.$eval('#time',e=>parseFloat(e.textContent));
const arrived=page=>page.waitForFunction(()=>document.querySelector('#loading').hidden);

pageTest('网页打歌：开始、切走暂停、继续、退出',()=>openSite(),async(page,t)=>{
  await t.test('机台搭好了',()=>arrived(page));
  await t.test('点开始就开打，盘面和分数都出来，按键有反应',async()=>{
    await page.click('#join');await until(page,'playing');assert.deepEqual(await shown(page,['disc','score','leave','join']),['disc','score','leave']);
    // 键盘把八个键轮着按，总有打中的
    await page.evaluate(()=>{const keys=['KeyI','KeyO','KeyL','Period','KeyX','KeyS','KeyW','KeyE'];let i=0;window.__spam=setInterval(()=>{const code=keys[i++%8];dispatchEvent(new KeyboardEvent('keydown',{code}));setTimeout(()=>dispatchEvent(new KeyboardEvent('keyup',{code})),20);},25);});
    await page.waitForFunction(()=>parseFloat(document.querySelector('#score').textContent)>0);await page.evaluate(()=>clearInterval(__spam));
  });
  await t.test('切走就暂停，回来不会自己接着放，给出继续、重来、退出',async()=>{
    await hide(page,true);await until(page,'paused',5000);await hide(page,false);await page.waitForTimeout(700);
    assert.equal(await mode(page),'paused');assert.deepEqual(await shown(page,['resume','retry','done','fix']),['resume','retry','done']);
  });
  await t.test('点继续先倒数，再接着打',async()=>{
    await page.click('#resume');assert.equal(await mode(page),'paused');assert.ok(await page.isDisabled('#resume'),'倒数时不能再点');await until(page,'playing',15000);assert.deepEqual(await shown(page,['after']),[]);
  });
  const rows=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dx-webxr-scores')??'[]'));
  await t.test('Esc 先暂停，再按一次退出，这一局记成未完成',async()=>{
    await page.keyboard.press('Escape');await until(page,'paused',5000);await page.keyboard.press('Escape');await until(page,'idle',5000);assert.deepEqual(await shown(page,['join','game']),['join']);
    const r=await rows();assert.equal(r.length,1);assert.equal(r[0].partial,true);assert.equal(r[0].mode,'网页');
  });
  await t.test('“忽略本局并退出”不留记录',async()=>{await page.click('#join');await until(page,'playing');await page.click('#leave');await until(page,'paused');await page.click('#discard');await until(page,'idle');assert.equal((await rows()).length,1);});
  await t.test('个人成绩能打开，列出这一局',async()=>{await page.click('#personal');assert.match(await page.$eval('#rounds',e=>e.textContent),/霓虹节拍.*未完成/);await page.click('#closeScores');});
});
pageTest('谱面预览：播放、暂停、拖进度、从头',()=>openSite(),async(page,t)=>{
  const watching=()=>page.evaluate(()=>'watching' in document.querySelector('#stage').dataset);
  await page.click('#play');assert.ok(await watching());await page.waitForFunction(()=>parseFloat(document.querySelector('#time').textContent)>.5);
  await page.click('#play');assert.ok(!await watching());const at=await seconds(page);await page.waitForTimeout(500);assert.ok(Math.abs(await seconds(page)-at)<.15,'暂停后时间不走');
  await page.$eval('#seek',e=>{e.value=.5;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));});await page.waitForFunction(()=>parseFloat(document.querySelector('#time').textContent)>20);
  // 圆屏上真的画出了谱面：拖到不同位置，画面不一样
  const disc=()=>page.evaluate(()=>new Promise(r=>setTimeout(()=>r(document.querySelector('#disc canvas').toDataURL()),300))),jump=v=>page.$eval('#seek',(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));},v);
  const a=await disc();await jump(.6);const b=await disc();await jump(.5);const c=await disc();assert.notEqual(a,b,'换了位置画面没变');assert.equal(a,c,'往回拖，同一时刻的画面应当一样');
  await page.click('#restart');await page.waitForFunction(()=>parseFloat(document.querySelector('#time').textContent)<.2);
});
pageTest('选 1P 或 2P',()=>openSite(),async(page,t)=>{
  const picked=()=>page.$eval('#seats input:checked',e=>e.value),choose=n=>page.click('#seats label:nth-of-type('+(n+1)+')'),look=()=>page.screenshot({clip:{x:200,y:180,width:460,height:260}});
  assert.equal(await picked(),'0');await page.waitForTimeout(500);const one=await look();
  await t.test('换到 2P，打歌的画面换到右边那块圆屏',async()=>{await choose(1);assert.equal(await picked(),'1');await page.waitForTimeout(500);assert.ok(!one.equals(await look()));});
  await t.test('坐 2P 能照常开打',async()=>{await page.click('#join');await until(page,'playing');await page.keyboard.press('Escape');await until(page,'paused');await page.keyboard.press('Escape');await until(page,'idle');});
  await t.test('刷新后还记得',async()=>{await page.reload();await ready(page);assert.equal(await picked(),'1');});
});
pageTest('第二次打开不白屏（文件都已经在缓存里）',()=>openSite(),async(page,t)=>{
  const open=async go=>{await go();await ready(page);await arrived(page);assert.ok(await page.isVisible('#join'));};
  await open(()=>page.reload());await open(()=>page.goto('about:blank').then(()=>page.goto(BASE+'/')));
});
