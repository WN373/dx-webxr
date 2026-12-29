// 把上游 wmai 的渲染器和判定内核打成一个文件。
//   node build.mjs            写到 site/vendor/maiengine.mjs
//   node build.mjs --check    只核对：打出来的内容和仓库里的是否逐字节相同
//   node build.mjs <路径>     写到别处
// 上游源码放在 upstream/（或用环境变量 WM_DIR 指定），版本见 README.md。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';

export const COMMIT='b71c7229175cd46a65a09bb3a7af10e6116463c0';
const here=path.dirname(fileURLToPath(import.meta.url));
const wanted=path.resolve(process.env.WM_DIR||path.join(here,'upstream'));
const vendored=path.join(here,'../../site/vendor/maiengine.mjs');
const arg=process.argv[2],check=arg==='--check',out=arg&&!check?path.resolve(arg):vendored;

if(!fs.existsSync(path.join(wanted,'packages')))throw Error('找不到上游源码：'+wanted+'。先按 README.md 克隆。');
const upstream=fs.realpathSync(wanted); // 是软链接的话要先换成真实路径，否则同一个文件会按两条路径各打一份
try{
  const head=execFileSync('git',['-C',upstream,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
  if(head!==COMMIT)console.warn('注意：上游是 '+head+'，仓库里的文件是用 '+COMMIT+' 打的。');
}catch{console.warn('读不到上游的提交号，跳过版本核对。');}

const find=p=>[p,p+'.ts',p+'/index.ts'].find(x=>fs.existsSync(x)&&fs.statSync(x).isFile());
const PATCH=['{ alpha: false }','{ alpha: true }'];
const result=await build({
  absWorkingDir:here,entryPoints:['entry.ts'],outfile:'maiengine.mjs',write:false,bundle:true,format:'esm',minify:true,target:'es2022',metafile:true,
  banner:{js:'/*! Bundled from wmai (github.com/AdingApkgg/wm, MIT (c) 2026 AdingApkgg), including maimai-chart-engine (Lxns-Network, MIT) and rules from simai_flutter (Project-Fukakai, MIT). See LICENSE-maiengine.txt. */'},
  plugins:[{name:'wmai',setup(b){
    b.onResolve({filter:/^@wmai\//},a=>{
      const [,name,rest]=a.path.match(/^@wmai\/([^/]+)\/?(.*)$/),file=find(path.join(upstream,'packages',name,rest||(name==='gameplay'?'src':'')));
      return file?{path:file}:{errors:[{text:'上游里没有 '+a.path}]};
    });
    b.onResolve({filter:/^ts-pattern$/},()=>({path:path.join(here,'node_modules/ts-pattern/dist/index.js')}));
    // 透明画布补丁：上游把盘面画布固定成不透明，看谱时盘面要像玻璃一样透出后面的人
    b.onLoad({filter:/MainRenderer\.ts$/},a=>{
      const src=fs.readFileSync(a.path,'utf8');
      if(src.split(PATCH[0]).length!==2)throw Error('MainRenderer.ts 里应当正好有一处 '+PATCH[0]+'，上游改过了，请重新核对补丁');
      return {contents:src.replace(...PATCH),loader:'ts'};
    });
  }}],
});
const next=Buffer.from(result.outputFiles[0].contents),size=Object.keys(result.metafile.inputs).length+' 个源文件，'+next.length+' 字节';
if(check){
  const same=fs.existsSync(vendored)&&next.equals(fs.readFileSync(vendored));
  console.log(size+(same?'，和 site/vendor/maiengine.mjs 逐字节相同':'，和 site/vendor/maiengine.mjs 不同'));
  process.exitCode=same?0:1;
}else{fs.writeFileSync(out,next);console.log(size+' → '+path.relative(process.cwd(),out));}
