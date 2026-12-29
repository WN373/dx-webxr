// 内置曲和校正小曲的合成结果
import test from 'node:test';
import assert from 'node:assert/strict';
import {site} from '../helpers/node.mjs';

const S=await site('song.mjs'),C=await site('calib.mjs'),{parseChart}=await site('chart.mjs');
const scan=d=>{let peak=0,sum=0,bad=0;for(const x of d){if(!Number.isFinite(x))bad++;peak=Math.max(peak,Math.abs(x));sum+=x*x;}return {peak,bad,rms:Math.sqrt(sum/d.length)};};
const {L,R}=S.synthSong();

test('内置曲：左右声道一样长，时长对得上，盖得住整份谱面',()=>{
  assert.equal(L.length,R.length);assert.ok(Math.abs(L.length/S.RATE-S.songLength)<.001);
  for(const c of S.songTrack(null).charts){const last=Math.max(...parseChart(c.src,S.songTrack(null).offset).notes.map(n=>n.end));assert.ok(last<S.songLength,c.name+' 的最后一个音符在 '+last+' 秒');}
});
test('内置曲：没有 NaN，峰值不超过 1，也不是静音',()=>{
  for(const d of [L,R]){const s=scan(d);assert.equal(s.bad,0);assert.ok(s.peak<=1,'峰值 '+s.peak);assert.ok(s.rms>.02,'平均响度 '+s.rms);}
});
test('转成 WAV：长度、采样率和格式头都对',async()=>{
  const b=S.toWav({length:L.length,sampleRate:S.RATE,numberOfChannels:2,getChannelData:i=>[L,R][i]}),v=new DataView(await b.arrayBuffer());
  assert.equal(b.type,'audio/wav');assert.equal(v.byteLength,44+L.length*2);assert.equal(v.getUint32(0),0x52494646);assert.equal(v.getUint32(24,true),S.RATE);assert.equal(v.getUint32(40,true),L.length*2);
});
test('校正小曲：时长够打完全部拍子，没有 NaN，峰值不超过 1',()=>{
  const rate=24000,b=C.calibMusic({sampleRate:rate,createBuffer:(_,n)=>{const d=new Float32Array(n);return {d,getChannelData:()=>d};}}),s=scan(b.d),notes=parseChart(C.calibSource,C.LEAD).notes;
  assert.equal(notes.length,C.TAPS);assert.ok(b.d.length/rate>notes.at(-1).t+1);assert.equal(s.bad,0);assert.ok(s.peak<=1&&s.rms>.01);
});
