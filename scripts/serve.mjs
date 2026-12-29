// 本地静态服务器，不依赖任何包，只听 127.0.0.1（浏览器把它当安全来源，WebXR 能用）。
//   node scripts/serve.mjs [--port 8932] [--root site]     端口写 0 会自动挑一个空的
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

export const SITE=path.resolve(process.env.SITE_DIR||fileURLToPath(new URL('../site/',import.meta.url)));
const TYPES={
  html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',
  json:'application/json; charset=utf-8',txt:'text/plain; charset=utf-8',md:'text/plain; charset=utf-8',svg:'image/svg+xml',
  png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',ico:'image/x-icon',
  wasm:'application/wasm',glb:'model/gltf-binary',gltf:'model/gltf+json',woff2:'font/woff2',
  wav:'audio/wav',mp3:'audio/mpeg',ogg:'audio/ogg',opus:'audio/ogg',m4a:'audio/mp4',flac:'audio/flac',
};

// 网址 → 文件。越出根目录（含软链接指到外面）、不存在、格式不对的，一律返回 null
export function locate(root,url){
  let name;try{name=decodeURIComponent(url.split(/[?#]/)[0]);}catch{return null;}
  if(!name.startsWith('/')||/[\0\\]/.test(name))return null;
  const base=fs.realpathSync(root);let file=path.join(base,name);
  if(name.split('/').includes('..'))return null;
  try{
    if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');
    file=fs.realpathSync(file);const stat=fs.statSync(file);
    return stat.isFile()&&file.startsWith(base+path.sep)?{file,stat}:null;
  }catch{return null;}
}

// maxAge：浏览器缓存多少秒。开发时为 0，每次都向服务器核对有没有改过
export function serve({root=SITE,port=8932,maxAge=0}={}){
  const server=http.createServer((req,res)=>{
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
    const hit=locate(root,req.url);
    if(!hit){res.writeHead(404,{'Content-Type':TYPES.txt}).end('没有这个文件');return;}
    const {file,stat}=hit,tag='"'+stat.size.toString(36)+'-'+stat.mtimeMs.toString(36)+'"';
    const head={'Content-Type':TYPES[path.extname(file).slice(1).toLowerCase()]??'application/octet-stream','Cache-Control':maxAge?'max-age='+maxAge:'no-cache','X-Content-Type-Options':'nosniff',ETag:tag};
    if(req.headers['if-none-match']===tag){res.writeHead(304,head).end();return;}
    res.writeHead(200,{...head,'Content-Length':stat.size});
    if(req.method==='HEAD'){res.end();return;}
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
  return new Promise((ok,no)=>{
    server.once('error',no);
    server.listen(port,'127.0.0.1',()=>ok({url:'http://127.0.0.1:'+server.address().port,root,
      close:()=>new Promise(done=>{server.close(done);server.closeAllConnections();})}));
  });
}

if(process.argv[1]&&import.meta.url===pathToFileURL(fs.realpathSync(process.argv[1])).href){
  const get=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
  const port=Number(get('port',8932)),root=path.resolve(get('root',SITE));
  try{
    if(!Number.isInteger(port)||port<0||port>65535)throw Error('端口要写 0 到 65535 之间的整数');
    const s=await serve({root,port});console.log('网站在 '+s.url+'/ （按 Ctrl+C 停止）');
    for(const k of ['SIGINT','SIGTERM'])process.once(k,()=>s.close().then(()=>process.exit(0)));
  }catch(e){console.error(e.code==='EADDRINUSE'?'端口 '+port+' 被占用了，换一个：npm run dev -- --port 0':e.message);process.exitCode=1;}
}
