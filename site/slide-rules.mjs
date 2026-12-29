// Sensor progression is separate from the rendered line. Times use the last
// section of each track, following MaiMuriDX. Complex paths use geometry.
import {isWifi,padOf} from './vendor/maiengine.mjs';
const mod=i=>((i%8)+8)%8,wrap=i=>mod(i-1)+1;
// Wi-Fi 星星的三条路，要都划完
function wifiLanes(i){
 const A=d=>'A'+wrap(i+d),B=d=>'B'+wrap(i+d),D=d=>'D'+wrap(i+d);
 return [
   [[A(0)],[B(1)],[B(2)],[A(3),D(4)]],
   [[A(0)],[B(0)],['C'],[B(4),A(4)]],
   [[A(0)],[B(-1)],[B(-2)],[A(5),D(5)]],
 ];
}
const cache=new WeakMap();
function segment(seg,fallback){
 const {startPos:i,endPos:j,type}=seg,step=mod(j-i),sign=step>4?-1:1,length=Math.min(step,8-step);
 const A=d=>'A'+(mod(i+d-1)+1),B=d=>'B'+(mod(i+d-1)+1);
 const ends=(middle,ratio)=>({zones:[[A(0)],...middle,[A(step)]],ratio});
 if(type==='-'&&length===2)return ends([[A(sign),B(sign)]],.192);
 if(type==='-'&&length===3)return ends([[B(sign)],[B(sign*2)]],.179);
 if(type==='v'||type==='-'&&length===4)return ends([[B(0)],['C'],[B(step)]],.16287);
 if(type==='s'||type==='z'){
   const k=type==='s'?-1:1;
   return ends([[B(k)],[B(2*k)],['C'],[B(-2*k)],[B(-k)]],.105);
 }
 if(type==='V'&&seg.midPos){
   const one=segment({...seg,type:'-',endPos:seg.midPos},fallback);
   const two=segment({...seg,type:'-',startPos:seg.midPos},fallback);
   const zones=one.zones.concat(two.zones.slice(1));
   return {zones,ratio:two.zones.length===3?.096:two.zones.length===4?.102:.095};
 }
 if(type==='p'||type==='q'){
   const k=type==='p'?-1:1,span=4+mod(k*step-4);
   return ends(Array.from({length:span-1},(_,x)=>[B(k*(x+1))]),[.169,.144,.125,.102,.092,.084,.082,.075][span-4]);
 }
 if(type==='pp'||type==='qq'){
   const k=type==='pp'?1:-1,d=mod(step*k),a=x=>A(x*k),b=x=>B(x*k);
   const part=[[b(0)],['C'],[b(3)]];
   if(d!==2)part.push([a(2)]);
   if(d!==1&&d!==2)part.push([a(1)]);
   if(d===7)part.push([a(0),b(0)]);
   else if(d>=3){
     part.push([b(0)]);
     if(d===6)part.push([b(-1)]);
     else if(d===5)part.push([b(-1),'C'],[b(-2),b(-3)]);
     else part.push(['C'],[b(d)]);
   }
   return ends(part,[.073,.087,.151,.07,.07,.071,.081,.06][d]);
 }
 const raw=fallback([seg]).map(padOf),arc=['^','<','>'].includes(type);
 const zones=raw.filter(z=>arc?z[0]==='A':!/^[DE]/.test(z)).map(z=>[z]);
 return {zones,ratio:arc?.465/Math.max(1,zones.length-1):1/Math.max(1,zones.length)};
}
export function route(n,fallback){
 if(cache.has(n))return cache.get(n);
 const parts=n.slideSegs||[];
 let lanes,ratio=0;
 if(parts.length===1&&isWifi(parts[0])){
   lanes=wifiLanes(n.button);ratio=.16287;
 }else{
   const zones=[];let extent=0;
   for(const seg of parts){
     const piece=segment(seg,fallback);
     const len=Math.max(1,seg.cachedChain?.length||piece.zones.length);
     extent+=len;ratio=piece.ratio*len/extent;
     zones.push(...piece.zones.slice(zones.length?1:0));
   }
   lanes=[zones];
 }
 const result={lanes,tail:(n.slideDur||0)*ratio};
 cache.set(n,result);return result;
}
// A held zone advances when it is released. The next zone can bypass the
// current one, except for mandatory intermediate zones in short lines.
export function progress(lane,state,down){
 while(state.step<lane.length){
   const i=state.step,here=lane[i].some(down);
   if(i===lane.length-1){if(here)state.step++;break;}
   if(state.held&&!here){state.held=false;state.step++;continue;}
   if(here)state.held=true;
   const required=lane.length<=3&&i===lane.length-2||lane[i].length===2&&lane[i][0][0]==='A'&&lane[i][1][0]==='B'&&state.largeV;
   if(required||!lane[i+1].some(down))break;
   state.step++;state.held=true;
 }
}
