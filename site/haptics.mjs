// 手柄震动。Quest 用 hapticActuators[0].pulse()；PICO 等头显的浏览器可能只给 vibrationActuator，或者只在 navigator.getGamepads() 里给。
// 太短太轻的震动在别家的马达上感觉不到，所以 Quest 以外的手柄有个下限。
const LEN=40,POWER=.4,TEST=400;
const good=r=>r!==false&&r!=='not-supported'&&r!=='invalid-parameter';
export const isMeta=(s,ua=globalThis.navigator?.userAgent??'')=>!/pico/i.test(ua)&&(s.profiles??[]).some(p=>/^(oculus|meta)-/.test(p));
// 这个手柄能用的马达，同一个只算一次
export function actuators(s,pads=()=>globalThis.navigator?.getGamepads?.()??[]){
 const of=g=>g?[g.hapticActuators?.[0],g.vibrationActuator]:[],usable=x=>x&&(x.pulse||x.playEffect);
 let list=of(s.gamepad).filter(usable);
 if(!list.length&&s.handedness!=='none')try{list=[...pads()].filter(g=>g&&g.hand===s.handedness).flatMap(of).filter(usable);}catch{}
 return [...new Set(list)];
}
async function drive(a,v,len){
 try{return good(await (a.pulse?a.pulse(v,len):a.playEffect('dual-rumble',{startDelay:0,duration:len,strongMagnitude:v,weakMagnitude:v})));}catch{return false;}
}
export function haptics(){
 let busy=0,state='';
 const send=(s,v,len)=>{const all=actuators(s);return (isMeta(s)?all.slice(0,1):all).map(a=>drive(a,v,len));};
 return {
  // 返回实际震多久，方便调用的人把下一下错开
  play(s,power,len,gain=1){
   if(!isMeta(s)){power=Math.max(power,POWER);len=Math.max(len,LEN);}
   const v=Math.min(1,power*gain);if(v>0&&performance.now()>=busy)send(s,v,len);return len;
  },
  // 最大力度长震一下，震完之前不让别的打断
  async test(sources){
   busy=performance.now()+TEST;state='sent';
   const sent=sources.filter(s=>!s.hand&&s.gamepad).flatMap(s=>send(s,1,TEST));
   if(!sent.length)state='none';else if(!(await Promise.all(sent)).some(Boolean))state='refused';
   return state;
  },
  get label(){return {none:'浏览器不支持震动',refused:'浏览器没让震动',sent:'震动已发出'}[state]??'试一下震动';},
 };
}
