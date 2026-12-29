// VR 里的站位、面板、徒手与手柄、选歌、退出。用假头显加一局假的：只看 room.mjs 把手的动作翻译成了什么
import {openBlank,pageTest,report} from '../helpers/browser.mjs';

pageTest('站位与面板',()=>openBlank(),async(page,t)=>report(t,await page.evaluate(async()=>{
  const {T,CAB,KEY,TIP,controller,enter,fingers,headset,onPanel}=await import('/tests/fake-xr.mjs'),{feel}=await import('/feel.mjs'),{touchPanel}=await import('/panel.mjs');
  const rows=[],ok=(name,pass,detail='')=>rows.push([name,!!pass,String(detail)]),near=(a,b,e=.004)=>Math.abs(a-b)<e,s=v=>v.map(x=>x.toFixed(3)).join(', '),V=(...a)=>new T.Vector3(...a),Y=V(0,1,0);
  const stored=k=>JSON.parse(localStorage.getItem(KEY(k)));
  let drift=0,mixed=false,side=null,picks=[],buzz=[];
  const menu={track:0,diff:1,get:()=>({tracks:['测试曲 A','测试曲 B','测试曲 C','测试曲 D','测试曲 E','测试曲 F','测试曲 G'],track:menu.track,diffs:['BASIC','ADVANCED','EXPERT','MASTER','Re:MASTER'],diff:menu.diff,playing:false,busy:false}),pick(k,i){menu[k]=i;picks.push(k+(i??''));}};
  // 一个人站（坐）在那里：eyeY 眼睛多高，yaw 朝向
  function person(eyeY,yaw=0,keep=false){
    if(!keep)localStorage.clear();
    const f=feel(),log=[],game={mode:'idle',armed:()=>true,start(k){this.mode='playing';log.push('start'+(k?'-'+k:''));},exit(){this.mode='idle';log.push('exit');},put:()=>({areas:[],buttons:[]}),lift(){},setVR(){},feel:f,speed:()=>f.o.speed??6,drift:()=>drift,correct(){log.push('fix');},sample(){log.push('sample');},cue(k){log.push('cue-'+k);},refresh(p){game.p=p;},p:0,tuning:false};
    const vr=enter(game,{watch:()=>log.push('toggle'),cycle:k=>log.push(k),menu,env:{rows:()=>[],choose(){},get level(){return mixed?1:0;}},seats:side?{get:()=>side.now,set(i){side.now=i;log.push("seat"+i);}}:undefined});
    const hands=h=>controller(h,{gamepad:{hapticActuators:[{pulse:(v,ms)=>{buzz.push([+v.toFixed(2),ms]);return Promise.resolve();}}]}}),R=hands('right'),L=hands('left');
    const e={vr,rig:vr.rig,world:vr.world,ui:vr.panel(),game,log,R,L,head:V(0,eyeY,0),q:new T.Quaternion().setFromAxisAngle(Y,yaw),dir:{},joints:null,pos:{}};
    for(const h of ['right','left'])for(const k of ['-ray','-grip'])e.pos[h+k]=V(h==='right'?.2:-.2,eyeY-.6,.2);
    e.frame=headset([R,L],k=>e.joints?.[k]??(e.pos[k]&&{position:e.pos[k],orientation:e.dir[k]}));
    let ms=0;e.f=(n=1)=>{e.frame.head=e.head;e.frame.turn=e.q;for(let i=0;i<n;i++)vr.frame(ms+=16,e.frame);};e.f();
    e.rel=()=>{const c=vr.at(0,0).sub(e.head).applyQuaternion(e.q.clone().invert());return [c.x,c.y,c.z];}; // 圆屏中心相对眼睛（真实米，按朝向）
    e.spot=id=>e.ui.userData.spot(id);e.btn=(id,d=0)=>e.rig.worldToLocal(e.ui.localToWorld(e.ui.userData.spot(id,d)));
    e.rest=()=>{e.pos['right-ray']=V(.2,e.head.y-.6,.2);};
    e.poke=id=>{for(const d of [.08,0,.08]){e.pos['right-ray']=e.btn(id,d).add(V(0,0,TIP));e.f();}e.rest();e.f();};
    e.aim=id=>{const o=V(.1,1,.1);e.pos['right-ray']=o;e.dir['right-ray']=new T.Quaternion().setFromUnitVectors(V(0,0,-1),e.btn(id).sub(o).normalize());};
    e.press=(c,i,n=1)=>{c.gamepad.buttons[i]={pressed:true};e.f(n);c.gamepad.buttons[i]={pressed:false};e.f(n);};
    e.stick=(c,axis,v,n)=>{c.gamepad.axes[axis]=v;e.f(n);c.gamepad.axes[axis]=0;};
    return e;
  }
  const HOME={坐:[1.15,.24,.42],站:[1.6,.18,.44]};

  for(const [who,[eye,drop,dist]] of Object.entries(HOME)){
    const e=person(eye,.7);let r=e.rel(),a,c;ok(who+'：就位，朝着 40° 也正对',near(r[0],0)&&near(r[1],-drop)&&near(r[2],-dist),s(r));ok(who+'：面板看得见',e.ui.visible);
    const shoulder=x=>V(x*.17,eye-.22,.03).applyQuaternion(e.q);let far=0;for(let i=0;i<8;i++){const g=(i+.5)*Math.PI/4;far=Math.max(far,e.vr.at(Math.sin(g)*1.3,Math.cos(g)*1.3).distanceTo(shoulder(Math.sin(g)>0?1:-1)));}
    ok(who+'：八个按键都够得着（肩到最远的不超过 0.7 米）',far<.7,far.toFixed(2)+' m');
    e.poke('place');a=e.rel();e.poke('drop-');c=e.rel();ok(who+'：戳“低”，机台降 2 cm',near(c[1]-a[1],-.02)&&near(c[0],a[0])&&near(c[2],a[2]),s(c));
    a=c;e.poke('dist+');c=e.rel();ok(who+'：戳“远”，远 2 cm',near(c[2]-a[2],-.02),s(c));
    a=c;e.poke('side+');c=e.rel();ok(who+'：戳“右”，右 2 cm',near(c[0]-a[0],.02)&&near(c[2],a[2]),s(c));
    a=c;const k0=e.rig.scale.x;e.poke('size+');c=e.rel();ok(who+'：戳“大”，放大 4% 且位置不变',near(k0/e.rig.scale.x,1.04)&&near(c[0],a[0])&&near(c[2],a[2]),s(c));
    a=e.rel();e.R.gamepad.buttons[1].pressed=true;e.f();c=e.rel();ok(who+'：按下侧键不跳',c.every((v,i)=>near(v,a[i],.001)));
    e.pos['right-grip']=e.pos['right-grip'].clone().add(V(.05,-.10,-.06).applyQuaternion(e.q));e.f();e.R.gamepad.buttons[1].pressed=false;e.f();c=e.rel();ok(who+'：侧键拖动一比一',near(c[0]-a[0],.05)&&near(c[1]-a[1],-.10)&&near(c[2]-a[2],-.06),s(c));
    ok(who+'：拖动没触发开始',!e.log.length,e.log.join());
    const again=person(eye,0,true);again.poke('place');r=again.rel();ok(who+'：重新进 VR 还在原位',r.every((v,i)=>near(v,c[i])),s(r));
    again.poke('reset');r=again.rel();ok(who+'：恢复默认',near(r[1],-drop)&&near(r[2],-dist)&&near(r[0],0),s(r));
  }
  {
    const e=person(1.6);e.poke('place');e.poke('drop-');const stand=e.rel();e.head.set(.1,1.2,.1);e.f(40);ok('坐下 0.6 秒内机台不动',near(e.rel()[1],stand[1]+.4,.01),s(e.rel()));
    e.f(60);let r=e.rel(),a,c;ok('坐稳后自动换成坐姿',near(r[1],-.24)&&near(r[2],-.42),s(r));
    e.head.set(0,1.6,0);e.f(100);r=e.rel();ok('站起来恢复站姿的位置',near(r[1],-.20)&&near(r[2],-.44),s(r));
    e.game.mode='playing';e.head.y=1.2;e.f(200);ok('打歌时蹲下也不自动挪',near(e.rel()[1],.20,.01),s(e.rel()));ok('打歌时面板只剩暂停',e.ui.visible&&!e.spot('drop-')&&!!e.spot('x:pause'));
    e.head.y=1.6;a=e.rel();e.L.gamepad.axes[2]=1;e.R.gamepad.axes[3]=-1;e.f(30);e.L.gamepad.axes[2]=e.R.gamepad.axes[3]=0;ok('打歌时摇杆不动机台',e.rel().every((v,i)=>near(v,a[i])),s(e.rel()));
    e.game.mode='result';e.f(120);a=e.rel();e.stick(e.L,2,1,30);c=e.rel();ok('结算时左摇杆右推，机台右移',c[0]-a[0]>.08&&near(c[2],a[2]),s(c));
    a=c;e.stick(e.R,3,-1,30);c=e.rel();ok('右摇杆上推，升高',c[1]-a[1]>.08,s(c));a=c;e.stick(e.L,3,-1,30);c=e.rel();ok('左摇杆前推，靠近',c[2]-a[2]>.08,s(c));
    e.game.mode='playing';e.log.length=0;for(const i of [1,3,4,5]){e.R.gamepad.buttons[i].pressed=true;e.f(2);e.R.gamepad.buttons[i].pressed=false;e.f();}ok('打歌时侧键、摇杆、A、B 单按都没反应',!e.log.length,e.log.join());
    e.game.mode='idle';e.q.setFromAxisAngle(Y,-1);e.vr.recenter();e.f();r=e.rel();ok('转开头再长按重置视角，机台回到面前',r[2]<-.2&&Math.abs(Math.atan2(r[0],-r[2]))<.4,s(r));
  }
  { // 徒手
    const e=person(1.2),H=fingers('right','index-finger-tip','thumb-tip');H.targetRaySpace='right-ray';H.gamepad={buttons:[{pressed:false}],axes:[]};e.frame.session.inputSources=[H];
    const pinch=(p,gap)=>{e.joints={'index-finger-tip':p.clone().add(V(0,gap/2,0)),'thumb-tip':p.clone().sub(V(0,gap/2,0))};},h=e.btn('title',.02),mv=V(-.04,-.08,.05);
    pinch(h,.06);e.f();const a=e.rel();pinch(h,.01);H.gamepad.buttons[0].pressed=true;e.f();for(let i=1;i<=5;i++){pinch(h.clone().addScaledVector(mv,i/5),.012);e.f();}pinch(h.clone().add(mv),.07);H.gamepad.buttons[0].pressed=false;e.f();const c=e.rel();
    ok('徒手：捏住面板标题栏拖动机台',near(c[0]-a[0],-.04)&&near(c[1]-a[1],-.08)&&near(c[2]-a[2],.05),s(c));ok('徒手：捏合没误触开始或收起',!e.log.length&&stored('vr').open,e.log.join());
    pinch(V(-.3,1,-.2),.05);e.f();pinch(V(-.3,1,-.2),.01);e.f();pinch(V(-.2,1.1,-.2),.01);e.f();ok('徒手：在别处捏合不会拖',near(e.rel()[1],c[1]));
  }
  {
    const e=person(1.2);e.frame.session.inputSources=[fingers('right','index-finger-tip','middle-finger-tip')];e.game.mode='playing';e.f();
    const p=touchPanel();e.game.put=(k,q)=>Object.assign(p.set(k,q),{hits:[]});e.game.lift=k=>p.lift(k);
    const color=(x,y)=>{const at=d=>{const v=e.vr.at(x,y,d);e.joints={'index-finger-tip':v,'middle-finger-tip':v};};at(.2);e.f(30);at(.01);e.f();const c=e.world.children.filter(o=>o.name==='ripple'&&o.visible).map(o=>o.material.color.getHexString());at(.2);e.f(30);return [...new Set(c)].join();};
    const pad=color(0,.5),key=color(.5,1.2);ok('徒手：拍屏幕冒青圈，拍按键冒金圈',pad==='7ce8ff'&&key==='ffd05a',pad+' / '+key);
  }
  { // 射线
    const e=person(1.2);e.poke('place');e.aim('drop-');const a=e.rel();e.press(e.R,0);ok('手柄射线点“低”',near(e.rel()[1]-a[1],-.02)&&!e.log.length,e.log.join());
    e.aim('align');e.press(e.R,0);e.q.setFromAxisAngle(Y,.5);e.f(200);const r=e.rel();ok('“重新对正”：3 秒后按当时的朝向摆好',near(r[0],0)&&near(r[2],-.42),s(r));
    e.dir={};e.pos['right-ray']=e.vr.at(0,0).add(V(0,0,TIP));e.f(12);const early=e.log.join(),half=e.game.p;e.f(50);ok('点一下屏幕中间不开始，按住约 1 秒才开始',early===''&&half>.1&&half<.5&&e.log.join()==='start','按 0.2 秒时进度 '+half.toFixed(2)+'；'+e.log.join());
  }
  { // 打歌时的暂停按钮
    const e=person(1.2);e.frame.session.inputSources=[fingers('right','index-finger-tip')];const at=d=>{e.joints={'index-finger-tip':e.btn('x:pause',d)};};
    e.joints={};e.game.mode='playing';e.game.pause=()=>{e.game.mode='paused';e.log.push('pause');};e.f(3);at(.2);e.f();at(0);e.f(50);at(.2);e.f(30);const brief=e.log.join();at(0);e.f(130);
    ok('徒手：按 0.8 秒松手不停，按满才进暂停选单',brief===''&&e.log.join()==='pause'&&!!e.spot('s:quit'),e.log.join());
    e.log.length=0;e.game.mode='playing';for(let i=0;i<16;i++){const g=(i+.5)*Math.PI/4,r=i<8?1.3:.86;e.joints={'index-finger-tip':e.vr.at(Math.sin(g)*r,Math.cos(g)*r)};e.f(150);}ok('徒手：每个按键和 A 区都按住 2.4 秒也不会误停',!e.log.length,e.log.join());
    e.frame.session.inputSources=[e.R];e.joints=null;e.game.mode='playing';e.f(2);e.aim('x:pause');e.R.gamepad.buttons[0].pressed=true;e.f(130);ok('手柄射线指着、按住扳机也能暂停',e.log.join()==='pause',e.log.join());
  }
  { // 选歌页
    const e=person(1.2);picks=[];e.poke('s:track:2');e.poke('s:page:1');e.poke('s:track:5');e.poke('s:diff:4');ok('选歌、翻页、换难度',picks.join()==='track2,track5,diff4',picks.join());
    e.poke('s:import');ok('面板有导入入口',picks.at(-1)==='import',picks.at(-1));e.poke('s:tune');ok('面板能进校正',e.log.join()==='start-tune',e.log.join());e.game.mode='idle';e.f(2);e.poke('s:go');ok('面板点开始',e.log.at(-1)==='start');
    e.game.mode='result';e.game.tuning=true;drift=2.4;e.f(2);e.poke('f:fix');ok('校正完自动翻到手感页，可直接应用',e.log.at(-1)==='fix');drift=0;
  }
  {
    localStorage.clear();localStorage.setItem(KEY('vr'),JSON.stringify({dist:.5,drop:.3,size:1.1}));const r=person(1.2,0,true).rel();ok('旧版只有一份位置的设置，继续沿用',near(r[1],-.3)&&near(r[2],-.5),s(r));
  }
  { // 手感、声音、触碰三页
    const e=person(1.2);for(const id of ['feel','f:speed+','f:judge+','f:sound+','voice','f:guide+','f:guideShift-','f:perfect-','f:normal+','f:music-','touch','f:cueKey+','f:cuePad-','f:style:1','f:hapticKey-','f:hapticPad-','f:hapticPad-','f:trial:2','f:glow:0'])e.poke(id);
    const want={speed:6.25,judge:.1,sound:.1,guide:.1,guideShift:-.1,perfect:.9,normal:.9,music:.6,cueKey:1.1,cuePad:.9,cueStyle:1,hapticKey:.8,hapticPad:.6,trial:2,glow:0},o=stored('feel'),off=Object.keys(want).filter(k=>!near(o[k],want[k]));ok('三页上的每个按钮都改到了对应的设置',!off.length,off.map(k=>k+'='+o[k]).join());
    e.poke('feel');e.pos['right-ray']=e.btn('f:judge+',.08).add(V(0,0,TIP));e.f();e.pos['right-ray']=e.btn('f:judge+').add(V(0,0,TIP));e.f(75);e.rest();e.f(20);const j=stored('feel').judge;ok('按住 1.2 秒连续调，松开就停',j>.7&&j<1.3,'判定延迟 '+j);
    drift=1.4;e.poke('feel');e.f(2);e.poke('f:fix');ok('手感页的一键校正',e.log.at(-1)==='fix');drift=0;e.poke('f:reset');ok('恢复手感默认',stored('feel').speed===null);
    e.game.mode='playing';let got=null;const strike=(x,y,back)=>{buzz=[];got=null;e.game.put=(k,p)=>{got??=p;return back;};for(const d of [.10,.02,.4]){e.pos['right-ray']=e.vr.at(x,y,d).add(V(0,0,TIP));e.f();}return buzz.slice();};
    const pad=strike(0,.86,{fresh:true,areas:['A1'],buttons:[1],keys:[],hits:[]}),key=strike(0,1.3,{fresh:true,areas:[],buttons:[1],keys:[1],key:true,hits:[{grade:'critical'}]});
    ok('震动：屏幕又轻又短，按键又重又长，各按各的强度',pad.length===1&&key.length===1&&near(pad[0][0],.19)&&near(key[0][0],.8)&&key[0][1]>pad[0][1]*3,JSON.stringify([pad,key]));
    { // PICO 一类：没有 hapticActuators，只有 vibrationActuator，太轻太短感觉不到
      const old=e.R.gamepad.hapticActuators,meta=e.R.profiles;e.R.profiles=['pico-4u','generic-trigger-squeeze-thumbstick'];delete e.R.gamepad.hapticActuators;
      e.R.gamepad.vibrationActuator={playEffect:(k,o)=>{buzz.push([+o.strongMagnitude.toFixed(2),o.duration]);return Promise.resolve('complete');}};
      const pad=strike(0,.86,{fresh:true,areas:['A1'],buttons:[1],keys:[],hits:[]}),key=strike(0,1.3,{fresh:true,areas:[],buttons:[1],keys:[1],key:true,hits:[]});
      ok('PICO 手柄也震，拍屏幕不会轻到没感觉',pad.length===1&&key.length===1&&near(pad[0][0],.24)&&pad[0][1]===40&&near(key[0][0],.8)&&key[0][1]===45,JSON.stringify([pad,key]));
      e.game.mode='idle';e.rest();e.f(20);buzz=[];e.poke('touch');buzz=[];e.poke('f:buzz');await new Promise(r=>setTimeout(r,20));e.f(2);ok('“试一下震动”两只手柄一起长震，不被点按钮的轻震打断',buzz.length===2&&buzz.every(b=>b[0]===1&&b[1]===400),JSON.stringify(buzz));
      e.R.gamepad.hapticActuators=old;delete e.R.gamepad.vibrationActuator;e.R.profiles=meta;e.game.mode='playing';e.rest();e.f(3);
    }
    ok('两帧之间才碰到时，往回推算真正碰到的时刻',got.ago>.009&&got.ago<.013,'提前 '+(got.ago*1000).toFixed(1)+' ms（两帧隔 16 ms）');
  }
  { // 用摇杆走开
    const e=person(1.6),reach=()=>Math.hypot(e.ui.position.x-e.head.x,e.ui.position.z-e.head.z);e.f(2);const home=e.ui.position.clone();
    e.stick(e.L,3,1,90);e.f(30);ok('摇杆走开后选单还在手边',e.ui.visible&&reach()<.7&&e.rel()[2]<-.8,'机台离你 '+(-e.rel()[2]).toFixed(2)+' m，选单 '+reach().toFixed(2)+' m');ok('走开后选单多了“回到机台”',!!e.spot('s:back')&&!e.spot('s:tune'));
    for(let i=0;i<4;i++){e.stick(e.R,2,1,3);e.f(3);}ok('转身后选单跟着',e.ui.visible&&reach()<.7);e.poke('s:track:1');ok('走开后照样能选歌',picks.at(-1)==='track1');
    e.poke('s:back');let c=e.rel();ok('回到机台，选单也回原处',near(c[2],-.44)&&near(c[0],0)&&e.ui.position.distanceTo(home)<.01,s(c));
    e.stick(e.L,3,1,60);e.f(30);e.poke('s:go');ok('走开后点开始，先回到机台再开打',e.log.at(-1)==='start'&&near(e.rel()[2],-.44));
    e.game.mode='idle';e.f(2);e.head.set(.9,1.6,.7);e.f(40);ok('人真的走开（不用摇杆），选单也跟过去',reach()<.7,reach().toFixed(2)+' m');e.head.set(0,1.6,0);e.f(40);ok('走回来后选单回到原处',e.ui.position.distanceTo(home)<.02);
  }
  { // 伸进屏幕、划动
    const e=person(1.6);e.game.mode='playing';const n=onPanel(0,0,1).sub(onPanel(0,0,0)),k=e.rig.scale.x,arm=n.clone().applyAxisAngle(V(1,0,0),.7);let got;e.game.put=(id,p)=>{got=p;return {areas:['B1'],buttons:[],keys:[],fresh:true,hits:[]};};
    const off=[.02,.05,.08].map(d=>{const tip=onPanel(.3,.2,0).addScaledVector(arm,-d*k/arm.dot(n));e.dir['right-ray']=new T.Quaternion().setFromUnitVectors(V(0,0,1),arm);e.pos['right-ray']=e.rig.worldToLocal(tip.clone().addScaledVector(arm,TIP*k));e.pos['right-grip']=e.rig.worldToLocal(tip.clone().addScaledVector(arm,.13*k));e.f();return Math.hypot(got.x-.3,got.y-.2);});
    ok('手柄斜着伸进屏幕 2 / 5 / 8 cm，触点不跑（不到 8 毫米）',Math.max(...off)<.03,off.map(x=>(x*263).toFixed(1)+' mm').join(' '));
    e.dir={};e.rest();e.pos['right-grip']=e.pos['right-ray'];e.f(3);buzz=[];for(let i=0;i<30;i++){e.pos['right-ray']=e.pos['right-grip']=e.vr.at(-.6+i*.04,0,.01).add(V(0,0,TIP));e.f();}const moving=buzz.length;buzz=[];e.f(30);ok('划动时有细颗粒震动，停住就没有',moving>6&&buzz.length<=1,moving+' 下 / '+buzz.length+' 下');
  }
  { // B 键和菜单键
    const e=person(1.6),home=e.ui.position.clone(),side=()=>{const c=e.ui.position.clone().sub(e.head).applyQuaternion(e.q.clone().invert());return Math.atan2(c.x,-c.z)*57.3;},a0=side();
    e.press(e.R,5,2);const a1=side();ok('按 B 把选单叫到面前',a0>50&&a1<45&&!!e.spot('s:go'),a0.toFixed(0)+'° → '+a1.toFixed(0)+'°');e.press(e.R,5,2);ok('再按 B 放回原处',e.ui.position.distanceTo(home)<.01);
    e.press(e.L,7,2);ok('左手柄的菜单键也能叫出来',side()<45);e.poke('s:go');e.f(2);ok('开打后面板回到边上',e.ui.position.distanceTo(home)<.01&&e.log.at(-1)==='start');
    e.game.pause=()=>{e.game.mode='paused';e.log.push('pause');};e.f(40);e.press(e.L,7,2);ok('打歌时按菜单键直接暂停，选单在面前',e.log.at(-1)==='pause'&&side()<45&&!!e.spot('s:resume'));
    e.game.mode='idle';e.f(2);e.stick(e.L,3,1,90);e.q.setFromAxisAngle(Y,2.5);e.f();e.press(e.R,5,2);ok('走开又转身，B 也能叫到面前',side()<45&&side()>0,side().toFixed(0)+'°');
  }
  { // 选 1P 还是 2P
    side={now:0};const e=person(1.6),p=touchPanel();e.poke('place');e.poke('drop-');const a=e.rel(),x0=e.rig.position.x;e.poke('seat:1');const c=e.rel();
    ok('换到 2P：右边那块圆屏来到面前，位置和之前在 1P 时一样',side.now===1&&c.every((v,i)=>near(v,a[i])),s(c));ok('换位挪的正好是两块圆屏的间距',near(e.rig.position.x-x0,CAB.gap,.001),(e.rig.position.x-x0).toFixed(3));
    const lands=()=>{let got=null;e.game.mode='playing';e.game.put=(k,q)=>{got??=q;return Object.assign(p.set(k,q),{hits:[]});};e.game.lift=k=>p.lift(k);for(const d of [.2,.01]){e.pos['right-ray']=e.vr.at(.33,.79,d).add(V(0,0,TIP));e.f(3);}e.rest();e.f(3);e.game.mode='idle';e.f(2);return got;};
    const right=lands();ok('坐 2P 拍屏幕，算在该算的地方',near(right.x,.33,.02)&&near(right.y,.79,.02),right.x.toFixed(2)+', '+right.y.toFixed(2));
    e.poke('place');e.poke('seat:0');const left=lands();ok('换回 1P 也一样',side.now===0&&near(left.x,.33,.02)&&near(left.y,.79,.02));ok('换位不会误触开始',!e.log.some(k=>k.startsWith('start')),e.log.join());side=null;
  }
  { // 透视
    const e=person(1.6);e.poke('place');const none=!e.spot('floor');mixed=true;e.f(2);e.poke('floor');const y=e.rig.worldToLocal(V(0,.12,0)).y;ok('透视：“放到地上”让机台底部正好在真实地面；普通 VR 没有这个按钮',none&&near(y,0),'底部高 '+(y*100).toFixed(1)+' cm');mixed=false;
  }
  return rows;
})));
