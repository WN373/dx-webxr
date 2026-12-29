// 起一个临时服务器，把网址放进 BASE，然后一个文件接一个文件地跑测试。
//   node scripts/test.mjs <目录或文件…> [其他 node --test 参数]
// 环境变量：SITE_DIR 换一份网站；CHROMIUM_PATH 换一个浏览器；TEST_PORT 固定端口；TEST_TIMEOUT 单个文件最多多少毫秒。
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {serve,SITE} from './serve.mjs';

const args=process.argv.slice(2),flags=args.filter(a=>a.startsWith('--')),files=[];
for(const a of args.filter(a=>!a.startsWith('--'))){
  if(!fs.existsSync(a)){console.error('没有这个测试：'+a);process.exit(1);}
  if(fs.statSync(a).isDirectory())for(const f of fs.readdirSync(a,{recursive:true}).sort()){if(f.endsWith('.test.mjs'))files.push(path.join(a,f));}
  else files.push(a);
}
if(!files.length){console.error('用法：node scripts/test.mjs <目录或文件…>');process.exit(1);}

// 缓存按 GitHub Pages 的样子给 10 分钟，“第二次打开”才和线上一样
const server=await serve({root:SITE,port:Number(process.env.TEST_PORT||0),maxAge:600});
const child=spawn(process.execPath,['--test','--test-concurrency=1','--test-timeout='+(process.env.TEST_TIMEOUT||240000),'--test-reporter=spec',...flags,...files],
  {stdio:'inherit',env:{...process.env,BASE:server.url,SITE_DIR:SITE}});
let stopped=0;
// 终端里按 Ctrl+C 时，子进程也会收到同一个信号；这里等它把浏览器关好再走，等不到就强行结束
for(const [name,code] of [['SIGINT',130],['SIGTERM',143]])process.on(name,()=>{
  if(stopped){child.kill('SIGKILL');return;}
  stopped=code;child.kill(name);setTimeout(()=>child.kill('SIGKILL'),5000).unref();
});
const code=await new Promise(done=>{child.on('error',e=>{console.error(e);done(1);});child.on('exit',(c,sig)=>done(c??(sig?1:0)));});
await server.close();process.exit(stopped||code);
