// 不开浏览器，直接在 Node 里载入网站的模块。
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {registerHooks} from 'node:module';
import {SITE} from '../../scripts/serve.mjs';

globalThis.window??=globalThis; // 判定内核载入时会找 window
// 和 index.html 的 importmap 一样，把 three 指到仓库里自带的那份
const three=pathToFileURL(path.join(SITE,'vendor/three.module.min.js')).href;
registerHooks({resolve:(name,context,next)=>name==='three'?{url:three,shortCircuit:true}:next(name,context)});

export const site=name=>import(pathToFileURL(path.join(SITE,name)).href);
export {SITE};
