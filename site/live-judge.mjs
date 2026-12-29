import {JudgeSession,padOf} from './vendor/maiengine.mjs';
import {touchGrade} from './touch-window.mjs';
import {EPS,grades,tapGrade,holdGrade,slideGrade,slideTimeout} from './dx-rules.mjs';
import {route,progress} from './slide-rules.mjs';
import {findTouchGroups} from './touch.mjs';

// No opponent or level parameters. XR and the page feed the same timed sensor events.
export class LiveJudge extends JudgeSession {
 constructor(notes,...options){
   super(notes,...options);
   this.groups=new Map();
   const touches=notes.filter(n=>n.kind==='touch').map(n=>({n,kind:n.kind,t:n.time,area:padOf(n.area)}));
   for(const group of findTouchGroups(touches)){
     group.count=0;
     for(const {n} of group.notes)this.groups.set(n,group);
   }
 }
 result(a,index,dt=0){
   if(a.judged)return;
   this.detail=index;
   super.settle(a,grades[index],dt<0,Math.abs(dt));
   const group=this.groups.get(a.n);
   if(group&&index!==7&&++group.count===group.needed){
     for(const b of this.active)if(!b.judged&&this.groups.get(b.n)===group)this.result(b,index,dt);
   }
 }
 strike(a,index,dt){
   this.timing.record(a.n.kind,dt,grades[index]);
   if(a.n.kind.endsWith('hold')){a.head=grades[index];a.headIndex=index;a.headDelta=dt;}
   else this.result(a,index,dt);
 }
 pressButton(button,time){
   const t=time-this.lateSec;
   for(const a of this.active){
     const n=a.n;
     if(a.judged||a.head||n.button!==button||!['tap','hold','slide-head'].includes(n.kind))continue;
     const dt=t-n.time,index=tapGrade(dt*60,n.src?.isEx);
     if(index===7)continue;
     this.strike(a,index,dt);return;
   }
 }
 pressArea(area,time){
   const t=time-this.lateSec;
   this.trace(area,t);
   for(const a of this.active){
     const n=a.n;
     if(a.judged||a.head||!n.area||!['touch','touch-hold'].includes(n.kind)||padOf(n.area)!==padOf(area))continue;
     const dt=t-n.time,index=touchGrade(dt*60);
     if(index===7)continue;
     this.strike(a,index,dt);return;
   }
 }
 setup(a){
   if(a.path)return;
   a.path=route(a.n,slideSegs=>super.trackSequence({slideSegs},this.layout));
   a.steps=a.path.lanes.map(()=>({step:0,held:false,largeV:a.n.slideSegs?.length===1&&a.n.slideSegs[0].type==='V'}));
 }
 nearSlide(a,zones){
   this.setup(a);
   return a.path.lanes.some((lane,i)=>lane.slice(a.steps[i].step,a.steps[i].step+2).some(group=>group.some(z=>zones.has(z))));
 }
 keyboardEnd(a){
   this.setup(a);
   // Keep the page's existing directional keyboard assist; it does not affect timing.
   for(let i=0;i<a.steps.length;i++)a.steps[i].step=Math.max(0,a.path.lanes[i].length-1);
 }
 trace(area,t){
   const pad=area?padOf(area):null;
   const down=z=>z===pad||this.options.input.isAreaHeld?.(z);
   for(const a of this.active){
     const n=a.n;
     if(a.judged||n.kind!=='slide'||t<n.time-6/60-EPS)continue;
     const end=n.time+(n.slideDelay||0)+(n.slideDur||0);
     if(t>end+slideTimeout+EPS)continue;
     this.setup(a);
     const {lanes,tail}=a.path;
     if(!lanes[0].length)continue;
     let done=true;a.trackIdx=0;
     for(let i=0;i<lanes.length;i++){
       const s=a.steps[i],lane=lanes[i];
       progress(lane,s,down);a.trackIdx=Math.max(a.trackIdx,s.step);
       if(s.step<lane.length)done=false;
     }
     if(done){
       const dt=t-end+tail,grade=slideGrade(dt*60,tail*60);
       this.strike(a,grade,dt);
     }
   }
 }
 updateHolds(t,dt){
   this.trace(null,t);
   const input=this.options.input;
   for(const a of this.active){
     const n=a.n,touch=n.kind==='touch-hold';
     if(a.judged||(!touch&&n.kind!=='hold'))continue;
     const end=n.time+(n.duration||0),start=n.time+(touch?15:6)/60,stop=end-12/60;
     const on=touch?input.isAreaHeld(padOf(n.area)):input.isHeld(n.button);
     const span=Math.max(0,Math.min(stop,t)-Math.max(start,t-dt));
     if(on)a.gap=0;
     else if(span){
       const old=a.gap||0;
       a.gap=old+span;
       if(a.gap>=3/60-EPS)a.off=(a.off||0)+(old<3/60-EPS?a.gap:span);
     }
     this.hooks.onHeldChange?.(n,!!(on&&a.head&&a.head!=='miss'&&t>=n.time&&t<end));
     if(t>=end-EPS)this.result(a,holdGrade(a.headIndex??7,a.off||0,stop-start),a.headDelta||0);
   }
 }
 checkMiss(t){
   for(const a of this.active){
     if(a.judged)continue;
     const n=a.n;
     if(n.kind==='slide'){
       if(t>n.time+(n.slideDelay||0)+(n.slideDur||0)+slideTimeout+EPS){
         this.setup(a);
         const last=a.path.lanes.every((lane,i)=>lane.length>1&&a.steps[i].step>=lane.length-1);
         this.result(a,last?6:7,slideTimeout+a.path.tail);
       }
     }else if(t>n.time+(n.kind.startsWith('touch')?18:9)/60+EPS){
       if(n.kind.endsWith('hold'))a.head??='miss';
       else this.result(a,7);
     }
   }
   this.active=this.active.filter(a=>!a.judged);
 }
}
