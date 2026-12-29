// 手感设置与打击音。设置存在浏览器里，网页和 VR 面板共用一份。
import {slot} from './edition.mjs';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// speed 为 null 时默认 6；sound / judge 的单位是 60 帧下的帧，一档 0.1 帧
export const FRAME=1/60;
// music 音乐、perfect 打准、normal 普通击中（GREAT / GOOD）、cueKey / cuePad 碰到按键 / 屏幕
export const FEEL={speed:null,sound:0,judge:0,perfect:1,normal:.8,music:.7,cueKey:1,cuePad:1,perfectTone:1,normalTone:1,cueStyle:0,trial:1,tuned:0,glow:1,hapticKey:1,hapticPad:1,rate:0,snap:1,wide:3,guide:0,guideShift:0,wallLearn:1};
const VOL=[0,1,.1],LOUD=[0,1.5,.1],PITCH=[.8,1.25];
export const RANGE={speed:[3,9,.25],sound:[-6,24,.1],judge:[-15,15,.1],perfect:VOL,normal:VOL,music:VOL,cueKey:LOUD,cuePad:LOUD,hapticKey:[0,1,.2],hapticPad:[0,1,.2],rate:[0,120,1],snap:[0,3,1],wide:[0,3,1],guide:VOL,guideShift:[-6,6,.1],perfectTone:PITCH,normalTone:PITCH,cueStyle:[0,2,1],trial:[0,2,1],tuned:[0,1,1],glow:[0,2,1],wallLearn:[0,1,1]};
export const GLOWS=['特效关','特效弱','特效强'];
export const TONES=[[.8,'低'],[1,'中'],[1.25,'高']];
export const toneName=v=>TONES.find(t=>t[0]===v)?.[1]??'中',nextTone=v=>TONES[(TONES.findIndex(t=>t[0]===v)+1)%TONES.length][0];
export const VOICES=[['perfect','PERFECT'],['normal','普通击中']];
// VR 面板每一页管哪些设置（“恢复默认”只动这一页）
export const PAGES={feel:['speed','sound','judge','rate','snap','wide'],voice:['music','perfect','normal','perfectTone','normalTone','guide','guideShift'],touch:['cueKey','cuePad','cueStyle','hapticKey','hapticPad','trial','glow']};
// 打歌时的两个辅助各用哪个键，自己选：snap 吸附（按一下就打中垂直最近的按键），wide 放宽（按住时差一点没碰到也算）。B / Y 留给暂停
export const AIDS=[['关',-1],['扳机',0],['侧键',1],['A / X',4]],AID={snap:'吸附',wide:'放宽'};
export const nextAid=(o,k)=>{const other=o[k==='snap'?'wide':'snap'];let v=o[k];do v=(v+1)%AIDS.length;while(v&&v===other);return v;}; // 两个辅助不会选到同一个键
export const TRIALS=['只有触碰','+PERFECT','+普通']; // 没开始时试拍，要不要叠上判定音
export function feel(){
  const o={...FEEL},subs=[];
  const fit=(k,v)=>k==='speed'&&v==null?null:Number.isFinite(+v)?clamp(Math.round(+v*100)/100,RANGE[k][0],RANGE[k][1]):FEEL[k];
  try{const s=JSON.parse(localStorage.getItem(slot('feel')))??{};if('haptic' in s)s.hapticKey??=s.hapticPad??=s.haptic;for(const k in FEEL)if(k in s)o[k]=fit(k,s[k]);}catch{}
  return {o,on:f=>subs.push(f),set(patch){for(const k in patch)if(k in FEEL)o[k]=fit(k,patch[k]);try{localStorage.setItem(slot('feel'),JSON.stringify(o));}catch{}subs.forEach(f=>f(o));}};
}
export const offsetText=f=>(f>0?'+':f<0?'−':'')+Math.abs(f).toFixed(1)+' 帧';
export const driftText=f=>'偏'+(f>0?'晚 ':'早 ')+Math.abs(f).toFixed(1)+' 帧';
// 判定音和正解音是落雪查分器的原始文件；GREAT / GOOD 上游没有，用同一个打击音压低、压暗。
// 触碰声是自己合成的：判定音集中在 800-3200 Hz，按键的“嗒”靠它下面 400-600 Hz 的厚度才听得出来，光有高频会被盖住；屏幕更低、更软、更轻。
const DIR=new URL('./vendor/lxns-sounds/',import.meta.url),LEAD=.0495; // 原文件开头的静音
const FILES=['answer','tap','ex','touch','break','cheer','slide','break_slide','break_slide_cheer','firework','touch_hold'];
// 同一种音只留最后一声，和上游一致
const SOLO=new Set(['ex','break','cheer','slide','break_slide','break_slide_cheer','firework','touch_hold']);
// 每套各自的增益，按 A 计权响度定：按键和打击音差不多响，屏幕低 10 dB 左右，只留一点感觉
const GAIN=[{key:1.05,pad:.33},{key:.60,pad:.23},{key:1.15,pad:.28}];
// 软限幅：七成以内原样通过，再大就圆滑压住，叠在一起也不会爆音；不像压缩器那样带来延迟
export function softLimit(ctx){
  const w=ctx.createWaveShaper(),n=4097,c=new Float32Array(n);for(let i=0;i<n;i++){const x=(i/(n-1)*2-1)*3,a=Math.abs(x);c[i]=Math.sign(x)*(a<.7?a:.7+.29*Math.tanh((a-.7)/.29));}
  const g=ctx.createGain();g.gain.value=1/3;w.curve=c;g.connect(w);return {input:g,output:w};
}
export const CUES=['嗒 / 噗','叮 / 水滴','啪 / 沙']; // 按键 / 屏幕
export function cueBank(ctx){
  const R=ctx.sampleRate,T=Math.PI*2;
  const make=(sec,f)=>{const n=Math.ceil(sec*R),b=ctx.createBuffer(1,n,R),d=b.getChannelData(0);let peak=0,prev=0,low=0,seed=7;
    for(let i=0;i<n;i++){const t=i/R;seed=(seed*16807)%2147483647;const x=seed/1073741824-1;low+=(x-low)*.05;d[i]=f(t,(x-prev)*.5,low*4)*Math.min(1,(sec-t)/.006);prev=x;peak=Math.max(peak,Math.abs(d[i]));}
    for(let i=0;i<n;i++)d[i]*=.8/peak;return b;};
  const s=(f,t,k)=>Math.sin(T*f*t)*Math.exp(-t/k),e=(t,k)=>Math.exp(-t/k),sweep=(a,b,d,t)=>Math.sin(T*(a*t+(b-a)*Math.min(t,d)*(t<d?t/(2*d):1-d/(2*t))));
  return [
    {key:make(.10,(t,h)=>s(520,t,.027)*1+s(410,t,.022)*.5+s(3700,t,.0045)*.55+h*e(t,.0012)*.5),pad:make(.08,(t,h,l)=>sweep(300,190,.03,t)*e(t,.020)*Math.min(1,t/.0015)+l*e(t,.006)*.2)},
    {key:make(.10,(t,h)=>s(620,t,.020)*.9+s(3950,t,.026)*.42+s(6200,t,.012)*.2+h*e(t,.001)*.3),pad:make(.08,t=>sweep(260,480,.045,t)*e(t,.020)*Math.min(1,t/.002))},
    {key:make(.08,(t,h,l)=>s(560,t,.014)*.8+s(830,t,.010)*.5+l*e(t,.012)*.9+h*e(t,.003)*.35),pad:make(.05,(t,h,l)=>l*e(t,.012))},
  ];
}
export function hitSounds(ctx){
  const raw={},solo={},cues=cueBank(ctx);
  const ready=Promise.all(FILES.map(async f=>{try{raw[f]=await ctx.decodeAudioData(await (await fetch(new URL(f+'.wav',DIR))).arrayBuffer());}catch(e){console.warn('音效没加载出来：'+f,e);}}));
  // dull：GREAT / GOOD 用的低通频率
  function sound(file,out,{when=0,level=1,rate=1,dull=0}={}){
    const b=raw[file];if(!b)return null;const n=ctx.createBufferSource(),v=ctx.createGain(),at=Math.max(when,ctx.currentTime);
    n.buffer=b;n.playbackRate.value=rate;v.gain.value=level;let tail=v;
    if(dull){tail=ctx.createBiquadFilter();tail.type='lowpass';tail.frequency.value=dull;v.connect(tail);}
    n.connect(v);tail.connect(out);n.onended=()=>tail.disconnect();n.start(at,LEAD);
    if(SOLO.has(file)){const old=solo[file];if(old)stop(old,at);solo[file]={n,v};}
    return {n,v};
  }
  function stop(o,at=ctx.currentTime){try{o.v.gain.setTargetAtTime(0,at,.006);o.n.stop(at+.04);}catch{}}
  function cue(kind,out,style,level){const n=ctx.createBufferSource(),v=ctx.createGain();n.buffer=cues[style][kind];v.gain.value=level*GAIN[style][kind];n.connect(v).connect(out);n.onended=()=>v.disconnect();n.start();}
  return {ready,sound,stop,cue};
}
// 音频时钟按缓冲块跳变，用系统时钟补平；差太多（切后台、卡住）才直接对齐。
export function smoothClock(){
  let a=NaN,p=0;
  return {reset(){a=NaN;},at(raw,perf){
    if(!Number.isFinite(a)){a=raw;p=perf;return a;}
    const dt=Math.max(0,perf-p),guess=a+dt,err=raw-guess;p=perf;a=Math.abs(err)>.08?raw:guess+err*(1-Math.exp(-dt/.8));return a;
  }};
}
export const median=xs=>{const s=xs.slice().sort((a,b)=>a-b),n=s.length;return n?n%2?s[n>>1]:(s[n/2-1]+s[n/2])/2:0;};
