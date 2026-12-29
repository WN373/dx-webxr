// 在网页里跑：假的头显、手柄和手，接上网站真正的输入（room.mjs）和判定（play.mjs）。
import * as T from 'three';
import {room} from '/room.mjs';
import {player} from '/play.mjs';
import {readChart} from '/field.mjs';
import {tempoMap} from '/tempo.mjs';
import {feel} from '/feel.mjs';
import {CAB,onPanel} from '/cabinet.mjs';
export {T,CAB,onPanel};

// 网站在 localStorage 里用什么前缀，写一次手感设置就知道
localStorage.clear();feel().set({});
const prefix=Object.keys(localStorage).find(k=>k.endsWith('-feel')).slice(0,-4);
export const KEY=name=>prefix+name;
export const nap=ms=>new Promise(r=>setTimeout(r,ms));

export const TIP=.035; // 手柄上碰屏幕的那一点，在射线起点前面多少米
export const button=()=>({pressed:false});
export const controller=(hand,o={})=>({handedness:hand,profiles:o.profiles??['meta-quest-touch-plus','generic-trigger-squeeze-thumbstick'],gamepad:{buttons:Array.from({length:6},button),axes:[0,0,0,0],...o.gamepad},targetRaySpace:hand+'-ray',gripSpace:hand+'-grip'});
export const fingers=(hand,...joints)=>({handedness:hand,hand:new Map(joints.map(j=>[j,j])),targetRaySpace:'none'});
const LEVEL={x:0,y:0,z:0,w:1};
// where(space) 给出手柄、关节在哪：返回 null（追踪不到）、位置，或 {position, orientation}
export function headset(sources,where,{head={x:0,y:1.2,z:0},turn=LEVEL}={}){
  const pose=s=>{const p=where(s);return p?{transform:{position:p.position??p,orientation:p.orientation??LEVEL}}:null;};
  return {session:{inputSources:sources},head,turn,getPose:pose,getJointPose:pose,getViewerPose(){return {transform:{position:this.head,orientation:this.turn}};}};
}
// 把 room 接到一局（真的或假的）上，相当于刚进 VR
export function enter(game,{watch=()=>{},cycle=()=>{},menu,env,session,seats}={}){
  const on={},world=new T.Scene(),rig=new T.Group();world.add(rig);let recenter;
  const space={addEventListener:(k,f)=>{recenter=f;}},xr={addEventListener:(k,f)=>{on[k]=f;},getReferenceSpace:()=>space,getSession:()=>session};
  const update=room(xr,world,rig,game,watch,cycle,menu,env,seats);on.sessionstart();
  return {world,rig,recenter:()=>recenter(),panel:()=>rig.children.find(o=>o.isGroup),
    frame(ms,f){update(ms,f);rig.updateMatrixWorld(true);},
    // 盘面坐标（判定圈半径为 1）→ 玩家空间里的位置；d 是离开屏幕多远，real 为真时 d 按真实的米算
    at:(x,y,d=0,real=false)=>rig.worldToLocal(onPanel(x,y,real?d*rig.scale.x:d,seats?.get()))};
}
// 真的打一局。seconds>0 时配一段静音当音乐，用音频时钟；否则没有声音，用系统时钟
export function round(source,{size=64,seconds=0,end,pads,...hooks}={}){
  const diff=readChart(source,1),c=document.createElement('canvas');c.width=c.height=size;
  const g=player({scr:{c,tex:{}},pads:pads??Array.from({length:8},()=>({emissive:{setHex(){}}})),onSay(){},onEvent(){},...hooks,
    song:async ctx=>({diff,end:end??Math.max(...diff.notes.map(n=>n.end)),beats:tempoMap(),buffer:seconds?ctx.createBuffer(1,ctx.sampleRate*seconds,ctx.sampleRate):null})});
  return {g,diff,notes:diff.notes};
}
export const gradeOf=(g,n)=>(n.kind==='slide-head'?g.results().head:g.results().main).get(n.src)?.grade??7;
// 自己拨的时钟：没有声音时只看 performance.now()，拨一格走一步，结果和机器快慢无关
export function handClock(){let t=performance.now();performance.now=()=>t;return {get now(){return t;},tick(ms){t+=ms;}};}
// 开打，每 13 毫秒调用一次 step(谱面时刻)，直到打完
export async function playThrough(g,clock,step,ms=13){
  await g.start();if(g.mode!=='playing')throw Error('没有开打：'+g.mode);
  for(let n=1;g.mode==='playing';n++){clock.tick(ms);step(g.now(),n);g.paint();if(n%300===0)await nap(0);}
  g.audio?.close();
}
// 用真实时间开打：到点就把事件交出去，f 收到这一下晚了多少秒。和真机一样，
// 每格先处理输入再往前走，机器卡一下也不会把已经拍了的当成没拍。events：[{t, f}]
export async function playLive(g,events,until=()=>g.mode==='result'){
  const todo=events.slice().sort((a,b)=>a.t-b.t);
  await new Promise(done=>{const id=setInterval(()=>{const t=g.now();while(todo.length&&todo[0].t<=t){const e=todo.shift();e.f(t-e.t);}g.paint();if(until()){clearInterval(id);done();}},16);});
}
