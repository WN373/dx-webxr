// VR 站位与触控。机台按真机 1:1：把玩家放大 S 倍，而不是让人去够一台巨大的机器。
import * as T from 'three';
import {slot} from './edition.mjs';
import {history,percent} from './scores.mjs';
import {CAB,onPanel,toPanel} from './cabinet.mjs';
import {adjuster} from './adjust.mjs';
import {EDGE} from './panel.mjs';
import {pace} from './pace.mjs';
import {haptics} from './haptics.mjs';
import {FEEL,RANGE,VOICES,CUES,PAGES,TRIALS,GLOWS,offsetText,driftText,toneName,nextTone,AIDS,AID,nextAid} from './feel.mjs';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// 单位是真实的米：dist 眼睛到屏幕，drop 屏幕比眼睛低多少，side 你在屏幕中线右侧多少。坐姿和站姿各记一份。
const DEF={stand:{dist:.44,drop:.18,side:0,size:1},sit:{dist:.42,drop:.24,side:0,size:1}},LIMIT={dist:[.22,1],drop:[-.3,.7],side:[-.5,.5],size:[.6,1.5]},SEATED=1.32;
const TIPS=[['index-finger-tip',.011],['middle-finger-tip',.011],['ring-finger-tip',.011],['pinky-finger-tip',.010],['thumb-tip',.011],['index-finger-phalanx-proximal',.018],['middle-finger-phalanx-proximal',.018],['pinky-finger-phalanx-proximal',.016]];
const ROOTS=['index-finger-phalanx-proximal','middle-finger-phalanx-proximal','ring-finger-phalanx-proximal','pinky-finger-phalanx-proximal','thumb-phalanx-proximal']; // 前五个指尖各自的指根
// 碰到屏幕的距离（场景单位，1 约等于真实的 0.7 米）：KEY 是按键比屏幕凸出来的部分；离开要比碰上多退一点，正在划星星的时候再多容一点
const ON=.045,OFF=.075,GLIDE=.135,KEY=.03,DEEP=-.5,AWAY=.6;
// 不用整个离开屏幕：从最深处往回收 BACK（3 厘米）就算抬手，再往里 AGAIN（1.4 厘米）就是新的一下
const BACK=.043,AGAIN=.02,WIDE=.17,SAME=130; // WIDE：按住“放宽”键时，拍到离表面 12 厘米以内停住或收回也算；SAME：吸附和实际拍到前后差这么多毫秒，算同一下
const geoRing=[new T.RingGeometry(.86,1,32),new T.RingGeometry(.66,1,32)];
export function room(xr,world,rig,game,watch,cycle=()=>{},menu={get:()=>null,pick(){}},env={rows:()=>[],level:0,choose(){}},seats={get:()=>0,set(){}}){
 const X=()=>seats.get()*CAB.gap,toWorld=(x,y,d,out)=>onPanel(x,y,d,seats.get(),out),fromWorld=p=>toPanel(p,seats.get());
 let old={};try{old=JSON.parse(localStorage.getItem(slot('vr')))??{};}catch{}
 const read=(pose)=>{const o={...DEF[pose]},from=old[pose]??old;for(const i in o)if(Number.isFinite(from[i]))o[i]=clamp(from[i],...LIMIT[i]);return o;}; // 旧版只有一份，两种姿势都沿用
 const saved={stand:read('stand'),sit:read('sit')};let pose='stand',prefs=saved.stand,open=old.open!==false;
 const save=()=>{try{localStorage.setItem(slot('vr'),JSON.stringify({...saved,open}));}catch{}};
 const k=()=>CAB.S/prefs.size,up=new T.Vector3(0,1,0),V=()=>new T.Vector3();
 const geo=new T.SphereGeometry(1,12,8),mats=[0x64ffda,0xff72cb].map(color=>new T.MeshBasicMaterial({color}));const lit=new T.MeshBasicMaterial({color:0xffffff});
 const balls=mats.map(m=>Array.from({length:TIPS.length+1},()=>{const b=new T.Mesh(geo,m);b.visible=false;world.add(b);return b;}));
 // 碰到的位置冒一圈涟漪：屏幕是细的青色，实体按键是粗的金色
 const rings=Array.from({length:12},()=>{const m=new T.Mesh(geoRing[0],new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide}));m.rotation.x=-CAB.tilt;m.visible=false;m.renderOrder=6;m.name='ripple';world.add(m);return m;});let nextRing=0;
 function ripple(x,y,kind){const m=rings[nextRing++%rings.length],key=kind==='key';m.geometry=geoRing[+key];m.material.color.setHex(key?0xffd05a:0x7ce8ff);toWorld(x,y,key?.05:.015,m.position);m.userData={age:0,key};m.visible=true;}
 function ringsStep(dt){for(const m of rings)if(m.visible){const u=(m.userData.age+=dt)/.28;if(u>=1){m.visible=false;continue;}m.scale.setScalar((m.userData.key?.075:.05)*(.45+.9*Math.sqrt(u)));m.material.opacity=(1-u)*[0,.35,.95][game.feel.o.glow];}}
 const states=new Map();let last=0,turned=false,init=true,docked=false,dirty=0;
 // roam：人离开了机台，选单跟着走；called：选单被 B 叫到了面前
 const ui=adjuster(),seat={y:0,x:0,z:0,at:0,since:0,low:0,high:0};let roam=false,lost=0,called=false;let align=0,space=null,tab='song',page=0,lastMode='idle',quitShown={id:'',p:0};const holds=new Map(),CENTER=.34,HOLD=850;rig.add(ui.group);
 const hide=()=>balls.flat().forEach(b=>{b.visible=false;});
 function reset(v){hide();states.clear();init=true;turned=false;docked=roam=called=false;last=lost=0;align=0;ui.group.visible=false;rig.scale.setScalar(v?k():1);game.setVR(v);}
 xr.addEventListener('sessionstart',()=>{reset(true);
   // 摘下头显或打开头显菜单时停住，回来再选
   const s=xr.getSession?.();speedy.start(s);s?.addEventListener('visibilitychange',()=>game.leave(s.visibilityState!=='visible'));});xr.addEventListener('sessionend',()=>reset(false));
 // 打歌时的真实帧率：平均值，加上晚了半帧以上才到的比例
 let ticks=[];const speedy=pace(game),buzzer=haptics();
 function meter(d,s){
   if(game.mode==='playing'){if(d>0&&d<500)ticks.push(d);return;}
   if(ticks.length>120){const a=ticks.slice(5).sort((x,y)=>x-y),usual=s.frameRate?1000/s.frameRate:a[a.length>>1],late=a.filter(x=>x>usual*1.5).length;game.setPerf?.('平均 '+Math.round(1000*a.length/a.reduce((x,y)=>x+y,0))+(s.frameRate?' / '+Math.round(s.frameRate):'')+' 帧 · 掉帧 '+(late/a.length*100).toFixed(1)+'%');}
   if(ticks.length)ticks=[];
 }
 let logRows=[],logPage=0;
 function logs(){
   const n=Math.max(1,Math.ceil(logRows.length/5)),extra=[];
   for(const row of logRows.slice(logPage*5,logPage*5+5)){
     const title=Array.from(row.title).slice(0,10).join('');
     const detail=row.partial?'未完成 '+Math.floor(row.stopMs/1000)+'s':percent(row.score);
     extra.push([{id:'',t:title+' · '+row.diff+' · '+detail,size:26}]);
   }
   if(!logRows.length)extra.push([{id:'',t:'还没有游玩记录'}]);
   extra.push([{id:logPage?'logPrev':'',t:'上一页'},{id:'',t:(logPage+1)+' / '+n},{id:logPage+1<n?'logNext':'',t:'下一页'}]);
   return {rows:[],extra};
 }
 function update(ms,frame){
   if(!frame)return;hide();
   const ref=xr.getReferenceSpace(),view=frame.getViewerPose(ref);if(!view)return;
   if(ref!==space){space=ref;ref.addEventListener?.('reset',()=>{if(space===ref)init=true;});} // 长按 Meta 键重置视角后，机台也跟着回到面前
   meter(ms-last,frame.session);speedy.tick(ms-last);const dt=clamp((ms-last)/1000,0,.05);last=ms;ringsStep(dt);
   const head=V().copy(view.transform.position),heading=new T.Euler().setFromQuaternion(new T.Quaternion().copy(view.transform.orientation),'YXZ').y;
   const spin=v=>v.multiplyScalar(rig.scale.x).applyQuaternion(rig.quaternion),eye=()=>spin(head.clone()).add(rig.position);
   function place(p,yaw){rig.scale.setScalar(k());rig.rotation.y=yaw-heading;rig.updateMatrix();rig.position.copy(p).sub(spin(head.clone()));}
   // 不管站着还是坐着，都把圆屏放到你眼前：略低于视线，一伸手就能碰到。
   // turn=true 时以你现在看的方向为正前方；否则只挪位置，不转动世界。
   function dock(turn=true){docked=true;roam=called=false;seat.y=head.y;seat.x=head.x;seat.z=head.z;seat.since=0;place(V().set(X()+prefs.side*k(),CAB.y+prefs.drop*k(),CAB.z+prefs.dist*k()),turn?0:heading+rig.rotation.y);layUi();}
   // 面板放在右手边、按键圈外侧，朝向你
   function layUi(){const near=Math.min(.29,prefs.dist-.10),p=V().set(.384*prefs.size-prefs.side+.15,-.20,-near).applyAxisAngle(up,-rig.rotation.y);
     ui.group.position.copy(head).add(p);ui.group.rotation.set(-.22,-rig.rotation.y-.85,0,'YXZ');}
   // 离开机台走动时，面板跟在你右前方：平时不动，跟丢了（太远，或转到你背后）才挪过来，不会一直贴着视线晃
   const aside=()=>V().set(.24,-.24,-.40).applyAxisAngle(up,heading).add(head);
   function trail(){const to=aside(),q=ui.group.position;if(q.distanceTo(to)<.45){lost=0;return;}lost||=ms;if(ms-lost<250)return;lost=0;q.copy(to);ui.group.rotation.set(-.30,heading-.45,0,'YXZ');}
   // B / Y 或菜单键：把选单叫到面前；再按一下放回原处（走开时则是收起）
   const bring=()=>{ui.group.position.set(.27,-.12,-.36).applyAxisAngle(up,heading).add(head);ui.group.rotation.set(-.15,heading-.55,0,'YXZ');open=true;called=true;lost=0;};
   function summon(){
     const to=ui.group.position.clone().sub(head).applyAxisAngle(up,-heading),seen=to.length()<.8&&Math.abs(Math.atan2(to.x,-to.z))<.8;
     if(game.mode!=='paused'&&seen&&open&&(called||roam)){called=false;if(roam)open=false;else layUi();}else bring();save();
   }
   // 直接按真实距离挪机台，不受你此刻歪头的影响。x 右、y 上、z 朝你。
   function shift(x,y,z){const p={side:-x,drop:-y,dist:-z},d=V();
     ['side','drop','dist'].forEach((i,n)=>{const v=clamp(prefs[i]+p[i],...LIMIT[i]);d.setComponent(n,(v-prefs[i])*k());prefs[i]=v;});rig.position.add(d);dirty=ms;}
   function resize(f){const o=eye().sub(V().set(X(),CAB.y,CAB.z)).divideScalar(k());prefs.size=clamp(prefs.size*f,...LIMIT.size);dirty=ms;
     place(V().set(X(),CAB.y,CAB.z).addScaledVector(o,k()),heading+rig.rotation.y);}
   function posture(next){pose=next;prefs=saved[pose];}
   function press(id,times=1){
     if(id==='logs'){tab=id;logPage=0;logRows=history();return;}
     if(id==='logPrev'){logPage=Math.max(0,logPage-1);return;}
     if(id==='logNext'){if((logPage+1)*5<logRows.length)logPage++;return;}
     if(id.startsWith('env:')){env.choose(id);ui.press(id,ms);return;}
     ui.press(id,ms);const step=.02,way=id.endsWith('+')?1:-1;
     if(id.startsWith('f:')){const o=game.feel.o,name=id.slice(2,-1);
       if(id==='f:rate')speedy.next();else if(id==='f:buzz')buzzer.test([...states.keys()]);else if(id==='f:reset'){game.feel.set(Object.fromEntries(PAGES[tab].map(n=>[n,FEEL[n]])));if(tab==='feel')speedy.auto();}else if(id==='f:fix')game.correct();else if(AID[id.slice(2)])game.feel.set({[id.slice(2)]:nextAid(game.feel.o,id.slice(2))});else if(id.startsWith('f:tone:')){const v=id.slice(7);game.feel.set({[v+'Tone']:nextTone(o[v+'Tone'])});game.sample(v);}else if(id.startsWith('f:style:')){game.feel.set({cueStyle:+id.slice(8)});game.sample('cueKey');setTimeout(()=>game.sample('cuePad'),280);}else if(id.startsWith('f:glow:'))game.feel.set({glow:+id.slice(7)});else if(id.startsWith('f:trial:'))game.feel.set({trial:+id.slice(8)});
       else{const by=RANGE[name][2]*way*times;game.feel.set({[name]:(name==='speed'?game.speed():o[name])+by});if(/^(guide|perfect|normal|cueKey|cuePad)$/.test(name))game.sample(name);}
       return;}
     if(id.startsWith('s:')){
       const [,what,i]=id.split(':');
       if(what==='bga')menu.pick('bga');else if(what==='resume')game.resume();else if(what==='again')game.start(game.tuning?'tune':undefined);else if(what==='quit')game.exit();else if(what==='discard'&&game.mode==='paused')game.exit('discard');
       else if(what==='page')page+=+i;else if(what==='go')go();else if(what==='tune'){if(!docked)dock();game.start('tune');}else if(what==='sync'){if(!docked)dock();game.sync();}else if(what==='back')dock();else if(what==='watch'){if(game.mode!=='idle')game.exit();watch();}else if(what==='import')menu.pick('import');
       else{if(game.mode!=='idle')game.exit();menu.pick(what,+i);}
       return;
     }
     if(id==='song'||id==='place'||PAGES[id]){tab=id;return;}
     if(id==='fold')open=!open;else if(id==='align')align=ms+3000;else if(id.startsWith('seat:')){seats.set(+id.slice(5));dock(!docked);} // 换到另一边，人不用动，机台挪过来
     else if(!docked&&id!=='reset'){dock();return;} // 走开之后再调位置，先回到机台前
     else if(id==='sit'||id==='stand'){posture(id);dock(false);}
     else if(id==='reset'){Object.assign(prefs,DEF[pose]);dock(!docked);}
     else if(id==='floor'){const was=prefs.drop;shift(0,was-clamp(head.y-(CAB.y-.12)/k(),...LIMIT.drop),0);}
     else if(id==='drop-'||id==='drop+')shift(0,way*step,0);
     else if(id==='dist-'||id==='dist+')shift(0,0,-way*step);
     else if(id==='side-'||id==='side+')shift(way*step,0,0);
     else if(id==='size-'||id==='size+')resize(way>0?1.04:1/1.04);
     else return;save();
   }
   // 手感页的数值按住会连着调，按久了每次跳五档
   const hold_=(st,id)=>{st.hold=/^f:.*[+-]$/.test(id)?id:null;st.since=ms;st.next=ms+450;};
   const again=st=>{if(st.hold&&ms>=st.next){st.next=ms+90;press(st.hold,ms-st.since>1800?5:1);}};
   function songs(){
     const m=menu.get();if(!m)return {rows:[],extra:[]};
     const room_=6-Math.min(2,Math.ceil(m.diffs.length/4)),many=m.tracks.length>room_,size=many?room_-1:room_, // 面板一共八排，开始和其他各占一排
       pages=Math.ceil(m.tracks.length/size),cut=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s,part=[];
     page=clamp(page,0,pages-1);
     for(let i=0;i<m.diffs.length;i+=4)part.push(m.diffs.slice(i,i+4).map((t,j)=>({id:'s:diff:'+(i+j),t,size:26,on:i+j===m.diff})));
     return {rows:[],extra:[...m.tracks.slice(page*size,page*size+size).map((t,i)=>[{id:'s:track:'+(page*size+i),t:cut(t,20),size:28,on:page*size+i===m.track}]),
       ...many?[[{id:'s:page:-1',t:'上一页'},{id:'',t:(page+1)+' / '+pages},{id:'s:page:1',t:'下一页'}]]:[],...part.slice(0,2),
       [{id:m.loadFailed?'':'s:go',t:m.loadFailed?'谱面读取失败，请换谱':m.busy?'准备中…':'开始打歌',size:34,on:!m.busy&&!m.loadFailed},...m.bga==null?[]:[{id:'s:bga',t:m.bga?'BGA 开':'BGA 关',on:m.bga,size:28}]],[{id:'s:watch',t:m.playing?'停止预览':'预览谱面',size:28},docked?{id:'s:tune',t:'校正延迟',size:25,on:!game.feel.o.tuned}:{id:'s:back',t:'回到机台',size:25,on:true},{id:'s:import',t:'导入',size:28}]]};
   }
   const free=()=>game.mode==='idle'||game.mode==='result'||game.mode==='paused'||game.mode==='sync'; // 不在打歌：面板可用
   const go=()=>{if(!docked)dock();game.start();}; // 已经对好位置就不再转动机台
   if(init){posture(head.y<SEATED?'sit':'stand');dock();init=false;}
   if(align&&ms>align){align=0;dock();}
   // 坐下或站起来并停稳后，换成对应姿势的位置重新摆好；打歌时不动。
   if(docked&&free()&&Math.abs(head.y-seat.y)>.2){
     if(!seat.since||Math.max(seat.high,head.y)-Math.min(seat.low,head.y)>.05){seat.since=ms;seat.low=seat.high=head.y;}
     else{seat.low=Math.min(seat.low,head.y);seat.high=Math.max(seat.high,head.y);if(ms-seat.since>1200){posture(head.y<seat.y?'sit':'stand');dock(false);}}
   }else seat.since=0;
   const sources=[...frame.session.inputSources];
   for(const s of sources){
     const b=s.gamepad?.buttons??[],axes=s.gamepad?.axes??[];if(!states.has(s))states.set(s,{});const st=states.get(s);
     if(s.hand)continue;
     const edge=(name,i)=>{const prev=st[name];st[name]=!!b[i]?.pressed;return st[name]&&!prev;};
     const right=s.handedness==='right',a=edge('a',4),back=edge('b',5),stick=edge('stick',3),idle=game.mode==='idle',menuKey=edge('menu',7)&&!right; // 菜单键只有左手柄有，规范里排第 7
     if(menuKey&&game.mode==='playing'){game.pause();bring();continue;}
     if(!free())continue; // 准备和打歌时，按一下手柄上的任何键都不会离开这一局，除非它被选成辅助键；要停下得按住 B / Y（见下面的 keep）
     if(stick)dock();
     if(back||menuKey){if((game.mode==='result'||game.mode==='sync')&&game.armed()){game.exit();bring();return;}summon();}
     if(right){if(a&&game.armed()){if(game.mode==='paused')game.resume();else go();return;}}
     else if(idle&&a)cycle('track');
     const x=axes[2]??axes[0]??0,z=axes[3]??axes[1]??0;
     if(!idle){ // 暂停和结算时：左摇杆调远近和左右，右摇杆调高低
       const v=q=>Math.abs(q)>.25?q*dt*.25:0;if(right?v(z):v(x)||v(z))right?shift(0,-v(z),0):shift(v(x),0,-v(z));
     }else if(right){
       if(!turned&&Math.abs(x)>.68){place(eye(),heading+rig.rotation.y-Math.sign(x)*Math.PI/6);turned=true;}if(Math.abs(x)<.35)turned=false;
     }else{const r=Math.hypot(x,z);if(r>.17){const p=eye(),v=V().set(x,0,z).applyAxisAngle(up,heading+rig.rotation.y).multiplyScalar(2.2*dt*clamp((r-.17)/.83,0,1)/r);
       rig.position.x+=clamp(p.x+v.x,-4,5)-p.x;rig.position.z+=clamp(p.z+v.z,.62,6)-p.z;docked=false;}}
   }
   if(dirty&&ms-dirty>600){dirty=0;save();}
   // 选单一直都在：站在机台前时固定在右手边，走开了就跟着你，回来再放回原处
   {const off=free()&&(!docked||Math.hypot(head.x-seat.x,head.z-seat.z)>(roam?AWAY-.2:AWAY));if(off)trail();else if(roam)layUi();roam=off;}
   const showing=free(),busy=!free();if(game.mode!==lastMode){if(game.mode==='result'&&game.tuning){tab='feel';open=true;}else if(lastMode==='playing'||lastMode==='loading')tab='song';lastMode=game.mode;if(busy&&called){called=false;layUi();}}ui.group.visible=showing||busy;
   // 打歌时只有一个“暂停”，按满才算
   // 可以用手指停在按钮上、射线指着扣住扳机，或者直接按住手柄的 B / Y，按满就进暂停选单。中途追踪断一下（不到 GRACE）不清零
   const QUIT=1000,GRACE=350,keep=(k,id)=>{if(!id)return;const h=holds.get(k);if(h?.id===id)h.seen=ms;else holds.set(k,{id,since:ms,seen:ms});};if(!busy)holds.clear();
   if(busy)ui.draw({mini:true,keys:sources.some(s=>!s.hand),hold:quitShown.id,p:quitShown.p},ms);
   if(showing){const cm=v=>Math.round(v*100)+' cm',sideways=Math.round(-prefs.side*100);
     const o=game.feel.o,d=game.drift(),hands=sources.some(s=>s.hand),left=align?Math.ceil((align-ms)/1000):0,tabs=[{id:'song',t:'选歌',on:tab==='song'},{id:'place',t:'位置',on:tab==='place'},{id:'feel',t:'手感',on:tab==='feel'},{id:'voice',t:'声音',on:tab==='voice'},{id:'touch',t:'触碰',on:tab==='touch'},{id:'logs',t:'成绩',on:tab==='logs'}],pct=v=>Math.round(v*100)+'%';
     if(game.mode==='paused')ui.draw({open:true,plain:true,tabs:[],title:'已暂停',rows:[],extra:[...env.rows(),[{id:'s:resume',t:game.counting?'马上继续…':'继续',on:true}],[{id:'s:again',t:'从头再来'}],[{id:'s:quit',t:game.tuning?'退出校准':'退出并保留记录'}],...game.tuning?[]:[[{id:'s:discard',t:'忽略本局并退出'}]]]},ms);
     else ui.draw({open,tabs,held:[...states.values()].some(s=>s.drag),title:!open?'选歌和设置':hands?'捏住这里拖动机台':tab==='place'?'按住侧键拖动机台':'选歌和设置',...tab==='logs'?logs():tab==='song'?songs():tab==='place'?{
       rows:[{id:'drop',name:'高低',a:'低',b:'高',value:(prefs.drop<0?'眼上 ':'眼下 ')+cm(Math.abs(prefs.drop))},{id:'dist',name:'远近',a:'近',b:'远',value:cm(prefs.dist)},
         {id:'side',name:'左右',a:'左',b:'右',value:sideways?(sideways>0?'偏右 ':'偏左 ')+Math.abs(sideways)+' cm':'居中'},{id:'size',name:'大小',a:'小',b:'大',value:Math.round(prefs.size*100)+'%'}],
       extra:[...env.rows(),[{id:'seat:0',t:'1P 左边',on:!seats.get()},{id:'seat:1',t:'2P 右边',on:!!seats.get()}],[{id:'sit',t:'坐着',on:pose==='sit'},{id:'stand',t:'站着',on:pose==='stand'}],[{id:'align',t:left?'看正前方… '+left:'重新对正',on:!!left},...env.level?[{id:'floor',t:'放到地上'}]:[],{id:'reset',t:'恢复默认'}]],
     }:tab==='voice'?{
       rows:[{id:'f:music',name:'音乐 音量',a:'小',b:'大',value:pct(o.music)},...VOICES.map(([v,name])=>({id:'f:'+v,name:name+' 音量',a:'小',b:'大',value:pct(o[v])})),{id:'f:guide',name:'正解音 音量',a:'小',b:'大',value:o.guide?pct(o.guide):'关'},{id:'f:guideShift',name:'正解音 偏移',a:'−',b:'＋',value:offsetText(o.guideShift)}],
       extra:[VOICES.map(([v,name])=>({id:'f:tone:'+v,size:25,t:(v==='perfect'?'PERFECT':name)+'音高 '+toneName(o[v+'Tone'])})),[{id:'f:reset',t:'恢复默认'}]],
     }:tab==='touch'?{
       rows:[{id:'f:cueKey',name:'碰按键 音量',a:'小',b:'大',value:pct(o.cueKey)},{id:'f:cuePad',name:'碰屏幕 音量',a:'小',b:'大',value:pct(o.cuePad)},...hands?[]:[{id:'f:hapticKey',name:'按键 震动',a:'弱',b:'强',value:pct(o.hapticKey)},{id:'f:hapticPad',name:'屏幕 震动',a:'弱',b:'强',value:pct(o.hapticPad)}]],
       extra:[CUES.map((t,i)=>({id:'f:style:'+i,t,size:27,on:o.cueStyle===i})),TRIALS.map((t,i)=>({id:'f:trial:'+i,t,size:25,on:o.trial===i})),GLOWS.map((t,i)=>({id:'f:glow:'+i,t,size:27,on:o.glow===i})),[...hands?[]:[{id:'f:buzz',t:buzzer.label,size:25}],{id:'f:reset',t:'恢复默认'}]],
     }:{
       rows:[{id:'f:speed',name:o.speed==null?'流速（默认）':'流速',a:'慢',b:'快',value:game.speed().toFixed(2)},{id:'f:sound',name:'声音延迟',a:'−',b:'＋',value:offsetText(o.sound)},{id:'f:judge',name:'判定延迟',a:'−',b:'＋',value:offsetText(o.judge)}],
       extra:[...hands?[]:[Object.keys(AID).map(k=>({id:'f:'+k,t:AID[k]+'：'+AIDS[o[k]][0],size:29,on:!!o[k]}))],[{id:'s:sync',t:game.mode==='sync'?'对好了':'先对齐声音和画面',on:game.mode==='sync'}],[{id:'s:tune',t:'再用小曲子校正判定',on:!o.tuned&&game.mode!=='sync'}],[{id:'f:reset',t:'恢复默认'},...speedy.label?[{id:'f:rate',t:speedy.label,size:27}]:[]],...d?[[{id:'f:fix',t:'刚才'+driftText(d)+'，点此应用'}]]:[]],
     }},ms);}
   rig.updateMatrixWorld(true);
   const live=new Set();let press_=0;
   // 震动告诉你手在哪里：拍到按键是又重又长的一下，拍到屏幕是又轻又短的一下，贴着屏幕划是连续的细颗粒。打没打准交给判定音和闪光。
   const pulse=(s,power=.4,len=30,kind='hapticKey')=>buzzer.play(s,power,len,game.feel.o[kind]);
   function react(s,e,i,at,land){
     if(e.hits?.some(h=>h.grade!=='good'))states.get(s)['pop'+i]=ms+110;
     const st=states.get(s),kind=e.key?'key':e.fresh&&(e.areas.length||e.buttons.length)?'pad':'';
     if(kind==='key'||kind&&land){const len=pulse(s,...kind==='key'?[1,45]:[.32,12,'hapticPad']);st.grain=0;st.quiet=ms+Math.max(kind==='key'?70:40,len+15);ripple(at.x,at.y,kind);return;}
     // 每划过两厘米半响一粒，停住就不震；刚拍下去的那一下先震完
     st.grain=(st.grain??0)+(at.moved??0);if(st.grain>.095&&ms>=(st.quiet??0)){const len=pulse(s,.2,9,'hapticPad');st.grain=0;st.quiet=ms+Math.max(26,len+15);}
   }
   // 拇指和食指捏合时返回捏合点；捏住后稍微松一点也不算放开
   const pinch=s=>{const [a,b]=['thumb-tip','index-finger-tip'].map(n=>{const j=s.hand.get?.(n),q=j&&frame.getJointPose?.(j,ref);return q&&V().copy(q.transform.position);});
     return a&&b&&a.distanceTo(b)<(states.get(s).spot?.035:.02)?a.add(b).multiplyScalar(.5):null;};
   const playing=game.mode==='playing';
   for(const s of sources){
     const st=states.get(s),right=s.handedness==='right',id=s.handedness+(s.hand?'h':'c'),mine=balls[+right],pts=[];
     const world_=(p)=>V().copy(p).applyMatrix4(rig.matrixWorld);
     // 每个触点除了尖端，还带上它后面的手（指根 / 手柄握把）：伸进屏幕时，触点算在它们穿过屏幕的地方
     if(s.hand){const tip=name=>{const j=s.hand.get?.(name),q=j&&frame.getJointPose?.(j,ref);return q&&world_(q.transform.position);};
       TIPS.forEach(([name,r],i)=>{const p=tip(name);if(p)pts.push([id+i,p,r,()=>ROOTS[i]&&tip(ROOTS[i])]);});}
     else{
       const g=(s.gripSpace&&frame.getPose(s.gripSpace,ref)),ray=frame.getPose(s.targetRaySpace,ref),at=ray??g;
       if(playing&&(!at||at.emulatedPosition))game.lost?.();
       if(at){const f=V().set(0,0,-1).applyQuaternion(new T.Quaternion().copy(at.transform.orientation));pts.push([id,world_(V().copy(at.transform.position).addScaledVector(f,.035)),.040,()=>g?world_(g.transform.position):world_(V().copy(at.transform.position).addScaledVector(f,-.09))]);}
     }
     let buzz=false,over=null;st.near=false;st.proj=null;const aid=k=>!s.hand&&!!s.gamepad?.buttons[AIDS[game.feel.o[k]??0][1]]?.pressed,wide=playing&&aid('wide');
     if(busy&&!free()&&!s.hand){const b=s.gamepad?.buttons;keep(s.handedness+'b',b?.[5]?.pressed?'x:pause':null);}
     // 拖动机台：翻到“位置”页后手柄按住侧键，或者用手捏住面板标题栏。别的时候侧键不起作用，握紧手柄拍屏幕不会带走机台。机台跟着手一比一移动。
     const spot=s.hand?pinch(s):tab==='place'&&open&&game.mode!=='paused'&&s.gripSpace&&s.gamepad?.buttons[1]?.pressed?frame.getPose(s.gripSpace,ref)?.transform.position:null;
     if(spot&&showing&&(docked||s.hand)){
       const now=V().copy(spot);
       if(st.drag){const d=now.clone().sub(st.drag).applyAxisAngle(up,rig.rotation.y);if(docked)shift(d.x,d.y,d.z);if(s.hand)ui.group.position.add(now).sub(st.drag);st.drag=now;}
       else if(!st.spot&&(!s.hand||ui.grab(ui.at(world_(now))))){st.drag=now;buzz=true;}
       st.spot=true;
     }else{if(st.drag){st.drag=null;if(!roam)layUi();save();}st.spot=!!spot;}
     rig.updateMatrixWorld(true);
     pts.forEach(([key,p,r,root],i)=>{
       const q=fromWorld(p),was=st[key],old=st[key+'p'];let lift=Math.hypot(q.x,q.y)>EDGE?KEY:0;
       // 穿过了表面：真手会被挡在表面上，所以改用手（或手柄）与表面相交的那一点，伸多深都不跑偏
       if(q.d<lift){const o=root();if(o){const b=fromWorld(o),u=b.d>q.d?Math.min(1,(lift-q.d)/(b.d-q.d)):0;q.x+=(b.x-q.x)*u;q.y+=(b.y-q.y)*u;lift=Math.hypot(q.x,q.y)>EDGE?KEY:0;}}
       q.moved=was&&old?Math.hypot(q.x-old.x,q.y-old.y):0;
       const at=lift+ON,out=lift+(st[key+'soft']?WIDE+.03:game.gliding?.(key)?GLIDE:OFF),reach=Math.hypot(q.x,q.y)<1.62&&q.d>DEEP,from=st[key+'d'];st[key+'d']=q.d;
       let on=reach&&q.d<(was?out:at);
       if(playing){
         // 手伸进了屏幕也能连打：往回收够了就算抬手，再拍进来是新的一下。按着长条、带着星星时不这样算
         if(was&&on){if(game.anchored?.(key))st[key+'low']=q.d;else if(q.d>st[key+'low']+BACK){on=false;st[key+'top']=q.d;}else st[key+'low']=Math.min(st[key+'low'],q.d);}
         else if(!was&&st[key+'top']!=null){if(!reach||q.d>lift+OFF)st[key+'top']=null;else{st[key+'top']=Math.max(st[key+'top'],q.d);on=on&&(q.d<st[key+'top']-AGAIN||!!game.starAt?.(q.x,q.y,r*k()/CAB.judge)); // 收回来贴着屏幕，正好开始划星星，也接得上
        }}
         // 按住“放宽”键：朝屏幕挥过来，还差一点就停住或收手了，也算拍到。照样在挥到底的那一刻算，时机不会变早
         // 速度按最近三十来毫秒算：相邻两帧的读数有时一样，直接相减会误以为停住了
         const trail=st[key+'v']??=[];trail.push([ms,q.d]);while(trail.length>2&&ms-trail[1][0]>=28)trail.shift();
         const span=ms-trail[0][0],v=span>=20&&span<90?(trail[0][1]-q.d)/span*1000:null;if(v>.5&&!was&&!on)st[key+'swing']=ms;
         if(wide&&!was&&!on&&st[key+'top']==null&&reach&&q.d<lift+WIDE&&v!==null&&v<.15&&ms-(st[key+'swing']??-1e9)<120){on=true;st[key+'soft']=true;}
       }else st[key+'top']=null;
       if(on&&!was){st[key+'low']=q.d;st[key+'swing']=-1e9;}if(on)st[key+'top']=null;else st[key+'soft']=false;
       if(reach&&q.d<(playing?.45:.30)){st.near=true;if(!s.hand)st.proj={x:q.x,y:q.y};}st[key+'p']=on?{x:q.x,y:q.y}:null;
       // 指示球停在表面，不会沉到屏幕后面看不见
       const ball=mine[i];ball.visible=true;if(on&&q.d<lift+.012)toWorld(q.x,q.y,lift+.012,ball.position);else ball.position.copy(p);
       const pop=ms<(st['pop'+i]??0);const strong=game.feel.o.glow>1;ball.material=pop&&strong?lit:mats[+right];ball.scale.setScalar(r*k()*(pop?strong?1.7:1.25:on?1.15:.8));
       if(busy&&!free()){const u=ui.at(p);over||=u.z<.03&&u.z>-.12?ui.pick(u):null;}
       if(showing&&free()){ // 指尖戳面板按钮：先从正面靠近，再碰到才算一下
         const u=ui.at(p),hit=ui.pick(u);if(u.z>.02)st[key+'u']=true;
         if(st.poke===key){if(u.z<.02&&hit===st.hold)again(st);else st.poke=st.hold=null;}
         if(hit!==null&&u.z<.008&&u.z>-.06&&st[key+'u']&&!st.drag){st[key+'u']=false;if(hit){press(hit);buzz=true;hold_(st,hit);st.poke=key;}}
       }
       // 两帧之间才碰到屏幕：按下落速度推算真正碰到的时刻，判定就不会总是偏晚
       const ago=!was&&on&&from>at&&from<.6?clamp(dt*(at-q.d)/Math.max(.001,from-q.d),0,dt):0;
       st[key]=on;if(!on){st[key+'c']=null;if(was)game.lift(key);return;}
       if(st.drag)return;
       live.add(key);
       // 扣着扳机不放、又实际拍了一下：以拍的为准，前面那个扳机触点让开，这一下才算新的
       if(!was&&st.trig&&!game.follows?.(id+'t')&&ms-st.trigAt>SAME){game.lift(id+'t');st.trig=null;}
       if(!was)st.landAt=ms;react(s,game.put(key,{x:q.x,y:q.y,r:r*k()/CAB.judge*(wide?1.5:1),ago}),i,q,!was);
       // 随便拍是试手感；停在屏幕中间不动约一秒才开始
       if(free()&&game.armed()&&Math.hypot(q.x,q.y)<CENTER){st[key+'c']??=ms;press_=Math.max(press_,(ms-st[key+'c'])/HOLD);}else st[key+'c']=null;
     });
     if(busy)keep(s.handedness+'t',over);
     // 够不到时的后备：用射线指着扣扳机，按住拖动可以划星星
     const pressed=!!s.gamepad?.buttons[0]?.pressed,click=pressed&&!st.trigger;st.trigger=pressed;
     // “吸附”键（默认扳机）：手在屏幕前时，按一下就打中垂直最近的按键或屏幕，不用真的伸到。按住不放可以接长条、划星星；没在划星星时触点吸在原处，手移开也不会蹭到别的
     const snap=aid('snap')&&(playing||game.feel.o.snap===1),strike=snap&&!st.snap;st.snap=snap; // 没开始时 A、侧键另有用处，只有扳机能试打
     const tap=()=>{
       const tk=id+'t';if(s.hand)return;
       if(strike&&st.proj&&game.target){
         if(st[id]&&ms-(st.landAt??-1e9)>SAME)game.lift(id);game.lift(tk);
         st.trig=game.target(st.proj.x,st.proj.y);st.trigAt=ms;react(s,game.put(tk,st.trig),0,st.trig,true);
       }else if(snap&&st.trig){if(game.follows?.(tk)&&st.proj)st.trig={...st.proj,r:.2,moved:Math.hypot(st.proj.x-st.trig.x,st.proj.y-st.trig.y)};else st.trig.moved=0;react(s,game.put(tk,st.trig),0,st.trig,false);}
       else if(st.trig){game.lift(tk);st.trig=null;}
     };
     const ray=frame.getPose(s.targetRaySpace,ref),key=id+'ray';let aim=null;if(!free()||st.trig&&!snap)tap();
     if(ray){const o=world_(ray.transform.position),f=V().set(0,0,-1).applyQuaternion(new T.Quaternion().copy(ray.transform.orientation)).applyQuaternion(rig.quaternion);
       const a=fromWorld(o),b=fromWorld(o.clone().add(f)),u=a.d/(a.d-b.d);if(u>0&&a.d>.05){const x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u;if(Math.hypot(x,y)<1.62&&!st.near)aim={x,y};}} // 手柄已经伸到屏幕前就只算实际碰到的，免得扣着扳机多出一个触点
     // 先看射线有没有指着面板；正在拖动或捏着标题栏时不触发别的
     if(showing&&free()&&ray){const o=world_(ray.transform.position),f=V().set(0,0,-1).applyQuaternion(new T.Quaternion().copy(ray.transform.orientation)).applyQuaternion(rig.quaternion),h=st.drag?null:ui.ray(o,f);
       if(h||st.drag){if(h){const m=mine[TIPS.length];m.visible=!s.hand;m.position.copy(h.point);m.scale.setScalar(.012);if(click&&h.id){press(h.id);buzz=true;hold_(st,h.id);}else if(pressed&&st.hold&&!st.poke){if(h.id===st.hold)again(st);else st.hold=null;}}
         if(buzz)pulse(s);continue;}}
     if(free())tap();
     if(busy&&!free()&&ray&&!s.hand&&!st.proj){const o=world_(ray.transform.position),f=V().set(0,0,-1).applyQuaternion(new T.Quaternion().copy(ray.transform.orientation)).applyQuaternion(rig.quaternion),h=ui.ray(o,f);
       if(h){const m=mine[TIPS.length];m.visible=true;m.position.copy(h.point);m.scale.setScalar(.012);}keep(s.handedness+'r',h&&pressed?h.id:null);if(h){game.lift(key);continue;}}
     if(aim&&!s.hand){const m=mine[TIPS.length];m.visible=true;toWorld(aim.x,aim.y,.02,m.position);m.scale.setScalar(.016);}
     if(game.mode==='playing'){if(pressed&&aim&&!s.hand){react(s,game.put(key,{...aim,r:.05}),TIPS.length,aim,click);}else game.lift(key);}
     else if(free()&&aim&&pressed&&!s.hand){react(s,game.put(key,{...aim,r:.05}),TIPS.length,aim,click);
       if(game.armed()&&Math.hypot(aim.x,aim.y)<CENTER){st.rayc??=ms;press_=Math.max(press_,(ms-st.rayc)/HOLD);}else st.rayc=null;}
     else if(st.rayOn)game.lift(key);
     st.rayOn=pressed&&!!aim;if(!st.rayOn)st.rayc=null;
     if(buzz)pulse(s);
   }
   for(const [s] of states)if(!sources.includes(s)){const id=s.handedness+(s.hand?'h':'c');if(s.hand)TIPS.forEach((_,i)=>game.lift(id+i));else game.lift(id);game.lift(id+'t');game.lift(id+'ray');states.delete(s);}
   if(busy&&!free()){ // 按住的进度下一帧画出来
     let quit=null;for(const [k,h] of holds){if(ms-h.seen>GRACE){holds.delete(k);continue;}const p=(h.seen-h.since)/QUIT;if(p>0&&(!quit||p>quit.p))quit={id:h.id,p,key:k.endsWith('b')};}
     quitShown=quit?{id:quit.id,p:Math.min(1,Math.round(quit.p*20)/20)}:{id:'',p:0};game.refresh(quitShown.p>.12?quitShown.p:0,game.mode==='loading'?'按住退出':'按住暂停');
     if(quit?.p>=1){quitShown={id:'',p:0};game.refresh(0);const key=quit.key;if(game.mode==='playing')game.pause();else game.exit();if(key)bring();}
   }
   if(free()){game.refresh(press_>.12?Math.min(1,press_):0);if(press_>=1){for(const st of states.values())for(const n in st)if(n.endsWith('c')&&typeof st[n]==='number')st[n]=null;if(game.mode==='paused')game.resume();else go();}}
 }
 return update;
}
