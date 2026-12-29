// 划星星：手沿着轨迹走，看判定丢不丢。一组是理想手法，一组照真人的握法：斜着拿、伸进屏幕、忽深忽浅、掉帧、另一只手按着别处。
// 真人那组里，手柄轴线穿过盘面的位置始终在轨迹上（人是照着这个对准的）。
import assert from 'node:assert/strict';
import {openBlank,pageTest} from '../helpers/browser.mjs';

const SHAPES=['1-5','2-4','3^6','1>4','8<5','1v4','2p6','7q3','1pp5','2qq6','3s7','5z1','1V35'];
// Wi-Fi（4w8）要三条路都划到，得用两只手，这里一只手划不了，规则见 tests/unit/rules.test.mjs。
// 25 帧快划时，这几种绕圈的允许漏：两次读数之间手会跨过不能跳的区。甩划漏得更多，只作参考
const FLICK=['1pp5','2qq6','3s7','5z1','1V35'];
// hand 用手指；len 星星时长；side 偏离轨迹多少（判定圈半径为 1）；cut 划到几成就停；hop 中途抬一下；late 晚多少秒出发
// deep 伸进屏幕多少米，wave 忽深忽浅的幅度，tilt 握把往下斜多少弧度；skip 每几格才更新一次；other 左手按着中间；stay 先深拍按键，再收回表面直接划
const EASY=[
  ['手柄，正常速度 0.5 秒',{}],['手指，正常速度 0.5 秒',{hand:true}],['手柄，快划 0.25 秒',{len:'8:1'}],['手指，快划 0.25 秒',{hand:true,len:'8:1'}],
  ['手指，划偏 3 cm',{hand:true,side:.03/.263}],['手指，划偏 5 cm（只作参考）',{hand:true,side:.05/.263},'参考'],['手指，中途抬手再接上',{hand:true,hop:true}],['手指，晚 0.15 秒出发',{hand:true,late:.15}],['只划到六成就停，最多 GOOD',{hand:true,cut:.6},'没划完'],
];
const REAL=[
  ['手柄贴着屏幕，斜 40°',{tilt:.7}],['手柄伸进 4 cm，斜 40°',{deep:.04,tilt:.7}],['手柄伸进 8 cm，斜 40°',{deep:.08,tilt:.7}],['手柄伸进 12 cm，斜 40°',{deep:.12,tilt:.7}],['手柄忽深忽浅 ±6 cm',{wave:.06,tilt:.4}],
  ['手柄伸进 8 cm，快划 0.25 秒',{deep:.08,tilt:.7,len:'8:1'}],['手柄，25 帧快划',{skip:3,len:'8:1'},'允许绕圈的漏'],['手柄，25 帧甩划 0.125 秒',{skip:3,len:'16:1'},'参考'],['手柄，左手按着中间',{other:true}],['手柄，深拍按键后收回表面再直接划',{stay:true}],
  ['手指伸进 4 cm，斜 40°',{hand:true,deep:.04,tilt:.7}],['手指伸进 8 cm，斜 40°',{hand:true,deep:.08,tilt:.7}],['手指忽深忽浅 ±6 cm',{hand:true,wave:.06,tilt:.4}],['手指，25 帧快划',{hand:true,skip:3,len:'8:1'},'允许绕圈的漏'],['手指，25 帧甩划 0.125 秒',{hand:true,skip:3,len:'16:1'},'参考'],
  ['只划到六成就停，最多 GOOD',{cut:.6},'没划完'],['只划到六成、伸进 8 cm，最多 GOOD',{cut:.6,deep:.08,tilt:.7},'没划完'],
];

async function play([cases,shapes]){
  const {T,TIP,controller,round,enter,fingers,gradeOf,handClock,headset,playThrough}=await import('/tests/fake-xr.mjs'),{pointAlongPath}=await import('/vendor/maiengine.mjs');
  const clock=handClock(),out=[],L={cx:0,cy:0,radius:1},away=new T.Vector3(.2,.6,.2),Z=new T.Vector3(0,0,1),X=new T.Vector3(1,0,0);
  async function run({hand=false,len='4:1',side=0,cut=0,hop=false,late=0,deep=0,wave=0,tilt=0,skip=1,other=false,stay=false}){
    const {g,notes}=round('(120){4}'+shapes.map(s=>s+'['+len+'],,,').join('')+',E'),slides=notes.filter(n=>n.kind==='slide'),vr=enter(g);
    let tip=away.clone(),back=away.clone(),quat=new T.Quaternion();
    const s=hand?fingers('right','index-finger-tip','index-finger-phalanx-proximal'):controller('right'),left=controller('left');delete left.gripSpace;
    const where=k=>({'index-finger-tip':tip,'index-finger-phalanx-proximal':back,'right-ray':{position:tip.clone().add(new T.Vector3(0,0,TIP).applyQuaternion(quat)),orientation:quat},'right-grip':{position:back,orientation:quat},'left-ray':vr.at(-.05,.05,.004).add(new T.Vector3(0,0,TIP))})[k];
    const frame=headset(other?[s,left]:[s],where);vr.frame(clock.now,frame);
    await playThrough(g,clock,(t,tick)=>{
      const n=slides.find(n=>t>=n.time-.04&&t<=n.end+late+.12);tip=back=away;quat=new T.Quaternion();
      if(n){
        const go=n.time+n.slideDelay+late,u=Math.max(0,Math.min(1,(t-go)/(n.slideDur*.98))); // 先点星星头，抬手，出发时再放下
        if(!(!stay&&t>n.time+.12&&t<go-.05||cut&&u>cut||hop&&u>.45&&u<.55)){
          const p=pointAlongPath(u,n.slideSegs,L),q=pointAlongPath(Math.min(1,u+.01),n.slideSegs,L),dx=q.x-p.x,dy=p.y-q.y,m=Math.hypot(dx,dy)||1,far=stay&&t<go-.08?1.3:1;
          const x=(p.x-dy/m*side)*far,y=(-p.y+dx/m*side)*far,d=stay?(t<n.time+.15?-.08:0):-deep+wave*Math.sin(t*9)+(deep||wave?0:.0028);
          // 从指尖指向手的方向：握着手柄时手在下面
          const o=vr.at(x,y),out=vr.at(x,y,1).sub(o).normalize(),arm=out.clone().applyAxisAngle(X,tilt),k=d/arm.dot(out);
          tip=o.clone().addScaledVector(arm,k);back=o.clone().addScaledVector(arm,k+(hand?.09:.13));quat=new T.Quaternion().setFromUnitVectors(Z,arm);
        }
      }
      if(!(tick%skip))vr.frame(clock.now,frame);
    });
    return {missed:slides.map((n,i)=>gradeOf(g,n)===7?shapes[i]:'').filter(Boolean),heads:notes.filter(n=>n.kind==='slide-head'&&gradeOf(g,n)!==7).length,grades:slides.map(n=>gradeOf(g,n))};
  }
  for(const [,o] of cases)out.push(await run(o));return out;
}
for(const [name,cases] of [['划星星，理想手法',EASY],['划星星，真人握法',REAL]])pageTest(name,()=>openBlank(),async(page,t)=>{
  const got=await page.evaluate(play,[cases,SHAPES]);
  for(const [i,[title,,kind]] of cases.entries())await t.test(title,s=>{
    const {missed,heads,grades}=got[i];s.diagnostic('划完 '+(SHAPES.length-missed.length)+'/'+SHAPES.length+(missed.length&&kind!=='没划完'?'，漏 '+missed.join(' '):'')+'，其中 CRITICAL '+grades.filter(g=>!g).length+'，星星头 '+heads);
    if(kind==='没划完')assert.ok(grades.every(g=>g>=6),'只差最后一区算 GOOD，其余算漏');else if(kind!=='参考')assert.deepEqual(missed.filter(x=>kind!=='允许绕圈的漏'||!FLICK.includes(x)),[]);
  });
});
