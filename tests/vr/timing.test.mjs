// 时间准不准：判定偏差（原 lat）和正解音（原 guide）。都用真实的音频时钟
import assert from 'node:assert/strict';
import {openBlank,pageTest} from '../helpers/browser.mjs';

pageTest('固定晚 40 毫秒（2.4 帧）拍，量出来的偏差就是 2.4 帧',()=>openBlank(),async(page,t)=>{
  const got=await page.evaluate(async()=>{
    const {KEY,round,playLive}=await import('/tests/fake-xr.mjs'),out={};
    for(const vr of [false,true]){
      localStorage.removeItem(KEY('feel'));const {g,notes}=round('(240){4}'+Array.from({length:18},(_,i)=>i%8+1).join(',')+',E',{size:256,seconds:9});g.setVR(vr);await g.start();
      // 按谱面时刻喂触点；真正喂进去时晚了多少，用 ago 如实报告，所以和画面快慢无关
      await playLive(g,notes.map((n,i)=>({t:n.time+.04,f:late=>{g.put('x'+i,{zones:['K'+n.button],ago:late});g.lift('x'+i);}})));
      out[vr?'VR':'网页']=g.drift();
    }
    return out;
  });
  for(const [where,d] of Object.entries(got))await t.test(where,s=>{s.diagnostic('偏差 '+d+' 帧');assert.ok(Math.abs(d-2.4)<=.2);});
});
pageTest('正解音和音符对得上',()=>openBlank({sounds:true}),async(page,t)=>{
  const r=await page.evaluate(async()=>{
    const {round,playLive}=await import('/tests/fake-xr.mjs'),{g,notes}=round('(120){4}'+Array.from({length:12},(_,i)=>i%8+1).join(',')+',E',{seconds:9});g.feel.set({guide:1});await g.start();
    const music=__other.findLast(s=>s.buffer.duration>8).when,lag=[];await playLive(g,[],()=>{lag.push((g.audio.currentTime-music-g.now())*1000);return g.mode!=='playing'||g.now()>7;});
    // 起音：音效文件前面可能有静音，找到第一处超过峰值两成的地方
    const attack=({buffer:b,offset})=>{const d=b.getChannelData(0);let peak=0,i=0;for(const x of d)peak=Math.max(peak,Math.abs(x));while(Math.abs(d[i])<peak*.2)i++;return i/b.sampleRate-offset;};
    const sounds=__sounds.filter(s=>s.name==='answer'),times=notes.map(n=>n.time);
    return {silent:sounds.filter(s=>s.starts.length!==1).length,gaps:sounds.flatMap(s=>s.starts).map(s=>{const at=s.when-music;return (at+attack(s)-times.reduce((a,t)=>Math.abs(t-at)<Math.abs(a-at)?t:a))*1000;}),lag:lag.sort((a,b)=>a-b)[lag.length>>1],latency:g.audio.outputLatency*1000};
  });
  r.gaps.sort((a,b)=>a-b);const mid=r.gaps[r.gaps.length>>1];
  t.diagnostic('正解音起音 − 音符时刻：'+[r.gaps[0],mid,r.gaps.at(-1)].map(x=>x.toFixed(1)).join(' / ')+' ms（最小 / 中位 / 最大）');t.diagnostic('音频时钟 − 画面时钟：中位 '+r.lag.toFixed(1)+' ms；设备自报输出延迟 '+r.latency.toFixed(1)+' ms（只作参考，随机器变）');
  assert.equal(r.gaps.length,12,'每个音符响一声');assert.equal(r.silent,0,'有正解音没真正播出来');assert.ok(Math.abs(mid)<=3,'中位差 '+mid.toFixed(1)+' ms');
});
