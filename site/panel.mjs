// 触控面板：33 个感应区（A/B/C/D/E）加八个实体按键。手指、手柄、鼠标、键盘都先变成触点，再交给判定。
import {areaAt,areaCenter,padOf} from './vendor/maiengine.mjs';
const L={cx:0,cy:0,radius:1},OUT=1.62;export const EDGE=1.09;
const RIM=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
// 实体按键只认按键那一块（和模型画的一样大，四周多容一厘米）：触点中心要真的落在上面。
// 蹭到边、拍在两个按键之间的隔块上都不算；已经按住的，手抖出去三厘米以内不算松开
const HALF=.212,IN=1.12,OUTER=1.52;
export function keyAt({x,y},old){
  const q=Math.hypot(x,y),a=((Math.atan2(x,y)*4/Math.PI)+8)%8,b=1+Math.floor(a),held=!!old?.zones.has('K'+b),more=held?.115:.04;
  return q>=IN-(held?.05:0)&&q<=OUTER+more&&(Math.abs(a-b+.5)*Math.PI/4-HALF)*q<=more?b:0;
}
// 触点坐标以判定圈半径为 1，y 向上；r 是接触半径。
export function zonesAt({x,y,r=0,soft=false}){
  const out=new Set(),probe=(a,b)=>{const q=Math.hypot(a,b);if(q>OUT)return;if(q>EDGE)return;const z=areaAt(a,-b,L);if(z)out.add(padOf(z));};
  probe(x,y);if(r)for(const k of [.55,1])for(const [c,s] of RIM)probe(x+c*r*k,y+s*r*k);
  if(!out.size&&soft&&Math.hypot(x,y)<=EDGE){ // 手机上落在缝里的手指算最近的区
    let best=null,d=9;for(const a of ['C',...['A','B','D','E'].flatMap(k=>[1,2,3,4,5,6,7,8].map(i=>k+i))]){const p=areaCenter(a,L),q=Math.hypot(p.x-x,-p.y-y);if(q<d){d=q;best=a;}}out.add(best);
  }
  return out;
}
const laneOf=z=>z[0]==='A'||z[0]==='K'?+z[1]:0;
const hand=id=>String(id).replace(/t?\d*$/,''); // 同一只手的几个指尖、扳机触点算一只手
export function touchPanel(){
  const points=new Map();let zones=new Map();
  const lanes=()=>{const s=new Set();for(const z of zones.keys())if(laneOf(z))s.add(laneOf(z));return s;};
  function refresh(){const next=new Map();for(const p of points.values())for(const z of p.zones)next.set(z,(next.get(z)??0)+1);const old=zones,before=lanes();zones=next;const now=lanes();
    return {keys:[...next.keys()].filter(z=>!old.has(z)&&z[0]==='K').map(z=>+z[1]),areas:[...next.keys()].filter(z=>!old.has(z)&&z[0]!=='K'),buttons:[...now].filter(b=>!before.has(b))};}
  return {
    // 返回这一下新碰到的感应区和按键
    set(id,p){const z=p.zones?new Set(p.zones):zonesAt(p),old=points.get(id),k=p.zones?0:keyAt(p,old);if(k)z.add('K'+k);points.set(id,{zones:z,x:p.x,y:p.y});const e=refresh();e.land=!old||!old.zones.size;
      // 另一只手还压着同一个键时，这只手拍下去也算新的一下
      if(e.land&&![...points].some(([k,q])=>k!==id&&hand(k)===hand(id)&&[...q.zones].some(v=>z.has(v)||laneOf(v)&&[...z].some(w=>laneOf(w)===laneOf(v)))))for(const k of z){if(laneOf(k)&&!e.buttons.includes(laneOf(k)))e.buttons.push(laneOf(k));if(k[0]==='K'){if(!e.keys.includes(+k[1]))e.keys.push(+k[1]);}else if(!e.areas.includes(k))e.areas.push(k);}e.fresh=!old||[...z].some(k=>!old.zones.has(k));e.zones=z;
      // 手柄的触点有四厘米粗，划过屏幕边缘会顺带压到按键；手感和声音只看触点中心落在哪边
      e.key=e.keys.length>0&&(p.x==null||Math.hypot(p.x,p.y)>1.04);return e;},
    lift(id){if(points.delete(id))refresh();},
    clear(){points.clear();zones=new Map();},
    has:id=>points.has(id),at:id=>points.get(id),held:b=>zones.has('A'+b)||zones.has('K'+b),area:a=>zones.has(padOf(a)),lanes,zones:()=>zones,
  };
}
