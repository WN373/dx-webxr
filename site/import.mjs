import {unzipSync} from './vendor/fflate.module.mjs';
import {readMaidata} from './chart.mjs';
const MAX=96*1024*1024; // 压缩包本身和解压后都按这个上限
const audioType={mp3:'audio/mpeg',ogg:'audio/ogg',opus:'audio/ogg',wav:'audio/wav',m4a:'audio/mp4',aac:'audio/aac',flac:'audio/flac'};
const root=p=>p.replace(/[^/]*$/,'').toLowerCase();
export function unpack(buf,name){
 if(buf.length>MAX)throw Error('谱包超过 96 MB。请先去掉视频或拆成单曲谱包。');
 if(/^PK/.test(String.fromCharCode(...buf.slice(0,2)))){
   let expanded=0,seen=0;
   const videos=new Map();
   const files=unzipSync(buf,{filter:f=>{
     const n=f.name.replaceAll('\\','/');
     if(/(?:^|\/)__(?:MACOSX)|(?:^|\/)\._|\/\.{1,2}\//i.test(n))return false;
     // 视频可选，只记录位置，开 BGA 时才解压所选曲目的视频。
     if(/(?:^|\/)(?:pv|bga)\.(mp4|webm)$/i.test(n)){
       if(f.originalSize<=MAX)videos.set(root(n),f.name);
       return false;
     }
     if(!/\/(?:maidata|chart)\.txt$|^(?:maidata|chart)\.txt$|\.(mp3|ogg|wav|m4a|aac|flac|opus)$/i.test(n))return false;
     if(++seen>200)throw Error('包内谱面或音频太多。');
     expanded+=f.originalSize;if(expanded>MAX)throw Error('谱包解压后的谱面与音频超过 96 MB。');return true;
   }});
   const keys=Object.keys(files),charts=keys.filter(k=>/(?:^|[\\/])(?:maidata|chart)\.txt$/i.test(k)).sort();
   if(!charts.length)throw Error('这个谱包里找不到 maidata.txt。');
   return charts.map(k=>{
     const dir=root(k.replaceAll('\\','/')),supported=keys.filter(p=>root(p.replaceAll('\\','/'))===dir&&/\.(mp3|ogg|wav|m4a|aac|flac|opus)$/i.test(p));
     const sound=supported.find(p=>/(?:^|[\\/])(?:track|music|audio)\.[^.]+$/i.test(p))??supported[0];
     const pv=videos.get(dir);
     const video=pv?()=>{
       const bytes=unzipSync(buf,{filter:f=>f.name===pv && f.originalSize<=MAX})[pv];
       return new Blob([bytes],{type:/\.webm$/i.test(pv)?'video/webm':'video/mp4'});
     }:null;
     return {...readMaidata(new TextDecoder().decode(files[k])),video,sourceName:name,audio:sound?new Blob([files[sound]],{type:audioType[sound.split('.').at(-1).toLowerCase()]}):null};
   }).filter(x=>x.charts.length);
 }
 if(/\.txt$/i.test(name))return [{...readMaidata(new TextDecoder().decode(buf)),sourceName:name,audio:null}];
 throw Error('这个文件不是 ZIP 封装的 AstroDX 谱包。');
}
