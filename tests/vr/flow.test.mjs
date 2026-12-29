// 打一局的流程：真的按键映射（room）加真的打歌（play），用真实时间和音频时钟。误触、暂停、继续、重来、退出都从这里过一遍
import {openBlank,pageTest,report} from '../helpers/browser.mjs';

pageTest('打一局的流程',()=>openBlank({sounds:true}),async(page,t)=>report(t,await page.evaluate(async()=>{
  const {T,TIP,controller,round,enter,headset,nap}=await import('/tests/fake-xr.mjs');
  const rows=[],ok=(name,pass,detail='')=>rows.push([name,!!pass,String(detail)]),V=(...a)=>new T.Vector3(...a);
  const {g}=round('(120){4}'+Array.from({length:40},(_,i)=>i%8+1).join(',')+',E',{size:256,seconds:24});
  const starts=()=>__other.filter(s=>s.buffer.duration>15).map(s=>+s.offset.toFixed(2)); // 每次放音乐是从第几秒开始的
  const on={},session={visibilityState:'visible',addEventListener:(k,f)=>{on[k]=f;}},see=v=>{session.visibilityState=v;on.visibilitychange();},calls=[];
  const vr=enter(g,{watch:()=>calls.push('watch'),cycle:k=>calls.push(k),session,menu:{get:()=>({tracks:['测试曲 A','测试曲 B'],track:0,diffs:['X'],diff:0,playing:false,busy:false}),pick(){}}}),{rig}=vr,ui=vr.panel();
  const R=controller('right'),L=controller('left'),far=()=>V(.2,.6,.2),pos={'right-ray':far(),'left-ray':V(-.2,.6,.2),'right-grip':far(),'left-grip':V(-.2,.6,.2)},dir={},frame=headset([R,L],k=>({position:pos[k],orientation:dir[k]}));
  let ms=0;const f=(n=1)=>{for(let i=0;i<n;i++){vr.frame(ms+=16,frame);if(g.mode!=='idle')g.paint();}},hold=(c,i,n,after=2)=>{c.gamepad.buttons[i].pressed=true;f(n);c.gamepad.buttons[i].pressed=false;f(after);};
  const tip=p=>p.add(V(0,0,TIP)),spot=(id,d)=>tip(rig.worldToLocal(ui.localToWorld(ui.userData.spot(id,d)))),has=id=>!!ui.userData.spot(id),put=p=>{pos['right-ray']=p;},poke=id=>{for(const d of [.08,0,.08]){put(spot(id,d));f();}put(far());f(2);};
  const where=()=>vr.at(0,0).toArray().map(v=>v.toFixed(3)).join(),wait=async(want,most=10000)=>{const end=performance.now()+most;while(g.mode!==want&&performance.now()<end){await nap(20);f();}};
  try{
    await nap(900);f(3);
    dir['right-ray']=new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI/2);hold(R,0,2);dir['right-ray']=undefined;ok('空扣扳机不会开始预览',!calls.length,calls.join());
    let at=where();R.gamepad.buttons[1].pressed=true;f();pos['right-grip']=far().add(V(.1,.1,0));f(3);R.gamepad.buttons[1].pressed=false;f();pos['right-grip']=far();ok('选歌页里握着侧键不会拖走机台',where()===at);
    R.gamepad.buttons[1].pressed=true;put(tip(vr.at(0,0)));f(70);ok('握着侧键、按住屏幕中间也能开始',g.mode!=='idle',g.mode);put(far());R.gamepad.buttons[1].pressed=false;await wait('playing');ok('从头播放',starts().at(-1)===0&&g.now()<.5,'t='+g.now().toFixed(2));

    at=where();calls.length=0;for(const c of [R,L])for(const i of [1,3,4,5])hold(c,i,2);for(const c of [R,L]){c.gamepad.axes[2]=c.gamepad.axes[3]=1;f(20);c.gamepad.axes[2]=c.gamepad.axes[3]=0;}f();ok('打歌时侧键、A/B/X/Y、摇杆都不起作用',g.mode==='playing'&&where()===at&&!calls.length,g.mode+' '+calls.join());
    const touched=[],real=g.put;g.put=(k,q)=>{touched.push(k);return real(k,q);};put(tip(vr.at(.33,.79,.12)));R.gamepad.buttons[0].pressed=true;f(3);R.gamepad.buttons[0].pressed=false;put(far());f(2);g.put=real;ok('手柄贴着屏幕时扣扳机，射线不会在远处多点一下',touched.length>0&&!touched.some(k=>/ray$/.test(k)),[...new Set(touched)].join());

    await nap(1200);f();see('visible-blurred');f();const stop=g.now();await nap(700);f(3);ok('打开头显菜单就暂停，时间不走',g.mode==='paused'&&Math.abs(g.now()-stop)<.01,g.mode);
    see('visible');f(3);await nap(700);f();ok('回来后仍停着，面板给出继续、重来、退出',g.mode==='paused'&&['s:resume','s:again','s:quit'].every(has));
    poke('s:resume');ok('继续前有倒数',g.mode==='paused'&&g.counting);await wait('playing');ok('接着原来的位置继续',g.mode==='playing'&&Math.abs(starts().at(-1)-stop)<.2,'停在 '+stop.toFixed(2)+'，续在 '+starts().at(-1));
    see('hidden');see('visible');f(2);poke('s:again');await wait('playing');ok('从头再来是真的从头',starts().at(-1)===0&&g.now()<.5,'t='+g.now().toFixed(2));

    hold(R,5,50,3);f(30);ok('按住 B 0.8 秒松开，不会暂停',g.mode==='playing');hold(R,4,200,3);ok('打歌时按住 A 没有反应',g.mode==='playing');await nap(500);f();
    const before=starts().length;hold(R,5,66,3);ok('按住 B 1 秒进暂停选单',g.mode==='paused'&&has('s:quit'),g.mode);await nap(700);hold(R,4,2,3);ok('暂停时按 A 开始倒数',g.counting);await wait('playing');f(2);ok('倒数完只续播一次，接着原位置',g.mode==='playing'&&starts().length===before+1&&starts().at(-1)>0,g.mode+' '+starts().slice(before).join());
    put(spot('x:pause',0));f(30);put(far());f(12);put(spot('x:pause',0));f(26);ok('按右边的暂停按钮，追踪断 0.2 秒也不清零',g.mode==='paused',g.mode);put(far());f(3);
    poke('s:quit');ok('暂停选单能退回选歌',g.mode==='idle'&&has('s:go'),g.mode);

    await nap(900);poke('feel');poke('s:sync');ok('手感页能进音画对齐',g.mode==='sync',g.mode);const taps=__sounds.length;await nap(1500);f();ok('音画对齐时，音符碰圈会响',__sounds.slice(taps).some(s=>s.name==='answer'&&s.starts.length));
    poke('f:sound+');poke('f:sound+');ok('对齐时能边听边调，不中断',g.mode==='sync'&&Math.abs(g.feel.o.sound-.2)<.001,'声音延迟 '+g.feel.o.sound);g.feel.set({tuned:1,judge:2});poke('s:sync');ok('退出后判定反向补上，并提示重新校正',g.mode==='idle'&&Math.abs(g.feel.o.judge-1.8)<.001&&!g.feel.o.tuned,'判定延迟 '+g.feel.o.judge);
    g.start();see('hidden');for(let i=0;i<200&&g.mode==='loading';i++)await nap(20);ok('加载时摘下头显，加载完先停着',g.mode==='paused',g.mode);
  }catch(e){ok('流程没有中断',false,e.stack);}
  return rows;
})));
