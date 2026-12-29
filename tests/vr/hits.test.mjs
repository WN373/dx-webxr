// 按真人的手法拍按键：没有实体表面挡着，手会伸进屏幕、收得不够远、拍偏、差一点没碰到。看漏多少、有没有不该算的算了
import assert from 'node:assert/strict';
import {openBlank,pageTest} from '../helpers/browser.mjs';

const RUN={keys:Array.from({length:24},(_,i)=>[1,2,3,2][i%4])},HOLDS={gap:2,src:'(120){2}1h[4:1],3h[4:1],5h[4:1],7h[4:1],E'};
// low / high：挥到底和收手时离屏幕多远（米，负数是伸进去）；off：偏多少个键位；r：拍在离圆心多远（按键在 1.12 到 1.52）
// button：0 每个音符按一下 btn（默认扳机），1 一直按着 A，2 一直握着侧键；feel：手感设置，snap 吸附、wide 放宽各用哪个键
const HIT=23,ALL=24;
const CASES=[
  ['连打，收得开 2→10 cm',{low:.02,high:.10},HIT],
  ['连打，伸进 5 cm，只收到屏幕外 4 cm',{low:-.05,high:.04},HIT],
  ['连打，伸进 8 cm，收到屏幕表面',{low:-.08,high:0},HIT],
  ['快连打 16 分，伸进 4 收到外 3 cm',{low:-.04,high:.03,gap:16},HIT],
  ['换键，伸进 6 cm，收到外 3 cm',{...RUN,low:-.06,high:.03},HIT],
  ['拍在两键正中间，不该算',{off:.5},0],
  ['偏 0.4 个键位，在隔块上，不该算',{off:.4},0],
  ['偏 0.25 个键位，还在按键上',{off:.25},HIT],
  ['按键内沿 r=1.14',{r:1.14},HIT],
  ['按键外沿 r=1.48',{r:1.48},HIT],
  ['屏幕边上 r=1.0，按 A 区算',{r:1.0},HIT],
  ['屏幕上两区中间 r=0.95，两个一起',{r:.95,off:.5},HIT,{both:true}],
  ['差 5 cm 没碰到，不该算',{low:.09,high:.18},0],
  ['差 5 cm，按着 A（放宽）',{low:.09,high:.18,button:1},HIT],
  ['差 5 cm，握着侧键，不该有用',{low:.09,high:.18,button:2},0],
  ['按着 A 正常拍',{low:0,high:.14,button:1},HIT],
  ['手停在 10 cm 外，只扣扳机（吸附）',{low:.12,high:.13,button:0},HIT],
  ['吸附关掉后只扣扳机，不该算',{low:.12,high:.13,button:0,feel:{snap:0}},0],
  ['按着 A 换键，手一直在 10 cm 内',{...RUN,low:.03,high:.10,button:1},HIT],
  ['扣扳机，偏 0.6 个键位',{low:.12,high:.13,button:0,off:.6},HIT],
  ['吸附改成 A，只按 A',{low:.12,high:.13,button:0,btn:4,feel:{snap:3,wide:2}},HIT],
  ['吸附改成侧键，只按侧键',{low:.12,high:.13,button:0,btn:1,feel:{snap:2}},HIT],
  ['放宽改成侧键，差 5 cm',{low:.09,high:.18,button:2,feel:{wide:2}},HIT],
  ['一边拍一边扣扳机，不会多打',{low:-.03,high:.12,button:0},HIT],
  ['扳机按住长条',{...HOLDS,low:.12,high:.12,button:0,held:true},4,{of:4}],
  ['手按长条，抖 2 cm',{...HOLDS,low:-.05,high:.12,held:true},4,{of:4}],
  ['扳机打中间 Touch',{low:.12,high:.12,button:0,src:'(120){8}C,C,C,C,C,C,E'},6,{of:6}],
  ['每四下丢一次追踪，只漏丢掉的那 6 下',{...RUN,low:0,high:.12,lost:true},18,{exact:true}],
];
pageTest('按真人手法拍按键',()=>openBlank(),async(page,t)=>{
  const got=await page.evaluate(async cases=>{
    const {T,TIP,controller,round,enter,gradeOf,handClock,headset,playThrough}=await import('/tests/fake-xr.mjs');
    const clock=handClock(),out=[];
    async function run({keys=Array(24).fill(1),low=0,high=.1,off=0,button=-1,r=1.22,gap=8,src,lost=false,held=false,feel={},btn=0}){
      const {g,notes}=round(src??'(120){'+gap+'}'+keys.join(',')+',E',{}),step=60/120*4/gap;Object.assign(g.feel.o,feel);
      let at=new T.Vector3(.2,.6,.2),gone=false,presses=0,both=0;const put=g.put;g.put=(k,q)=>{const e=put(k,q);presses+=e.buttons.length;if(e.buttons.length>1)both++;return e;};
      const s=controller('right');delete s.gripSpace;const vr=enter(g),frame=headset([s],()=>gone?null:at.clone().add(new T.Vector3(0,0,TIP))),press=(i,v)=>{s.gamepad.buttons[i].pressed=v;};
      vr.frame(clock.now,frame);
      await playThrough(g,clock,t=>{
        // 离得最近的那个音符，手正挥向它或正从它那里收回；u 从 -1 到 1，0 是打到的那一刻
        let i=notes.findIndex(n=>n.time>=t-step/2);if(i<0)i=notes.length-1;const n=notes[i],u=Math.max(-1,Math.min(1,(t-n.time)/Math.min(step/2,.25))),phase=t<notes[0].time-step/2||t>notes.at(-1).time+step/2?1:1-Math.cos(u*Math.PI/2)**2;
        const a=n.area?0:(n.button-.5+off)*Math.PI/4,q=n.area?0:r,d=held&&t>n.time&&t<n.end-.02?low+.02*Math.sin(t*20):low+(high-low)*phase;
        at=vr.at(Math.sin(a)*q,Math.cos(a)*q,d,true);gone=lost&&i%4===3&&Math.abs(t-n.time)<.16;
        press(4,button===1);press(1,button===2);press(btn,button===0&&t>=n.time&&t<n.time+(held?n.end-n.time-.02:.06));vr.frame(clock.now,frame);
      });
      return {hit:notes.filter(n=>gradeOf(g,n)!==7).length,of:notes.length,presses,both,why:g.blamed};
    }
    for(const [,o] of cases)out.push(await run(o));return out;
  },CASES);
  for(const [i,[name,,want,{of=ALL,both=false,exact=false}={}]] of CASES.entries())await t.test(name,s=>{
    const r=got[i];s.diagnostic('打中 '+r.hit+'/'+r.of+'，按下 '+r.presses+' 次'+(r.both?'（两个一起 '+r.both+' 次）':'')+(Object.keys(r.why).length?'，漏掉的：'+JSON.stringify(r.why):''));
    assert.equal(r.of,of);if(want===0){assert.equal(r.hit,0);assert.equal(r.presses,0);}else if(exact)assert.equal(r.hit,want);else assert.ok(r.hit>=want,'只打中 '+r.hit);
    assert.equal(r.both>0,both,'两个键一起 '+r.both+' 次');assert.ok(r.presses<=of*(both?2:1)+1,'多打了：按下 '+r.presses+' 次');
  });
});
