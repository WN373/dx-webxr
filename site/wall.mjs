import * as T from 'three';
import {adjuster} from './adjust.mjs';
import {keyGeometry} from './cabinet.mjs';
import {history} from './scores.mjs';
import {scoreBoard} from './board.mjs';
import {FEEL,RANGE,CUES,TRIALS,GLOWS,offsetText} from './feel.mjs';
import {wallLearning} from './wall-learning.mjs';
const V=(...args)=>new T.Vector3(...args),up=V(0,1,0),R=.292*.9;
const joints=['index-finger-tip','middle-finger-tip','ring-finger-tip','pinky-finger-tip','thumb-tip'];
// Use the scanned wall for orientation only. The player's fingertips define the contact depth.
export function locate(a,b,eye,frame,ref,manual=false){
 const center=a.clone().lerp(b,.5),right=b.clone().sub(a),toward=eye.clone().sub(center);
 if(Math.abs(right.y)>.085)return;
 right.y=0;
 if(right.length()<.28||right.length()>.65)return;
 const normal=right.normalize().cross(up);
 if(normal.dot(toward)<.25||normal.dot(toward)>.85||normal.dot(toward.normalize())<.68)return;
 let best=.04,matched=false,scanned=false;
 let planes;
 try{planes=manual?null:frame.detectedPlanes;}catch{planes=null;}
 for(const plane of planes??[]){
   if(plane.orientation!=='vertical'||(plane.semanticLabel&&plane.semanticLabel!=='wall'))continue;
   let pose;try{pose=frame.getPose(plane.planeSpace,ref);}catch{continue;}if(!pose)continue;
   if(plane.polygon?.length<3)continue;
   scanned=true;
   const q=new T.Quaternion().copy(pose.transform.orientation),n=up.clone().applyQuaternion(q);
   if(n.dot(normal)<0)n.negate();
   if(n.dot(normal)<.985)continue;
   const p=center.clone().sub(pose.transform.position).applyQuaternion(q.invert());
   if(Math.abs(p.y)>=best||[a,b].some(t=>Math.abs(t.clone().sub(pose.transform.position).dot(n))>.04))continue;
   const poly=Array.from(plane.polygon);
   if(['x','z'].some(k=>p[k]-.39<Math.min(...poly.map(v=>v[k]))||p[k]+.39>Math.max(...poly.map(v=>v[k]))))continue;
   best=Math.abs(p.y);matched=true;n.y=0;normal.copy(n.normalize());
 }
 if(scanned&&!matched)return;
 return {center,rotation:new T.Quaternion().setFromAxisAngle(up,Math.atan2(normal.x,normal.z)),matched};
}
export function wallMode(game,cab,menu){
 const scene=new T.Scene(),board=new T.Group(),face=new T.Group(),guide=new T.Group(),ui=adjuster();
 const scores=scoreBoard();board.add(scores.mesh);
 scene.add(board,new T.HemisphereLight(0xffffff,0xb5c5ff,2.4));board.add(face,guide,ui.group);
 const mesh=(parent,geometry,mat,z=0)=>{const m=new T.Mesh(geometry,mat);parent.add(m);m.position.z=z;return m;};
 const solid=color=>new T.MeshBasicMaterial({color});
 mesh(face,new T.CircleGeometry(.39,96),solid(0x172052),-.004);
 mesh(face,new T.CircleGeometry(.292,96),new T.MeshBasicMaterial({map:cab.scr.tex}));
 mesh(face,new T.RingGeometry(.292,.296,96),solid(0x88f8ff));
 const shape=keyGeometry(.303,.384,.212,.001,.004,.0003);
 // 按键的灯跟着你坐的那边，换过机位后要重新接上
 const keys=cab.pads.map((mat,i)=>{const key=mesh(face,shape,mat,-.001);key.rotation.z=-(i+.5)*Math.PI/4;return key;});
 mesh(guide,new T.RingGeometry(.38,.385,96),solid(0x74ffda));
 mesh(guide,new T.RingGeometry(.034,.043,48),solid(0xffd05a));
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=180;
 const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const banner=mesh(scene,new T.PlaneGeometry(.56,.098),new T.MeshBasicMaterial({map:texture,transparent:true,depthTest:false}));banner.renderOrder=50;
 let previous='';
 function message(view,title,detail,progress=0){
   banner.visible=true;banner.quaternion.copy(view.transform.orientation);
   banner.position.set(0,.127,-.56).applyQuaternion(banner.quaternion).add(view.transform.position);
   const k=title+detail+Math.round(progress*50);if(previous===k)return;previous=k;
   ctx.clearRect(0,0,1024,180);ctx.fillStyle='#172052ed';ctx.beginPath();ctx.roundRect(0,0,1024,180,32);ctx.fill();
   ctx.textAlign='center';ctx.fillStyle='#fffdf2';ctx.font='bold 48px sans-serif';ctx.fillText(title,512,67,964);
   ctx.fillStyle='#94ffe3';ctx.font='bold 36px sans-serif';ctx.fillText(detail,512,130,970);
   ctx.fillStyle='#ffd05a';ctx.fillRect(32,158,960*Math.min(1,progress),9);texture.needsUpdate=true;
 }
 const dots=Array.from({length:10},(_,i)=>mesh(scene,new T.SphereGeometry(.009,10,7),solid(i<5?0x64ffda:0xff72cb)));
 let manual=false,pinching='',pinchAt=0,switched=false;
 let phase,anchor,serial=0,ref,first,second,started,confirm,until,missing,lost,match,depth=.012,release=.006,tab='play',hover,wasMode,reason='',waitHands=false;
 const states=new Map();
 let learning=null,round=null;
 const leftWrist=V(),rightWrist=V();
 function wrist(frame,hand,out){
   const joint=hand?.get('wrist');
   if(!joint)return null;
   try{
     const pose=frame.getJointPose(joint,ref);
     return pose?board.worldToLocal(out.copy(pose.transform.position)):null;
   }catch{return null;}
 }
 function syncLearning(){
   if(wasMode!==game.mode&&game.mode!=='result'&&game.mode!=='paused')game.setPerf?.('');
   // A new results object is allocated for every start, including a restart
   // that enters and leaves loading between two XR frames. Resume keeps it.
   if(game.mode==='playing'&&!game.tuning&&game.feel.o.wallLearn===1){
     const id=game.results?.()??game;
     if(round!==id||!learning){
       round=id;learning=wallLearning();
     }
     return;
   }
   if(learning&&(game.mode==='paused'||game.mode==='result')){
     if(wasMode!==game.mode){learning.gap();game.setPerf?.(learning.report());}
     if(game.mode==='paused')return;
   }
   round=learning=null;
 }
 function clear(){for(const id of states.keys())game.lift(id);states.clear();hover=null;}
 function reset(note=''){
   learning?.recalibrate();
   pinching='';switched=false;serial++;anchor?.delete();anchor=null;clear();phase=0;board.visible=scores.mesh.visible=false;banner.visible=false;
   dots.forEach(d=>d.visible=false);first=second=started=confirm=missing=lost=0;reason=note;tab='play';waitHands=false;
 }
 function interrupt(){learning?.gap();if(game.mode==='loading')game.exit();else game.pause();}
 function restart(){interrupt();reset('请重新定位');}
 function stop(){round=learning=null;game.setPerf?.('');ref?.removeEventListener?.('reset',restart);ref=null;reset();}
 function pin(frame){
   const stamp=serial;
   if(!frame.createAnchor||!globalThis.XRRigidTransform)return;
   try{frame.createAnchor(new XRRigidTransform({x:board.position.x,y:board.position.y,z:board.position.z},board.quaternion),ref).then(a=>{
     if(stamp===serial)anchor=a;else a.delete();
   }).catch(()=>{});}catch{}
 }
 const pages={timing:['sound','judge','guideShift'],audio:['music','normal','perfect','guide','cueKey','cuePad'],touch:['cueStyle','trial','glow']};
 const labels={music:'音乐',normal:'普通击中',perfect:'PERFECT',guide:'正解音',cueKey:'外圈触碰',cuePad:'屏幕触碰',sound:'声音延迟',judge:'判定延迟',guideShift:'正解音偏移'};
 function paintMenu(ms,gap){
   const m=menu.get(),paused=game.mode==='paused',playing=game.mode==='playing',busy=playing||game.mode==='loading';
   const btn=(id,t,on=false)=>({id,t,on,size:28}),label=t=>btn('',t);
   let extra=[],tabs=[],rows=[],title='贴墙 · 单人';
   const show=tab==='logs'&&!paused&&!busy;
   scores.mesh.visible=show;ui.group.visible=face.visible=!show;
   if(show)return;
   if(busy){ui.draw({mini:true,keys:false,hold:hover?.id,p:hover?Math.min(1,(ms-hover.at)/750):0},ms);return;}
   if(paused){title='已暂停';extra=[[btn('resume',game.counting?'马上继续…':'继续',true)],[btn('again','重新开始')],[btn('quit',game.tuning?'退出校准':'退出并保留记录')],...game.tuning?[]:[[btn('discard','忽略本局并退出')]]];}
   else{
     const o=game.feel.o;
     tabs=[['play','选歌'],['setup','贴墙'],['timing','手感'],['audio','声音'],['touch','触碰'],['logs','成绩']].map(([id,name])=>btn(id,name,id===tab));
     if(tab==='timing'||tab==='audio'){
       rows=pages[tab].map(k=>({id:'opt:'+k,name:labels[k],a:'−',b:'＋',value:tab==='timing'?offsetText(o[k]):Math.round(o[k]*100)+'%'}));
       if(tab==='timing')extra.push(
         [btn('tune','校正延迟'),...(game.drift()?[btn('apply','应用校正')]:[])],
         [btn('defaultSpeed','恢复流速 6.00',o.speed==null)],
         [label('贴墙补偿'),btn('choice:wallLearn:0','关闭',!o.wallLearn),btn('choice:wallLearn:1','仅学习',o.wallLearn===1)],
         [label('实验功能 · 仅本局试算，不改判定')]);
       extra.push([btn('defaults','恢复本页默认值')]);
     }else if(tab==='touch'){
       for(const [k,items] of [['cueStyle',CUES],['trial',TRIALS],['glow',GLOWS]]){
         extra.push([label({cueStyle:'触碰音色',trial:'试打反馈',glow:'打击特效'}[k])],items.map((v,i)=>btn('choice:'+k+':'+i,v,o[k]===i)));
       }
       extra.push([btn('defaults','恢复本页默认值')]);
     }else if(tab==='setup'){
       extra=[[label((match?'识别到墙面':'手动定位')+(anchor?' · 空间锚点':' · 本次空间'))],[label('食指距判定面 '+gap)],[btn('less','−'),label('提前 '+Math.round(depth*1000)+' mm'),btn('more','＋')],[btn('lower','−'),label('释放 '+Math.round((depth+release)*1000)+' mm'),btn('higher','＋')],[label('连打漏触减小释放值 · 抖动误触增大')],[btn('depthDefault','恢复默认距离')],[btn('tune','校正延迟'),...(game.drift()?[btn('apply','应用校正')]:[])],[btn('reset','扫描定位',!manual),btn('manual','手动定位',manual)]];
     }else if(m){
       extra=[[btn('prev','上一首'),btn('next','下一首')],[label(m.tracks[m.track])],[btn('easier','上一谱'),label(m.diffs[m.diff]),btn('harder','下一谱')],[btn('slower','−'),label('流速 '+game.speed()),btn('faster','＋')],[btn(m.loadFailed||m.busy?'':'start',m.loadFailed?'换一张谱面':m.busy?'准备中…':'开始单人游玩',true)],[...(m.bga==null?[]:[btn('bga',m.bga?'背景视频 开':'背景视频 关',m.bga)]),btn('import','导入谱包')]];
     }
   }
   ui.draw({open:true,plain:true,title,tabs,rows,extra},ms);
 }
 function press(id){
   const m=menu.get();
   if(id.startsWith('list:')){if(id==='list:close')tab='play';else scores.press(id.slice(5));return;}
   if(['play','setup','timing','audio','touch','logs'].includes(id)){
     tab=id;if(tab==='logs'){clear();scores.open(history());}return;
   }
   if(id==='depthDefault'){depth=.012;release=.006;return;}
   if(id==='lower'||id==='higher'){release=Math.min(.034,Math.max(.004,release+(id==='lower'?-.001:.001)));return;}
   if(id==='bga'||id==='import'){menu.pick(id);return;}
   if(id==='defaultSpeed'){game.feel.set({speed:null});return;}
   if(id==='defaults'){
     const keys=tab==='timing'?[...pages.timing,'wallLearn']:pages[tab];
     game.feel.set(Object.fromEntries(keys.map(k=>[k,FEEL[k]])));return;
   }
   if(id.startsWith('opt:')||id.startsWith('choice:')){
     const [,key,n]=id.split(':'),k=n==null?key.slice(0,-1):key;
     game.feel.set({[k]:n==null?game.feel.o[k]+(key.endsWith('+')?1:-1)*RANGE[k][2]:+n});
     if(['normal','perfect','cueKey','cuePad','guide'].includes(k))game.sample(k);
     if(k==='cueStyle'){game.sample('cueKey');setTimeout(()=>game.sample('cuePad'),250);}
     return;
   }
   if(id==='reset'||id==='manual'){game.exit();manual=id==='manual';reset();return;}
   if(id==='less'||id==='more')depth=Math.max(.002,Math.min(.034,depth+(id==='more'?.002:-.002)));
   if(id==='slower'||id==='faster')game.feel.set({speed:Math.max(3,Math.min(9,game.speed()+(id==='faster'?.25:-.25)))});
   if(id==='apply'){game.correct();tab='play';}
   if(id==='quit')game.exit();
   if(id==='discard'&&game.mode==='paused')game.exit('discard');
   if(id==='resume')game.resume();
   if(id==='again'||id==='tune'||id==='start')game.start(id==='tune'||id==='again'&&game.tuning?'tune':undefined);
   if(['prev','next','easier','harder'].includes(id)){
     const song=id==='prev'||id==='next',n=song?m.tracks.length:m.diffs.length;
     game.exit();menu.pick(song?'track':'diff',((song?m.track:m.diff)+n+(id==='prev'||id==='easier'?-1:1))%n);
   }
 }
 function update(ms,frame,space){
   if(ref!==space){stop();ref=space;ref.addEventListener?.('reset',restart);}
   const view=frame.getViewerPose(ref);
   if(!view||frame.session.visibilityState==='hidden'){
     interrupt();clear();board.visible=banner.visible=false;dots.forEach(d=>d.visible=false);
     if(phase!==2)reset();return;
   }
   banner.visible=false;board.visible=phase!==0;
   const hands=new Map(),eye=V().copy(view.transform.position);
   for(const source of frame.session.inputSources)if(source.hand)hands.set(source.handedness,source.hand);
   const tips=dots.map((dot,i)=>{
     const j=hands.get(i<5?'left':'right')?.get(joints[i%5]),pose=j&&frame.getJointPose(j,ref);
     dot.visible=!!pose;if(!pose)return null;
     dot.scale.setScalar(1);dot.position.copy(pose.transform.position);return dot.position.clone();
   });
   const a=tips[0],b=tips[5];
   // Require a deliberate switch before accepting an unverified surface.
   const fitAt=(a,b)=>{
     const fit=locate(a,b,eye,frame,ref,manual);
     return manual||fit?.matched?fit:null;
   };
   if(phase===0){
     const pinch=a&&tips[4]&&a.distanceTo(tips[4])<.025?'left':b&&tips[9]&&b.distanceTo(tips[9])<.025?'right':'';
     if(pinch){
       first=second=null;
       if(pinch!==pinching){pinching=pinch;pinchAt=ms;}
       if(!switched&&ms-pinchAt>=1000){manual=!manual;switched=true;reason='';}
       message(view,switched?(manual?'已切换到手动定位':'已切换到扫描定位'):'保持捏合 · 切换到'+(manual?'扫描定位':'手动定位'),
         switched?'松开手指，再用双手食指轻触空墙':'松开可取消',switched?1:(ms-pinchAt)/1000);
       return;
     }
     pinching='';switched=false;
     const candidate=a&&b&&fitAt(a,b);
     if(!candidate||!first||first.distanceTo(a)>.026||second.distanceTo(b)>.026){
       started=ms;first=candidate?a:null;second=candidate?b:null;
     }
     if(candidate){
       first.lerp(a,.09);second.lerp(b,.09);
       const fit=fitAt(first,second)||candidate;
       board.position.copy(fit.center);board.quaternion.copy(fit.rotation);match=fit.matched;
       board.visible=guide.visible=true;face.visible=ui.group.visible=false;
       if(ms-started>=1100){phase=1;until=ms+10000;confirm=0;}
     }
     message(view,candidate?(match?'已识别墙面 · 保持轻触':'手动定位 · 请确认指尖贴墙'):
       (reason||(manual?'手动定位 · 请先确认空墙位置':'扫描定位 · 双手食指隔 40 厘米轻触墙面')),
       candidate?'保持双手食指同高，请勿用力拍打':manual?'双食指隔 40 厘米轻触墙面 · 捏合 1 秒切回扫描':'未匹配？拇指与食指捏合 1 秒切到手动定位',candidate?(ms-started)/1100:0);
     return;
   }
   if(phase===1){
     const verified=fitAt(first,second);
     if(!verified){reset('定位失效 · 请重新轻触墙面');return;}
     const point=[a,b].filter(Boolean).map(p=>board.worldToLocal(p.clone())).find(p=>Math.hypot(p.x,p.y)<.06&&Math.abs(p.z)<.03);
     if(!point)confirm=0;else confirm||=ms;
     message(view,manual?'手动定位 · 请轻触墙上圆心半秒':'用一根食指轻触圆心，停留半秒',manual?'未验证墙面 · 确认圆环内平整无障碍再触碰':'确认圆环内没有障碍物 · 不合适就移开双手等待重置',confirm?(ms-confirm)/500:0);
     if(confirm&&ms-confirm>=500){
       board.translateZ(point.z/3);phase=2;pin(frame);waitHands=true;
       guide.visible=false;face.visible=ui.group.visible=true;ui.group.position.set(.51,0,.125);ui.group.rotation.y=-.7;
       wasMode='';clear();until=ms+800;
     }else if(ms>until)reset();
     return;
   }
   if(anchor){
     let pose;try{pose=frame.getPose(anchor.anchorSpace,ref);}catch{}
     if(!pose||board.position.distanceTo(pose.transform.position)>.05||board.quaternion.angleTo(new T.Quaternion().copy(pose.transform.orientation))>.08){
       interrupt();clear();board.visible=false;lost||=ms;message(view,'定位中断 · 已停止判定','请移开双手，等待重新定位');
       if(ms-lost>850)restart();return;
     }
     lost=0;board.position.copy(pose.transform.position);board.quaternion.copy(pose.transform.orientation);
   }
   const local=tips.map(p=>p&&board.worldToLocal(p.clone()));
   syncLearning();
   if(!a&&!b){missing||=ms;if(ms-missing>400){interrupt();clear();if(game.mode==='paused')paintMenu(ms,'—');message(view,'未追踪到双手','请放下手柄，将手移回视野');return;}}else missing=0;
   if(wasMode!==game.mode){clear();wasMode=game.mode;if(game.mode==='paused')tab='play';if(game.mode==='result')tab=game.tuning?'setup':'play';}
   const nearest=[local[0],local[5]].filter(Boolean).sort((p,q)=>Math.abs(p.z)-Math.abs(q.z))[0];
   paintMenu(ms,nearest?Math.round(100*nearest.z)+' cm':'—');
   if(waitHands){
     if(ms>until&&local.every(p=>!p||p.z>.055||Math.hypot(p.x,p.y)>.41))waitHands=false;
     else message(view,'定位完成 · 抬手离开墙面','先轻触试打，再按住圆心开始');
     return;
   }
   const busy=game.mode==='playing'||game.mode==='loading';
   let over=null,progress=0;
   for(let i=0;i<10;i++){
     const id=(i<5?'left':'right')+'h'+i%5,p=local[i],old=states.get(id);
     if(!p){
       if(busy&&old?.on&&ms-old.ms<=65){old.gap=true;continue;}
       if(old?.on)game.lift(id);states.delete(id);continue;
     }
     if(old?.gap&&ms-old.ms>65){game.lift(id);old.on=false;}
     const listing=scores.mesh.visible,u=listing?scores.hit(p):ui.at(tips[i]),hit=listing?u.id:ui.pick(u);
     if(i%5===0&&hit&&u.z<.014&&u.z>-.055&&(old?.ready||hover?.id===hit))over=hit;
     const ready=u.z>.03||old?.ready&&u.z>-.055;
     const gap=ms-(old?.ms??ms),r=Math.hypot(p.x,p.y);
     const limit=depth+(old?.on?(game.gliding(id)?.034:release):0);
     const on=!listing&&r<.41&&p.z<=limit&&p.z>-.055;
     const lifted=game.mode!=='paused'||old?.lifted||p.z>depth+release+.01||r>.12;
     const state={ms,on,z:p.z,ready,lifted};states.set(id,state);
     if(!on){if(old?.on)game.lift(id);continue;}
     const ago=!old?.on&&old?.z>depth&&gap<65?gap*.001*(depth-p.z)/(old.z-p.z):0;
     game.put(id,{x:p.x/R,y:p.y/R,r:.011/R,ago});
     dots[i].position.copy(board.localToWorld(V(p.x,p.y,.009)));dots[i].scale.setScalar(1.5);
     if(!busy&&lifted&&r<.083&&game.armed()&&(tab==='play'||game.mode==='paused')){
       state.hold=old?.hold||ms;progress=Math.max(progress,(ms-state.hold)/900);
     }
   }
   if(over&&hover?.id===over&&hover.fired&&over.startsWith('opt:')&&ms>=hover.next){press(over);hover.next=ms+140;}
   if(!over)hover=null;
   else if(!hover||hover.id!==over)hover={id:over,at:ms};
   else if(!hover.fired&&ms-hover.at>=(busy?750:55)){
     hover.fired=true;hover.next=ms+500;
     if(busy){if(game.mode==='playing')game.pause();else game.exit();}else press(over);
     for(const s of states.values())s.ready=false;
     return;
   }
   if(!busy&&tab==='play'){
     game.refresh(Math.min(1,progress));
     if(progress>=1){if(game.mode==='paused')game.resume();else if(!menu.get()?.loadFailed&&!menu.get()?.busy)game.start();clear();}
   }
   // Run after the real input path. Include both extra XR lookups in the cost.
   if(learning&&game.mode==='playing'){
     const before=performance.now();
     learning.observe(ms,local,wrist(frame,hands.get('left'),leftWrist),wrist(frame,hands.get('right'),rightWrist));
     learning.timing(performance.now()-before);
   }
 }
 reset();
 return {scene,update,stop,begin(byHand=false){stop();keys.forEach((key,i)=>{key.material=cab.pads[i];});manual=byHand;}};
}
