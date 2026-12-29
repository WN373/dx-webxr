// 测试用的谱面、声音和 .adx 谱包，全部现场生成，仓库里不放任何现成的歌。
import {site} from './node.mjs';

// 一小段 WAV：每拍一声短促的“嘀”。seconds 长度，bpm 速度，first 第一拍的时刻
export function beeps({seconds=6,bpm=120,first=1,rate=8000}={}){
  const n=Math.round(seconds*rate),out=Buffer.alloc(44+n*2);
  out.write('RIFF',0);out.writeUInt32LE(36+n*2,4);out.write('WAVEfmt ',8);out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(1,22);
  out.writeUInt32LE(rate,24);out.writeUInt32LE(rate*2,28);out.writeUInt16LE(2,32);out.writeUInt16LE(16,34);out.write('data',36);out.writeUInt32LE(n*2,40);
  for(let t=first;t<seconds;t+=60/bpm)for(let i=0;i<rate*.05;i++){const at=Math.round(t*rate)+i;if(at<n)out.writeInt16LE(Math.round(9000*Math.sin(2*Math.PI*880*i/rate)*Math.exp(-i/rate/.015)),44+at*2);}
  return new Uint8Array(out);
}
// 一串点按：每四分音符一个，绕着圈打
export const taps=(n,bpm=120)=>'('+bpm+'){4}'+Array.from({length:n},(_,i)=>i%8+1).join(',')+',E';
// charts：{4:'谱面', 5:'谱面'}，数字是 maidata 里的难度编号
export const maidata=({title='测试曲 A',first=1,charts={4:taps(10)}}={})=>
  '&title='+title+'\n&artist=自动生成\n&first='+first+'\n'+Object.entries(charts).map(([d,src])=>'&lv_'+d+'=1\n&inote_'+d+'='+src+'\n').join('');
export async function zip(files,o={level:6}){
  const {zipSync}=await site('vendor/fflate.module.mjs');
  return zipSync(Object.fromEntries(Object.entries(files).map(([k,v])=>[k,typeof v==='string'?new TextEncoder().encode(v):v])),o);
}
// .adx 就是 zip：maidata.txt 加 track.*
export const pack=async(o={})=>zip({'maidata.txt':maidata(o),'track.wav':beeps(o)});
