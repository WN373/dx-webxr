// 打一局：时钟、判定、计分、暂停、校正，以及圆屏上的全部画面。判定规则在 live-judge.mjs，感应区和音符推进用嵌入的开源内核。
import {LiveJudge as JudgeSession} from './live-judge.mjs';
import {touchGrade} from './touch-window.mjs';
import {areaCenter,NW,padOf} from './vendor/maiengine.mjs';
import {field,readChart} from './field.mjs';
import {touchPanel,zonesAt} from './panel.mjs';
import {judgments,combo as drawCombo,word,INK} from './disc.mjs';
import {position} from './chart.mjs';
import {SKIP} from './calib.mjs';
import {feel,hitSounds,softLimit,smoothClock,median,FRAME,driftText,offsetText} from './feel.mjs';
export function lane(x,y){return 1+Math.floor((Math.atan2(x,y)+Math.PI*2)%(Math.PI*2)*4/Math.PI);}
const NUM={critical:0,perfect:1,great:3,good:6,miss:7},NAME={0:'critical',1:'perfect',3:'great',6:'good',7:'miss'};
// 按细分等级（0 到 7，见 dx-rules.mjs）给分：BREAK 的基础分和奖励分，以及其他音符
const basePoints=[1,1,1,.8,.6,.5,.4,0],bonus=[1,.75,.5,.4,.4,.4,.3,0],ordinary=[1,1,1,.8,.8,.8,.5,0];
const weight=n=>n.isBreak?NW.break:NW[n.kind]??1;
const side=()=>({main:new Map(),head:new Map(),events:[],combo:0,best:0,earned:0,extra:0,count:{0:0,1:0,3:0,6:0,7:0}});
export function player({scr,pads,onSay,onEvent,onHit=()=>{},song,calib,bga}){
  const canvas=scr.c,BIG=canvas.width,panel=touchPanel();let S=BIG,view=field(canvas,S);const g=view.g;
  const tune=feel(),opt=tune.o,clock=smoothClock();let hitOut,strike,cueAt=0,cueKey=false,hits=[],offs=[],tuning=false,raw=[],rawAt=0,applied=0,dirty=false,holding=0,answers=[],launches=[],thrift=0;
  tune.on(()=>{if(session)session.lateSec=opt.judge*FRAME;volume();});
  let ctx,gain,node,startAt=0,mode='idle',solo=false,vr=false,muted=false,serial=0,frozen=0,silent=false,last=0;
  let cur=null,label=['',''],session=null,me=side(),flash=[],heldNow=new Set(),auto=null;
  let total=1,breaks=0,touch=false,armed=0,away=false,resumeAt=0,songAt=0,holdNote='',perf='';const COUNT=1800,AHEAD=.35; // AHEAD：正解音、滑音提前多少秒排进音频时钟；画面卡住不到这么久，声音就不会丢
  // solo：贴墙模式，用徒手点真墙，盘面上的提示不一样
  const speed=(fallback=6)=>opt.speed??fallback;
  const volume=()=>{if(hitOut){hitOut.gain.value=muted?0:1;gain.gain.value=muted?0:opt.music;}};
  // 以“耳朵听到的位置”为准；声音延迟是在设备自报的输出延迟之外再补的部分。
  const now=()=>mode==='playing'||mode==='sync'?(ctx&&!silent?clock.at(ctx.currentTime-startAt-(ctx.outputLatency||0),performance.now()/1000):performance.now()/1000-startAt)-opt.sound*FRAME:frozen;
  function unlock(){if(!window.AudioContext)return;ctx??=new AudioContext();ctx.resume().catch(()=>{});if(!gain){const master=softLimit(ctx);master.output.connect(ctx.destination);gain=ctx.createGain();gain.connect(master.input);hitOut=ctx.createGain();hitOut.connect(master.input);volume();strike=hitSounds(ctx);}}
  const TRIM=1.25; // 判定音整体抬一点，彼此的比例不变
  const play=(file,kind='perfect',o={})=>strike&&!muted&&opt[kind]>0?strike.sound(file,hitOut,{...o,level:opt[kind]*(kind==='guide'?.6:TRIM),rate:opt[kind+'Tone']??1}):null;
  const cue=kind=>{const v=opt[kind==='key'?'cueKey':'cuePad'];if(strike&&!muted&&v>0)strike.cue(kind,hitOut,opt.cueStyle,v);};
  // 打中时的声音：准的按音符种类放各自的音；GREAT / GOOD 统一是压暗的打击音
  function ring(n,grade){
    if(grade==='great'||grade==='good')return play('tap','normal',{dull:grade==='great'?1100:520});
    if(n.isBreak){play('break');play('cheer');}else if(n.kind.startsWith('touch'))play(n.src?.hasFirework?'firework':'touch');else play(n.src?.isEx?'ex':'tap');
  }
  const loops=new Map(),hush=n=>{const o=loops.get(n);if(o){strike.stop(o);loops.delete(n);}};
  function halt(){for(const n of [...loops.keys()])hush(n);try{node?.stop();}catch{}node?.disconnect();node=null;}
  // kind 为 'tune' 时放校正用的小曲子：不计分，只量你拍得偏早还是偏晚
  async function start(kind){
    if(mode==='loading')return;if(mode==='playing'||mode==='paused')exit('restart');endSync();resumeAt=0;
    const stamp=++serial;unlock();halt();tuning=kind==='tune';raw=[];rawAt=-9;applied=0;holding=0;mode='loading';onEvent('mode');
    let buffer=null;
    try{const next=await (tuning?calib:song)(ctx);if(stamp!==serial)return;cur=next;buffer=next.buffer;}
    catch(e){console.warn(e);if(stamp!==serial)return;mode='idle';onEvent('mode');onSay('歌没加载出来，再点一次试试？');return;}
    const notes=cur.diff.notes;
    me=side();flash=[];heldNow.clear();panel.clear();hits=[];offs=[];clock.reset();riding.clear();taps=[];gaps=[];why={};
    // 正解音的时刻：每个音符的开头，加上长按的松手点；星星轨迹本身不响。同时的只响一次
    answers=[...new Set(notes.flatMap(n=>n.kind==='slide'?[]:n.end>n.time+FRAME?[n.time,n.end]:[n.time]).map(t=>+t.toFixed(4)))].sort((a,b)=>a-b);
    total=notes.reduce((s,n)=>s+weight(n),0);breaks=notes.filter(n=>n.isBreak).length;
    session=new JudgeSession(notes,{layout:()=>({cx:0,cy:0,radius:1}),input:{isHeld:b=>panel.held(b),isAreaHeld:a=>panel.area(a)},hooks:{
      onJudgment:(n,j,early,d)=>settle(n,NUM[j],now(),(early?-1:1)*(d>.0167?20:0),session.detail),
      onHeldChange:(n,h)=>{const was=heldNow.has(n.src);heldNow[h?'add':'delete'](n.src);if(n.kind==='touch-hold'&&was!==h){hush(n);if(h){const o=play('touch_hold');if(o)loops.set(n,o);}}},
      }},2);
    session.lateSec=opt.judge*FRAME;
    // 每判定一下都会经过这里：带正负号的偏差（秒）和等级。声音、震动、统计都从这里来。
    const record=session.timing.record.bind(session.timing);
    session.timing.record=(kind,dt,grade)=>{
      record(kind,dt,grade);if(grade==='miss')return;
      hits.push({kind,dt,grade});if(kind==='slide')return;offs.push(dt/FRAME);
      if(kind.endsWith('hold')){const a=session.active.filter(x=>!x.judged&&x.n.kind===kind&&!x.head&&Math.abs(x.n.time+dt-session_t)<.002)[0];ring(a?.n??{kind},grade);}
    };
    launches=notes.filter(n=>n.kind==='slide').map(n=>({at:n.time+n.slideDelay,brk:n.isBreak})).sort((a,b)=>a.at-b.at);
    if(strike){await Promise.race([strike.ready,new Promise(r=>setTimeout(r,4000))]);if(stamp!==serial)return;}
    if(ctx&&buffer&&ctx.state!=='running'){await Promise.race([ctx.resume().catch(()=>{}),new Promise(r=>setTimeout(r,1500))]);if(stamp!==serial)return;}
    warm(notes);roll(0);
    mode='playing';last=now();if(tuning)onSay('跟着鼓点，左右轮流拍',1700);onEvent('mode');if(away)pause();
  }
  // 每种音符第一次画都要现场准备图形，会卡一下。趁音乐还没响先画一遍，免得第一个音符出现时顿住
  function warm(notes){
    const kinds=new Map(notes.map(n=>[n.kind+n.isBreak+n.isEx+n.isEach,n])),none={main:new Map(),head:new Map(),speed:speed()};
    for(const n of kinds.values())for(const at of [n.time-.12,(n.time+n.end)/2])view.draw(cur.diff,at,none);
    for(const [i,grade] of [0,3,6,7].entries())judgments(g,S,[{note:{pos:[0,0]},grade,t:0,timing:i%2?20:-20}],0,{glow:opt.glow});
    for(let i=0;i<10;i++)drawCombo(g,S,i+10);view.empty({});
  }
  // 从 pos 秒处放音乐，并把时钟对到同一个位置
  function roll(pos){
    const buffer=cur.buffer;silent=!(ctx&&buffer);if(silent){startAt=performance.now()/1000-pos;return;}
    startAt=ctx.currentTime+.08-pos;node=ctx.createBufferSource();node.buffer=buffer;node.connect(gain);node.start(startAt+pos,pos);
  }
  // 摘下头显、打开头显菜单、切走页面：音乐和谱面一起停住，回来自己选继续还是重来
  function pause(){
    if(mode==='paused'){resumeAt=0;return;}if(mode!=='playing')return;
    frozen=now();songAt=Math.max(0,silent?performance.now()/1000-startAt:ctx.currentTime-startAt);
    mode='paused';resumeAt=0;armed=performance.now()+600;halt();panel.clear();onEvent('mode');
  }
  function resume(){if(mode!=='paused'||resumeAt||away)return;unlock();resumeAt=performance.now()+COUNT;onEvent('mode');}
  function goOn(){resumeAt=0;clock.reset();roll(songAt);mode='playing';last=now();onEvent('mode');}
  // 音画对齐：音符一拍一个落到判定圈，同时响一声“嗒”。画面和声音走的是打歌时同一套时钟，
  // 所以在这里把“声音延迟”调到看着和听着是同一下，打歌时正解音也就对上了。
  let demo=null,from=0,next=0;
  function sync(){
    if(mode==='sync'){exit();return;}unlock();if(!ctx)return;serial++;halt();panel.clear();
    demo??=readChart('(120){4}'+Array.from({length:600},(_,i)=>i%4<2?i%2?'5':'1':i%2?'7':'3').join(',')+',E',1);
    from=opt.sound;next=0;silent=false;clock.reset();startAt=ctx.currentTime+.1;mode='sync';armed=performance.now()+800;onEvent('mode');
  }
  // 声音挪了多少，判定就反着挪多少：拍子相对听到的声音不变。之后最好再校正一次判定
  function endSync(){if(mode!=='sync')return;const d=opt.sound-from;if(d)tune.set(opt.tuned?{judge:opt.judge-d,tuned:0}:{});}
  function syncStep(t){
    const notes=demo.notes;while(next<notes.length&&notes[next].time<t+.2+Math.max(0,opt.sound*FRAME)){const at=notes[next++].time;if(strike&&!muted&&startAt+at>ctx.currentTime-.02)strike.sound('answer',hitOut,{level:.8,when:Math.max(ctx.currentTime,startAt+at)});}
    if(t>notes.at(-1).time)exit();
  }
  const passed=t=>demo.notes.filter(n=>n.time<=t&&n.time>t-.5).map(n=>({note:{pos:n.at},grade:0,t:n.time,timing:0}));
  let session_t=0;
  // 结算时的声音：点按、星星头在这里响；长按是松手时再响一下；普通星星划完不出声，BREAK 星星有欢呼
  function chime(n,grade){
    if(n.kind==='slide'){if(n.isBreak)play('break_slide_cheer');return;}
    if(n.kind==='hold'||n.kind==='touch-hold'){hush(n);if(grade==='critical'||grade==='perfect')play(n.kind==='hold'?'tap':n.src?.hasFirework?'firework':'touch');return;}
    ring(n,grade);
  }
  function settle(n,grade,t,timing=0,fine=grade){
    const book=n.kind==='slide-head'?me.head:me.main;if(book.has(n.src))return;
    const e={note:{pos:n.at},grade,t,timing};book.set(n.src,e);me.events.push(e);me.count[grade]++;
    me.earned+=weight(n)*(n.isBreak?basePoints:ordinary)[fine];if(n.isBreak)me.extra+=bonus[fine];
    if(grade===7){me.combo=0;if(n.kind!=='slide-head'){const w=blame(n);why[w]=(why[w]??0)+1;}return;}
    me.best=Math.max(me.best,++me.combo);onHit(n,grade);chime(n,NAME[grade]);
  }
  const when=(at,t)=>silent?ctx.currentTime+Math.max(0,at-t):Math.max(ctx.currentTime,startAt+at);
  // 所有输入都走这里：先更新触点，再把新碰到的区和按键交给判定内核。
  // ago：这一下实际发生在多少秒之前（手柄两帧之间碰到屏幕时用）。
  function feed(e,ago=0){
    if(mode==='idle'||mode==='result')return tryOut(e);
    if(mode!=='playing'||!session)return e;const t=now()-ago;hits=[];
    if(tuning&&(e.land||e.keys.length)&&t-rawAt>.15){ // 校正：不管拍在哪，只看离最近一拍差多少
      rawAt=t;const at=t-session.lateSec,list=cur.diff.notes.slice(SKIP);let best=9;for(const n of list)if(Math.abs(at-n.time)<Math.abs(best))best=at-n.time;
      if(Math.abs(best)<.25)raw.push(best/FRAME);
    }
    session_t=t-session.lateSec;for(const b of e.buttons){if(e.keys.includes(b))flash[b]=t+.13;session.pressButton(b,t);}
    for(const a of e.areas)session.pressArea(a,t);
    if(!hits.length){for(const k of [...e.buttons,...e.areas])taps.push({t:session_t,k});if(taps.length>400)taps.splice(0,200);} // 没打中东西的，留着查漏掉的原因
    // 每次落下都有触碰声，按键和屏幕不同；打中时和判定音一起响。几根手指一起拍只响一次。
    touchSound(e);
    e.hits=hits;
    return e;
  }
  function touchSound(e){const key=e.key,wall=performance.now();if(!(key||e.land&&e.areas.length)||!(wall>cueAt||key&&!cueKey))return false;cueAt=wall+60;cueKey=key;cue(key?'key':'pad');return true;}
  // 没在打歌时随便拍：灯光、触碰声和打歌时一样，还可以叠上判定音，方便试手感
  function tryOut(e){
    e.hits=[];if(!vr||!e.fresh)return e;dirty=true;
    if(touchSound(e)&&opt.trial){const grade=opt.trial===1?'perfect':'great';ring({kind:e.keys.length||e.areas.some(a=>a[0]==='A')?'tap':'touch'},grade);e.hits=[{grade}];}
    return e;
  }
  // 这个触点正在跟着哪条星星。内核本来就允许一次跳过两个区，这里不再补，免得换位置时把路过的星星蹭掉
  const riding=new Map();
  function put(id,p){
    const old=mode==='playing'&&session?session.active.filter(a=>a.n.kind==='slide').map(a=>[a,a.trackIdx??0]):[],e=feed(panel.set(id,p),p.ago);
    if(e.land&&p.x!=null&&Math.hypot(p.x,p.y)>1.12&&![...e.zones].some(z=>z[0]==='K')&&session)taps.push({t:now()-session.lateSec,gap:lane(p.x,p.y)}); // 拍在了按键之间的隔块上
    for(const [a,i] of old)if((a.trackIdx??0)>i)riding.set(id,a);return e;
  }
  // 真的在划：星星已经出发，而且这个触点已经带着它走过两个区
  const gliding=id=>{const a=riding.get(id);return !!a&&!a.judged&&a.trackIdx>=2&&now()-session.lateSec>=a.n.time+(a.n.slideDelay??0)-.05;};
  // 这个触点正按着长条或带着星星：手稍微往回收也不能算松开
  function anchored(id){
    const a=riding.get(id);if(a&&!a.judged)return true;const p=panel.at(id);if(!p||!session)return false;
    return session.active.some(({judged,head,n})=>!judged&&head&&(n.kind==='hold'&&(p.zones.has('A'+n.button)||p.zones.has('K'+n.button))||n.kind==='touch-hold'&&p.zones.has(padOf(n.area))));
  }
  // 这个位置正好是某条已出发的星星接下来要划的地方
  function starAt(x,y,r){
    const t=now()-session.lateSec,go=session.active.filter(({judged,n})=>!judged&&n.kind==='slide'&&t>=n.time+(n.slideDelay??0)-.05);if(!go.length)return false;
    const z=zonesAt({x,y,r});return go.some(a=>session.nearSlide(a,z));
  }
  const follows=id=>{const a=riding.get(id);return !!a&&!a.judged;};
  // 吸附：打在离手垂直最近的地方。十六厘米内有正该打的音符就打它，没有就打正对着的按键（靠里则是屏幕上那一点）
  function target(x,y){
    const q=Math.hypot(x,y),spot=b=>{const a=(b-.5)*Math.PI/4,r=clampR(q);return {x:Math.sin(a)*r,y:Math.cos(a)*r,zones:['K'+b,'A'+b]};};let best=null,d=.62;
    if(mode==='playing'&&session){const t=now()-session.lateSec;for(const {n,judged,head} of session.active){
      if(judged||head||n.kind==='slide'||Math.abs(t-n.time)>.15)continue;let p;
      if(n.area){const c=areaCenter(n.area,{cx:0,cy:0,radius:1});p={x:c.x,y:-c.y,zones:[padOf(n.area)]};}else p=spot(n.button);
      const w=Math.hypot(p.x-x,p.y-y);if(w<d){d=w;best=p;}}}
    return best??(q>.75?spot(lane(x,y)):{x,y,r:.2});
  }
  const clampR=q=>Math.max(.86,Math.min(1.35,q));
  // 漏了的音符是怎么漏的。lost 由 VR 那边报：手柄这一刻追踪不到
  let taps=[],gaps=[],why={};const lost=()=>{if(mode==='playing'&&session)gaps.push(now()-session.lateSec);if(gaps.length>2000)gaps.splice(0,1000);};
  function blame(n){
    if(n.kind==='slide')return '星星没划完';
    const k=n.area?padOf(n.area):n.button,d=o=>Math.abs(o.t-n.time),a=session.active.find(x=>x.n===n);
    if(gaps.filter(t=>Math.abs(t-n.time)<.15).length>2)return '追踪丢失';
    if(!n.area&&taps.some(o=>[0,1,7].includes(Math.abs(o.gap-k))&&d(o)<.15))return '拍在按键之间';
    if(taps.some(o=>o.k===k&&d(o)<.35))return '太早或太晚';
    if(a?.stuck)return '手没抬起来';
    if(!n.area&&taps.some(o=>typeof o.k==='number'&&[1,7].includes(Math.abs(o.k-k))&&d(o)<.13))return '拍到旁边';
    return '没碰到';
  }
  const blamed=()=>{const l=Object.entries(why).sort((a,b)=>b[1]-a[1]);return l.length?'漏掉的：'+l.map(([k,v])=>k+' '+v).join(' · '):'';};
  const lift=id=>{if(panel.has(id))dirty=true;riding.delete(id);panel.lift(id);};
  // 待机时盘面只在有变化时重画；holding 是按住中间的进度（0 到 1）
  function refresh(p=0,note=''){if(p!==holding){holding=p;holdNote=note;dirty=true;}if(dirty&&(mode==='idle'||mode==='result')){dirty=false;paint();}}
  // 键盘没法划星星，也按不到夹缝里的 Touch：按对应方向的键就算碰到。
  function key(b,id){
    const t=now();
    if(mode==='playing'&&session)for(const a of session.active){
      if(a.judged)continue;const n=a.n;
      if(n.kind==='slide'&&b&&lane(...n.at)===b&&Math.abs(t-n.end)<.38){session.keyboardEnd(a);}
      else if((n.kind==='touch'||n.kind==='touch-hold')&&!a.head&&touchGrade((t-session.lateSec-n.time)*60)!==7){const z=padOf(n.area);if(z==='C'?!b:b&&(+z[1]===b||'DE'.includes(z[0])&&+z[1]%8+0===(b+1)%8)){put(id,{zones:[z,...(b?['A'+b,'B'+b]:[])]});return;}}
    }
    put(id,{zones:b?['K'+b,'A'+b,'B'+b]:['C']});
  }
  function update(){
    if(mode!=='playing')return;
    const t=now(),dt=Math.max(0,Math.min(.1,t-last));last=t;
    // 音符到点的那一刻，手是不是还压在上一下没抬
    for(const a of session.active)if(!a.judged&&a.stuck==null&&t-session.lateSec>=a.n.time)a.stuck=a.n.area?panel.area(a.n.area):panel.held(a.n.button);
    session.advance(t,dt);
    // 正解音：按谱面时刻提前排进音频时钟，不受输出延迟影响
    const shift=opt.guideShift*FRAME;while(answers.length&&answers[0]+shift<t+AHEAD+Math.max(0,opt.sound*FRAME)){const at=answers.shift()+shift;if(opt.guide>0&&ctx&&at>t-.02)play('answer','guide',{when:when(at,t)});}
    // 星星出发的滑音也按谱面时刻响
    while(launches.length&&launches[0].at<t+AHEAD+Math.max(0,opt.sound*FRAME)){const {at,brk}=launches.shift();if(ctx&&at>t-.02)play(brk?'break_slide':'slide','perfect',{when:when(at,t)});}
    if(t>cur.end+1.25){frozen=t;mode='result';armed=performance.now()+1500;halt();panel.clear();flash=[];if(tuning)finishTune();else onEvent('result',summary());}
  }
  function finishTune(){
    if(raw.length>=12&&!drift())tune.set({tuned:1});
    onEvent('result',summary());
  }
  const spread=()=>{const m=median(raw);return tenth(median(raw.map(x=>Math.abs(x-m)))*1.48);};
  const score=()=>me.earned/total*100+(breaks?me.extra/breaks:0);
  const tenth=x=>Math.round(x*10)/10;
  const summary=()=>({score:score(),best:me.best,count:me.count,full:!me.count[7],bias:tenth(median(offs)),taps:offs.length,tune:tuning});
  // 打够 15 下、中位偏差明显时，给出一键校正的数值
  const drift=()=>{const list=tuning?raw:offs,m=tenth(median(list));return mode==='result'&&list.length>=(tuning?12:15)&&Math.abs(m)>=.2?m:0;};
  function correct(){const d=drift();if(!d)return 0;tune.set({judge:opt.judge+d,tuned:1});offs=[];raw=[];applied=d;paint();return d;}
  // reason：exit 退出，restart 从头再来，discard 不留记录。打到一半的也会记成“未完成”
  function exit(reason='exit'){
    if(reason!=='discard'&&(mode==='playing'||mode==='paused')&&!tuning)onEvent('partial',{...summary(),partial:true,stopMs:Math.max(0,Math.round(now()*1000)),reason});
    endSync();serial++;halt();resumeAt=0;mode='idle';armed=performance.now()+800;session=null;panel.clear();onEvent('mode');paint();}
  const KEYCAPS={1:'I',2:'O',3:'L',4:'.',5:'X',6:'S',7:'W',8:'E'};
  let skip=0;
  // 头显跟不上时一档一档省（什么时候省由 pace.mjs 决定）：0 原样，1 盘面画得小一点，2 盘面隔帧更新。退出 VR 才恢复
  function save(n){
    thrift=n;const size=n?Math.min(BIG,768):BIG;if(size===S)return;
    S=size;canvas.width=canvas.height=S;view=field(canvas,S);scr.tex.dispose?.(); // 换了大小，显存里的贴图要重建
  }
  const thrifty=()=>['',' · 盘面 768',' · 盘面 768 隔帧'][thrift];
  // 没在打歌时，圆屏上可以放谱面预览。p：{diff,t,beat,speed,auto}，auto 是 field.mjs 的 autoplay；null 就回到待机画面
  function preview(p){if(!p&&!auto)return;auto=p;if(mode==='idle')paint();}
  const pulseAt=beat=>(1-((beat%1)+1)%1)**2;
  function showAuto(pulse){
    const {diff,t,speed:v,auto:a}=auto;view.draw(diff,t,{main:a.main,head:a.head,held:()=>true,speed:v,pulse,video:bga?.frame});
    drawCombo(g,S,a.comboAt(t),{pulse});judgments(g,S,a.recentAt(t),t,{glow:opt.glow});
  }
  function paint(){
    if(resumeAt&&performance.now()>=resumeAt)goOn();
    update();if(mode==='sync')syncStep(now());
    if(vr&&(mode==='playing'||mode==='sync')){ // 判定每帧都跑，只有盘面可能隔帧
      if(thrift>1&&(skip^=1))return;
    }
    const t=now(),beat=cur?cur.beats.beatAt(t):0,paused=mode==='paused',playing=mode==='playing'||paused,pulse=playing?pulseAt(beat):0,C=S/2;
    const down=panel.zones(),first=cur?.diff.notes[0]?.time??0;
    if(playing)view.draw(cur.diff,t,{main:me.main,head:me.head,held:n=>heldNow.has(n),speed:speed(),pulse,video:tuning?null:bga?.frame});else if(mode==='sync')view.draw(demo,t,{main:new Map(demo.notes.filter(n=>n.time<=t).map(n=>[n.src,{t:n.time,grade:0}])),head:new Map(),speed:speed()});else if(!(mode==='idle'&&auto))view.empty({});
    for(let i=1;i<=8;i++){const lit=down.has('K'+i)||flash[i]>t,m=pads[i-1];m.emissiveIntensity=lit?[.35,.7,1.5][opt.glow]:.05;m.emissive.setHex(lit?0xfff2a0:0xff6fa8);}
    if(playing||vr&&(mode==='idle'||mode==='result')){g.fillStyle=playing?'#ffffff2e':'#7ce8ff59';for(const z of panel.zones().keys())if(z[0]!=='K'){const p=zoneAt(z);g.beginPath();g.arc(C+p[0]*S*.45,C-p[1]*S*.45,S*(z==='C'?.10:.062),0,7);g.fill();}}
    if(mode==='idle'&&auto)showAuto(pulseAt(auto.beat));
    else if(mode==='idle'){const [name,diff]=label;word(g,name.length>13?name.slice(0,12)+'…':name,C,S*.42,S*.080);word(g,diff,C,S*.52,S*.046,INK.gold);if(vr){word(g,'按住中间开始',C,S*.64,S*.050,INK.gold);word(g,solo?'右侧可选歌、调触发距离和查看成绩':opt.tuned?'随便拍拍试手感，换歌按 B 或看右边':'先点右边的“校正延迟”会更准',C,S*.715,S*.031);}}
    else if(mode==='loading'){word(g,'正在准备…',C,S*.47,S*.07);word(g,tuning?'校正小曲':label[0].length>22?label[0].slice(0,21)+'…':label[0],C,S*.56,S*.042);}
    else if(mode==='result'&&tuning){
      const n=raw.length,m=drift();word(g,applied?'校正好了':'校正结果',C,S*.33,S*.095,INK.gold);
      if(applied)word(g,'判定延迟 '+offsetText(opt.judge),C,S*.47,S*.055);
      else if(n<12)word(g,'只拍到 '+n+' 下，不够算，再来一次吧',C,S*.47,S*.042);
      else{word(g,m?'整体'+driftText(m):'很准，不用调',C,S*.46,S*.075);word(g,'拍了 '+n+' 下，前后波动 ±'+spread().toFixed(1)+' 帧'+(spread()>2.5?'，不太稳，建议再来一次':''),C,S*.555,S*.031);}
      if(vr)word(g,m?'在右边面板点“应用”':solo?'请在右侧选歌开始':'按住中间开始打歌',C,S*.65,S*.040,INK.gold);
    }
    else if(mode==='result'){
      const r=summary();word(g,r.full?'全连！':'打完了',C,S*.32,S*.080,INK.gold);
      word(g,r.score.toFixed(4)+'%',C,S*.44,S*.100);word(g,'最高连击 '+r.best,C,S*.55,S*.045,'#d8deff');
      word(g,'PERFECT '+(r.count[0]+r.count[1])+'  GREAT '+r.count[3]+'  GOOD '+r.count[6]+'  MISS '+r.count[7],C,S*.63,S*.031);
      if(vr)word(g,solo?'按住圆心再来 · 右侧查看成绩':'按住中间再来 · B 离开',C,S*.70,S*.036);
      if(r.taps>=15)word(g,Math.abs(r.bias)<.2?'时机很准，没有偏早或偏晚':'整体'+driftText(r.bias),C,S*.765,S*.034,INK.gold);
      if(vr&&perf)word(g,perf+thrifty(),C,S*.82,S*.026,'#cdd6ff');if(vr&&blamed())word(g,blamed(),C,S*.862,S*.024,'#cdd6ff');
    }else if(mode==='sync'){
      judgments(g,S,passed(t),t,{glow:2});word(g,'音画对齐',C,S*.40,S*.062,INK.gold);word(g,'音符碰到圈的那一下，要正好听到“嗒”',C,S*.48,S*.030);
      word(g,'声音偏晚按 ＋，偏早按 −',C,S*.535,S*.034);word(g,'声音延迟 '+offsetText(opt.sound),C,S*.61,S*.044,INK.gold);
    }else if(paused){
      g.fillStyle='#141b4dd0';g.beginPath();g.arc(C,C,C,0,7);g.fill();
      if(resumeAt)word(g,String(Math.max(1,Math.ceil((resumeAt-performance.now())/COUNT*3))),C,C,S*.2,INK.gold);
      else{if(vr&&perf)word(g,perf+thrifty(),C,S*.72,S*.028,'#cdd6ff');word(g,'已暂停',C,S*.42,S*.11);word(g,solo?'先抬手，再按住圆心继续':vr?'按住中间继续':'点“继续”接着打',C,S*.55,S*.046,INK.gold);if(vr)word(g,'从头再来或退出，看右边面板',C,S*.62,S*.033);}
    }else{
      if(t<first-.35){const n=Math.ceil((first-t)/(60/cur.beats.bpmAt(first)));word(g,n>3?'READY':String(n),C,C,S*(.12+.03*pulse),INK.gold);}
      else drawCombo(g,S,me.combo,{pulse});
      if(!touch&&!vr&&t<first+9){g.globalAlpha=Math.min(1,(first+9-t)/1.5);for(let i=1;i<=8;i++){const [x,y]=position(i,S*.355);word(g,KEYCAPS[i],C+x,C-y,S*.034,'#cdd6ff');}if(cur.center)word(g,'D / K',C,C+S*.13,S*.034,'#cdd6ff');g.globalAlpha=1;}
      judgments(g,S,me.events.slice(-14),t,{glow:opt.glow});
    }
    if(holding>0){g.beginPath();g.arc(C,C,S*.135,-Math.PI/2,-Math.PI/2+Math.PI*2*holding);g.strokeStyle='#ffd05a';g.lineWidth=S*.022;g.lineCap='round';g.stroke();if(holdNote)word(g,holdNote,C,C-S*.19,S*.05,INK.gold);}
    scr.tex.needsUpdate=true;
  }
  const zoneAt=z=>{if(z==='C')return [0,0];const a=(+z[1]-('DE'.includes(z[0])?1:.5))*Math.PI/4,r={A:.86,B:.48,D:.9,E:.63}[z[0]];return [Math.sin(a)*r,Math.cos(a)*r];};
  canvas.style.touchAction='none';
  const spot=e=>{const b=canvas.getBoundingClientRect();return {x:((e.clientX-b.left)/b.width-.5)/.45,y:(.5-(e.clientY-b.top)/b.height)/.45,soft:e.pointerType!=='mouse',r:e.pointerType==='touch'?.05:0};};
  const drag=new Set();
  canvas.addEventListener('pointerdown',e=>{if(solo)return;e.preventDefault();touch=e.pointerType!=='mouse';try{canvas.setPointerCapture(e.pointerId);}catch{}drag.add(e.pointerId);put('p'+e.pointerId,rim(spot(e)));});
  canvas.addEventListener('pointermove',e=>{if(drag.has(e.pointerId))for(const q of e.getCoalescedEvents?.()??[e])put('p'+e.pointerId,rim(spot(q)));});
  // 屏幕上没有实体按键，盘面最外圈就当作按键
  const rim=p=>{const q=Math.hypot(p.x,p.y);if(q<=1.06)return p;const c={...p,x:p.x/q*1.05,y:p.y/q*1.05};return {...c,zones:[...zonesAt(c),'K'+lane(c.x,c.y)]};};
  for(const type of ['pointerup','pointercancel'])canvas.addEventListener(type,e=>{if(drag.delete(e.pointerId))lift('p'+e.pointerId);});
  const KEYS={Digit1:1,Digit2:2,Digit3:3,Digit4:4,Digit5:5,Digit6:6,Digit7:7,Digit8:8,KeyI:1,KeyO:2,KeyL:3,Period:4,KeyX:5,KeyS:6,KeyW:7,KeyE:8,KeyD:0,KeyK:0,
    Numpad9:1,Numpad6:2,Numpad3:3,Numpad2:4,Numpad1:5,Numpad4:6,Numpad7:7,Numpad8:8,Numpad5:0};
  window.addEventListener('keydown',e=>{
    if(solo||mode!=='playing'||e.ctrlKey||e.metaKey||e.altKey)return;
    const k=KEYS[e.code];if(k===undefined)return;e.preventDefault();if(!e.repeat){touch=false;key(k,e.code);}
  });
  window.addEventListener('keyup',e=>{if(e.code in KEYS)lift(e.code);});
  window.addEventListener('blur',()=>panel.clear());
  document.addEventListener('visibilitychange',()=>{if(!vr)leave(document.hidden);});
  function leave(v){away=v;if(v){if(solo&&mode==='loading')exit();pause();if(mode==='sync')exit();}}
  paint();
  return {get solo(){return solo;},setSolo(v){solo=v;paint();},unlock,start,sync,gliding,anchored,follows,starAt,target,lost,get blamed(){return {...why};},thrift:save,pause,resume,leave,get counting(){return !!resumeAt;},get audio(){return ctx;},exit,paint,preview,now,put,lift,armed:()=>performance.now()>armed,
    results:()=>me,refresh,get tuning(){return tuning;},beats:()=>cur?.beats,
    get mode(){return mode},setLabel(name,diff=''){label=[name,diff];paint();},
    setPerf(s){perf=s;dirty=true;},setVR(v){vr=v;away=false;save(0);exit();},mute(v){muted=v;volume();},
    feel:tune,speed,drift,correct,sample(v='perfect'){unlock();strike?.ready.then(()=>{if(v==='cueKey')cue('key');else if(v==='cuePad')cue('pad');else if(v==='guide')play('answer','guide');else ring({kind:'tap'},v==='normal'?'great':'perfect');});},
    hud:()=>({score:score(),combo:me.combo,best:me.best}),
  };
}
