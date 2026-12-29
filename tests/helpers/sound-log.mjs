// 测试时顶替 /feel.mjs：其余原样转出，只把 hitSounds 包一层，按名字记下响过的每个音。
// 每条记录：ctx 是哪一局的音频，kind 是 sound（判定音、正解音）或 cue（触碰声），name 是哪一个，options 是传进去的参数，
// starts 是它真正交给音频时钟的内容 {when, offset, buffer}
export * from './feel.mjs?real';
import {hitSounds as make} from './feel.mjs?real';
const log=globalThis.__sounds=[];globalThis.__other=[];let now=null;
const start=AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start=function(when=0,offset=0){(now?now.starts:globalThis.__other).push({when,offset,buffer:this.buffer});return start.apply(this,arguments);};
export function hitSounds(ctx){
  const real=make(ctx),wrap=(kind,options)=>(name,...rest)=>{
    const e={ctx,kind,name,options:options(rest),starts:[]},before=now;log.push(e);now=e;try{return real[kind](name,...rest);}finally{now=before;}};
  return {...real,sound:wrap('sound',r=>r[1]??{}),cue:wrap('cue',r=>({style:r[1],level:r[2]}))};
}
