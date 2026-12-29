// 圆屏上的文字、判定特效和连击。
import {styleJudgment} from './playback.mjs';
const TAU=Math.PI*2,FONT='"Baloo 2","Arial Rounded MT Bold",system-ui,sans-serif';
export const INK={deep:'#141b4d',mid:'#26308a',line:'#8fa4ff',ivory:'#fffdf2',gold:'#ffd05a',pink:'#ff7fb8',aqua:'#7ce8ff'};
// 描边字很费时间，而同一个字每帧都在重画：先画到小画布上存着，之后只贴图。大小按 2 的幂分档，只缩不放，不会发糊。
const stamps=new Map(),KEEP=120;
function stamp(s,px,color,outline,weight){
  const id=px+color+outline+weight+s;let c=stamps.get(id);if(c){stamps.delete(id);stamps.set(id,c);return c;}
  c=document.createElement('canvas');let g=c.getContext('2d');const font=weight+' '+px+'px '+FONT;g.font=font;
  c.width=Math.ceil(g.measureText(s).width+px*.5);c.height=Math.ceil(px*1.7);g=c.getContext('2d');g.font=font;g.textAlign='center';g.textBaseline='middle';g.translate(c.width/2,c.height/2);
  if(outline){g.lineJoin='round';g.lineWidth=px*.22;g.strokeStyle=outline;g.strokeText(s,0,0);}
  g.fillStyle=color;g.fillText(s,0,0);
  if(stamps.size>=KEEP)stamps.delete(stamps.keys().next().value);stamps.set(id,c);return c;
}
export function word(g,s,x,y,size,color=INK.ivory,{outline=INK.deep,mirror=false,weight=800}={}){
  s=String(s);if(!s||!(size>0))return;const px=Math.max(16,2**Math.ceil(Math.log2(size))),c=stamp(s,px,color,outline,weight),k=size/px;
  g.save();g.translate(x,y);if(mirror)g.scale(-1,1);g.drawImage(c,-c.width*k/2,-c.height*k/2,c.width*k,c.height*k);g.restore();
}
function starPath(g,x,y,r,spin=0,inner=.5){
  g.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2+spin,q=i%2?r*inner:r;g[i?'lineTo':'moveTo'](x+Math.cos(a)*q,y+Math.sin(a)*q);}g.closePath();
}
// glow：0 只留文字，1 一圈淡淡的细环，2 再加亮环和飞星
export function judgments(g,S,events,t,{mirror=false,glow=2}={}){
  const c=S/2,R=S*.45;
  for(const e of events){
    const age=Math.max(0,t-e.t);if(age>.38)continue;const [label,color,timing]=styleJudgment(e),p=e.note.path?e.note.path(1):e.note.pos;
    const x=c+p[0]*R,y=c-p[1]*R,k=age/.38,pop=1+(glow>1?.35:.10)*Math.max(0,1-age/.09);
    g.globalAlpha=Math.min(1,(1-k)*2.4);
    if(e.grade!==7&&glow===1){g.globalAlpha*=.38;g.beginPath();g.arc(x,y,S*(.035+.030*Math.sqrt(k)),0,TAU);g.strokeStyle=color;g.lineWidth=S*.007*(1-k);g.stroke();g.globalAlpha=Math.min(1,(1-k)*2.4);}
    if(e.grade!==7&&glow>1){g.beginPath();g.arc(x,y,S*(.03+.09*Math.sqrt(k)),0,TAU);g.strokeStyle=color;g.lineWidth=S*.014*(1-k);g.stroke();
      for(let i=0;i<6;i++){const a=i*TAU/6+e.t*9,r=S*(.04+.10*Math.sqrt(k));starPath(g,x+Math.cos(a)*r,y+Math.sin(a)*r,S*.013*(1-k),a);g.fillStyle=color;g.fill();}}
    word(g,label==='CRITICAL PERFECT'?'PERFECT':label,c+p[0]*R*.68,c-p[1]*R*.68-S*.02*k,S*.040*pop,color,{mirror});
    if(timing)word(g,timing,c+p[0]*R*.68,c-p[1]*R*.68+S*.034,S*.026,'#fff',{mirror});
  }
  g.globalAlpha=1;
}
export function combo(g,S,n,{mirror=false,pulse=0,y=.5}={}){
  if(n<2)return;word(g,String(n),S/2,S*(y-.015),S*(.105+.018*pulse),n>=50?INK.gold:INK.ivory,{mirror});word(g,'COMBO',S/2,S*(y+.055),S*.030,INK.ivory,{mirror});
}
