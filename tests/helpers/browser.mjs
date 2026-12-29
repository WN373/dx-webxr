// 浏览器测试的公共部分。每个测试开一个干净的浏览器；网页里没处理的异常和没料到的 console.error 都算失败；
// 失败时把画面和这些错误存到 artifacts/。
import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {chromium} from 'playwright-core';
import {serve} from '../../scripts/serve.mjs';

let own=null; // 直接用 node --test 跑单个文件时，自己起一个服务器
export const BASE=process.env.BASE??(own=await serve({port:0,maxAge:600})).url;
if(own)after(()=>own.close());
const ARTIFACTS=process.env.ARTIFACTS||fileURLToPath(new URL('../../artifacts/',import.meta.url));
const iwer=path.join(path.dirname(createRequire(import.meta.url).resolve('iwer/package.json')),'build/iwer.min.js');
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');
const ARGS=['--autoplay-policy=no-user-gesture-required','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];

let current=null; // 刚开的页面：没加载成功时也要能截图、能关掉
async function launch({width=1100,height=700}){
  let b;try{b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:ARGS});}
  catch(e){throw Error('浏览器打不开：'+e.message.split('\n')[0]+'\n先运行 npm run setup，或用环境变量 CHROMIUM_PATH 指定一个 Chromium。');}
  const page=current=await b.newPage({viewport:{width,height}});page.setDefaultTimeout(45000);
  page.problems=[];page.on('pageerror',e=>page.problems.push('未处理的异常：'+(e.stack||e.message)));
  page.on('console',m=>{if(m.type()==='error')page.problems.push('console.error：'+m.text()+'（'+m.location().url+'）');});
  return page;
}
// 只有 importmap 的空页：直接载入网站的模块，配上 /tests/ 下的假头显来测。
// sounds：给 feel.mjs 的 hitSounds 包一层，把响过的每个音按名字记到 __sounds 里（不碰网站文件，也不靠音频时长去猜）
export async function openBlank({sounds=false,...size}={}){
  const page=await launch(size),at=u=>new URL(u),js=body=>({contentType:'text/javascript; charset=utf-8',body});
  await page.route(u=>at(u).pathname==='/tests/blank.html',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/vendor/three.module.min.js"}}</script>'}));
  await page.route(u=>at(u).pathname==='/tests/fake-xr.mjs',r=>r.fulfill(js(read('./fake-xr.mjs'))));
  if(sounds)await page.route(u=>at(u).pathname==='/feel.mjs'&&!at(u).search,r=>r.fulfill(js(read('./sound-log.mjs'))));
  await page.goto(BASE+'/tests/blank.html');return page;
}
export const ready=page=>page.waitForFunction(()=>!document.querySelector('#play').disabled);
// 真实的整页
export async function openSite({before,...size}={}){
  const page=await launch(size);page.whole=true;if(before)await before(page);
  await page.goto(BASE+'/');await ready(page);return page;
}
// 整页加 Meta 的模拟头显（Quest 3）。模拟器没有实现图层，所以去掉 XRWebGLBinding，three 会改用普通的 WebGL 图层
export const openXR=({before,...o}={})=>openSite({...o,async before(page){
  await page.addInitScript({path:iwer});
  await page.addInitScript(()=>{const d=window.__xr=new IWER.XRDevice(IWER.metaQuest3);d.installRuntime();delete window.XRWebGLBinding;d.position.set(0,1.6,0);});
  await before?.(page);
}});
export const mode=page=>page.evaluate(()=>document.querySelector('#stage').dataset.mode);
export const until=(page,want,timeout=45000)=>page.waitForFunction(m=>document.querySelector('#stage').dataset.mode===m,want,{timeout});

// 开页面 → 跑 → 核对没有页面错误 → 关掉。allow 是预料之中的 console.error。
// 真实整页的测试是一步接一步的，前一步没过，后面的就跳过，不用每步都等到超时
export const pageTest=(name,open,run,{allow=[]}={})=>test(name,async t=>{
  let page,saved=false,broken=false;current=null;
  const save=async why=>{
    page??=current;if(saved||!page)return;saved=true;
    try{
      const file=path.join(ARTIFACTS,name.replace(/[^\p{L}\p{N}]+/gu,'-').slice(0,60));fs.mkdirSync(ARTIFACTS,{recursive:true});
      fs.writeFileSync(file+'.txt',[why,...page.problems].join('\n\n'));await page.screenshot({path:file+'.png',timeout:10000});for(const x of page.problems)t.diagnostic('页面错误：'+x.split('\n')[0]);t.diagnostic('现场存到 '+file+'.png 和 .txt');
    }catch(e){t.diagnostic('现场没存下来：'+e.message);}
  };
  const steps={diagnostic:m=>t.diagnostic(m),test:(title,f)=>t.test(title,async s=>{
    if(broken&&page.whole){s.skip('前一步没过');return;}
    try{await f(s);}catch(e){broken=true;await save(title+'\n'+e.stack);throw e;}
  })};
  try{
    page=await open();await run(page,steps);const bad=page.problems.filter(x=>!allow.some(r=>r.test(x)));
    assert.deepEqual(bad,[],'页面里有没料到的错误');
  }catch(e){await save(e.stack);throw e;}
  finally{await (page??current)?.context().browser().close();}
});
// 网页里一次跑完很多项时，用 [名字, 过没过, 细节] 的列表带回来，每项各算一个子测试
export async function report(t,rows){
  assert.ok(rows.length,'一项都没有跑');
  for(const [name,ok,detail] of rows)await t.test(name,s=>{if(detail)s.diagnostic(detail);assert.ok(ok,name+(detail?'：'+detail:''));});
}
