// 本地服务器：类型对、不越出网站目录、只听本机
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {serve} from '../../scripts/serve.mjs';

test('静态服务器',async t=>{
  const top=fs.mkdtempSync(path.join(os.tmpdir(),'serve-')),root=path.join(top,'site');fs.mkdirSync(path.join(root,'子目录'),{recursive:true});
  for(const [f,s] of Object.entries({'site/index.html':'首页','site/a.mjs':'export{}','site/b.wasm':'x','site/子目录/index.html':'内页','secret.txt':'秘密','site-other.txt':'邻居'}))fs.writeFileSync(path.join(top,f),s);
  fs.symlinkSync(path.join(top,'secret.txt'),path.join(root,'link.txt'));
  const s=await serve({root,port:0});t.after(async()=>{await s.close();fs.rmSync(top,{recursive:true});});
  // 不用 fetch：它会先把网址里的 .. 整理掉
  const get=(url,o={})=>new Promise((ok,no)=>http.request(s.url,{path:url,...o},r=>{let b='';r.on('data',d=>{b+=d;}).on('end',()=>ok({status:r.statusCode,type:r.headers['content-type'],tag:r.headers.etag,body:b}));}).on('error',no).end());
  await t.test('首页、子目录、带参数的网址',async()=>{assert.equal((await get('/')).body,'首页');assert.equal((await get('/%E5%AD%90%E7%9B%AE%E5%BD%95/')).body,'内页');assert.equal((await get('/?a=1')).body,'首页');});
  await t.test('模块和 wasm 的类型',async()=>{assert.match((await get('/a.mjs')).type,/^text\/javascript/);assert.equal((await get('/b.wasm')).type,'application/wasm');});
  await t.test('出不了网站目录',async()=>{for(const p of ['/../secret.txt','/%2e%2e/secret.txt','/..%2fsecret.txt','/子目录/../../secret.txt'.replace('子目录','%E5%AD%90%E7%9B%AE%E5%BD%95'),'/../site-other.txt','/..%5csecret.txt','/link.txt','/%00','/%zz','/没有'].map(encodeURI))assert.equal((await get(p)).status,404,p);
    for(const p of ['/%2e%2e/secret.txt','/..%2fsecret.txt'])assert.equal((await get(p)).status,404,p);});
  await t.test('没改过就回 304；不接受写入',async()=>{const {tag}=await get('/a.mjs');assert.equal((await get('/a.mjs',{headers:{'If-None-Match':tag}})).status,304);assert.equal((await get('/a.mjs',{method:'POST'})).status,405);});
  await t.test('只听 127.0.0.1',()=>assert.ok(s.url.startsWith('http://127.0.0.1:')));
});
