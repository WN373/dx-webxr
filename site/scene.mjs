// 3D 场景：游戏厅、机台、相机和进出 VR。圆屏上画什么由 play.mjs 决定，这里只管把它摆出来
import {player} from './play.mjs';
import {wallMode} from './wall.mjs';
import {environment} from './passthrough.mjs';
import {effects} from './fx.mjs';
import {machine,CAB,onPanel} from './cabinet.mjs';
import {room} from './room.mjs';
import {bake} from './bake.mjs';
import {plain} from './plain.mjs';
import * as T from 'three';
import {OrbitControls} from './vendor/controls/OrbitControls.js';
import {SoftwareRenderer} from './software.mjs';
const V=(x,y,z)=>new T.Vector3(x,y,z);
let lite=false;
function standard(c,r=.52,m=.12,e=0){return new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,emissive:c,emissiveIntensity:e})}
const basic=c=>new T.MeshBasicMaterial({color:c});
function mesh(g,m,s,x=0,y=0,z=0){const a=new T.Mesh(g,m);a.position.set(x,y,z);s.add(a);return a}
function box(s,m,w,h,d,x,y,z){return mesh(new T.BoxGeometry(w,h,d),m,s,x,y,z)}
function ring(s,m,r,w,x,y,z){return mesh(new T.TorusGeometry(r,w,lite?5:12,lite?30:80),m,s,x,y,z)}
function rounded(w,h,d,r){const g=new T.Shape(),x=-w/2,y=-h/2;g.moveTo(x+r,y);g.lineTo(x+w-r,y);g.quadraticCurveTo(x+w,y,x+w,y+r);g.lineTo(x+w,y+h-r);g.quadraticCurveTo(x+w,y+h,x+w-r,y+h);g.lineTo(x+r,y+h);g.quadraticCurveTo(x,y+h,x,y+h-r);g.lineTo(x,y+r);g.quadraticCurveTo(x,y,x+r,y);const geo=new T.ExtrudeGeometry(g,{depth:d,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:lite?1:2,curveSegments:lite?2:5});geo.translate(0,0,-d*.5);return geo}
function panel(s,m,w,h,d,r,x,y,z){return mesh(rounded(w,h,d,r),m,s,x,y,z)}
function sphere(s,m,r,x,y,z){return mesh(new T.SphereGeometry(r,lite?10:18,lite?7:12),m,s,x,y,z)}
function sign(s,lines,w,h,x,y,z,p={}){const c=document.createElement('canvas');c.width=768;c.height=256;const g=c.getContext('2d');g.fillStyle=p.bg??'#2c1d45';g.fillRect(0,0,768,256);g.strokeStyle=p.line??'#ceabf4';g.lineWidth=5;g.strokeRect(10,10,748,236);g.textAlign='center';g.textBaseline='middle';g.fillStyle=p.fg??'#f5dafa';g.font='900 75px monospace';g.fillText(lines[0],384,105,676);g.font='600 25px monospace';g.fillText(lines[1],384,182,640);let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),s,x,y,z)}
function ground(scene){
 const hall=new T.Group();scene.add(hall); // 游戏厅：地面、展台和前后的墙，透视时整个不画
 const floor=mesh(new T.PlaneGeometry(200,200),standard(0x4b5fd6,.9,.02),hall);floor.rotation.x=-Math.PI/2;
 const tiles=new T.GridHelper(28,28,0x93a5ff,0x93a5ff);tiles.position.y=.006;tiles.material.transparent=true;tiles.material.opacity=.35;hall.add(tiles);
 mesh(new T.CylinderGeometry(2.35,2.42,.10,72),standard(0xf3f0ff,.6,.05),hall,.75,.06,.80);
 const halo=ring(hall,basic(0xffd05a),2.36,.022,.75,.115,.80);halo.rotation.x=-Math.PI/2;
 // 机台后墙：蓝宝石底、奶油色条纹、金色灯带。
 const back=new T.Group();hall.add(back);
 box(back,standard(0x3d50c8,.85,.03),18,6,.18,0,3,-3.77);
 for(let x=-8;x<=8;x+=1.6)box(back,standard(x%3.2?0x5468dd:0x6b80ee,.8,.03),.8,6,.05,x,3,-3.66);
 box(back,basic(0xffd05a),18,.05,.04,0,.86,-3.6);box(back,basic(0xfffdf2),18,.5,.05,0,.45,-3.62);
 sign(back,['DX-WEBXR','PLAY IN YOUR BROWSER'],2.5,.83,-2.5,3.0,-3.52,{bg:'#fffdf2',line:'#ffd05a',fg:'#26308a'});
 // 站在机台前回头能看到的对面：一排亮着的游戏机和灯串。
 const front=new T.Group();front.position.z=6.9;hall.add(front);
 box(front,standard(0x4458d2,.85,.03),20,7,.2,0,3.5,.9);
 const hues=[0xff8fc4,0xffd05a,0x86e6ff,0xc6a8ff,0xa9f0c4];
 for(let i=-4;i<=4;i++){
   const m=new T.Group();m.position.set(i*1.55,0,0);m.rotation.y=Math.PI-i*.05;front.add(m);const hue=hues[(i+5)%5];
   panel(m,standard(0x3446bd,.7,.03),1.12,2.3,.7,.12,0,1.2,0);
   mesh(new T.CircleGeometry(.43,36),basic(0x1c2670),m,0,1.42,.40);ring(m,basic(hue),.45,.035,0,1.42,.40);
   mesh(new T.CircleGeometry(.13,20),basic(hue),m,0,1.42,.41);panel(m,basic(hue),.92,.20,.05,.06,0,2.13,.38);
 }
 const bulbs=new T.Group();front.add(bulbs);
 for(let i=0;i<26;i++){const x=-7.5+i*.6;sphere(bulbs,basic(hues[i%5]),.055,x,3.5-.32*Math.sin(((i%6)/6)*Math.PI),-.1);}
 return {hall,back,front,bulbs};
}
function graphic(w,h,paint){const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return new T.MeshBasicMaterial({map,side:T.DoubleSide});}
function rainbow(g,x,y,r,thick){
 const colors=['#ee786f','#ffc260','#f6e683','#a5d883','#7dd7e5','#a2a5ef'];
 colors.forEach((c,i)=>{g.beginPath();g.arc(x,y,r-i*thick,Math.PI,2*Math.PI);g.strokeStyle=c;g.lineWidth=thick+1;g.stroke()});
}
function art(g,w,h,label){
 const gg=g.createLinearGradient(0,0,w,h);gg.addColorStop(0,'#a8d8f5');gg.addColorStop(1,'#baeee5');g.fillStyle=gg;g.fillRect(0,0,w,h);
 rainbow(g,.13*w,1.13*h,h*.92,h*.074);rainbow(g,.84*w,1.37*h,h*1.05,h*.072);
 for(let i=0;i<16;i++){const x=i*w/15,y=h*(.78+.055*Math.cos(i*2));g.fillStyle=i%2?'#f4fcff':'#e6f9fc';g.beginPath();g.ellipse(x,y,26+i%3*5,14+i%5*2,0,0,7);g.fill()}
 g.fillStyle='#1e6682';g.textAlign='center';g.textBaseline='middle';g.font='bold '+Math.round(h*.30)+'px system-ui';g.fillText(label,w*.52,h*.42);
}
export function createScene(host,loading,hooks){
 const world=new T.Scene();world.background=new T.Color(0x5367dc);world.fog=new T.FogExp2(0x5367dc,.042);
 let renderer;try{renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})}catch{renderer=new SoftwareRenderer();lite=true;}host.dataset.backend=lite?'cpu':'webgl';renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NoToneMapping;host.append(renderer.domElement);
 renderer.domElement.setAttribute('aria-label','可旋转的 3D 双人圆屏机台');
 world.add(new T.HemisphereLight(0xffffff,0xa7b0f5,1.75));
 for(const [pos,color,power] of [[[1.5,5,3],0xfff3e0,1.15],[[-3,2.5,-1],0xbfe6ff,.45],[[2,3.2,-2.5],0xfff0e4,1.05]]){const l=new T.DirectionalLight(color,power);l.position.set(...pos);world.add(l)}
 const place=ground(world),cab=machine(world,{renderer,lite}),MID=CAB.gap/2,fx=effects(world);
 if(!lite){ // 不动的零件合并起来画；按键灯和圆屏要单独变，留着
   const {front,back,bulbs}=place;front.remove(bulbs);bake(front);front.add(bulbs);bake(bulbs);bake(back);bake(cab.s,new Set([...cab.parts,...cab.sheen.map(o=>o.material)]));
 }
 const glow=new T.PointLight(0xffe0a0,.7,2.6,1.6);glow.position.set(0,CAB.y-.05,CAB.z+.16);world.add(glow);
 { // 机台脚下的影子，画成一张透明贴图，手机上也不费劲
   const texture=document.createElement('canvas');texture.width=128;texture.height=128;const c=texture.getContext('2d'),g=c.createRadialGradient(64,64,10,64,64,62);g.addColorStop(0,'#1b257590');g.addColorStop(1,'#1b257500');c.fillStyle=g;c.fillRect(0,0,128,128);
   const a=mesh(new T.PlaneGeometry(3.4,1.3),new T.MeshBasicMaterial({map:new T.CanvasTexture(texture),transparent:true,depthWrite:false}),world,MID,.125,-.05);a.rotation.x=-Math.PI/2;
 }
 const camera=new T.PerspectiveCamera(37,1,.05,54);
 const spectator=new T.Group();world.add(spectator);spectator.add(camera);
 const xr=lite?null:renderer.xr;
 if(xr){xr.enabled=true;xr.setReferenceSpaceType('local-floor');xr.setFramebufferScaleFactor(.85);}
 const menu={get:()=>null,pick(){}}; // 选歌菜单由页面提供
 let onCycle=()=>{},onSelect=()=>{},beforeXR=null,dirty=true,seat=0,onSeat=()=>{};
 // 坐哪边：0 是左边的 1P，1 是右边的 2P
 function setSeat(i){seat=i?1:0;cab.setSeat(seat);glow.position.x=seat*CAB.gap;dirty=true;onSeat(seat);}
 const HIT={0:[0xffe27a,1.5],1:[0xffb74a,1.2],3:[0xff7fb8,.8],6:[0x8df0a8,.5]}; // 特效强时，打中的地方冒粒子
 const game=player({scr:cab.scr,pads:cab.pads,...hooks,onHit(n,grade){if(!solo&&xr?.isPresenting&&game.feel.o.glow>1)fx.burst(...onPanel(n.at[0],n.at[1],.04,seat).toArray(),HIT[grade][0],HIT[grade][1]*(n.isBreak?1.7:1));}});
 // env 管背景：游戏厅、暗透视、全透视；wall 是贴墙模式，自己有一套场景
 const env=environment(world,place.hall);let startMixed=false,solo=false,wall=null,manualWall=false;
 const walk=xr&&room(xr,world,spectator,game,()=>onSelect(),k=>onCycle(k),menu,env,{get:()=>seat,set:setSeat});
 if(xr){
   xr.addEventListener('sessionstart',()=>{
     beforeXR={p:camera.position.clone(),q:camera.quaternion.clone()};
     orbit.enabled=false;camera.position.set(0,0,0);camera.quaternion.identity();
     env.start(xr.getSession(),startMixed);
     game.setSolo(solo);
     if(solo){
       wall??=wallMode(game,cab,menu);wall.begin(manualWall);
       spectator.scale.setScalar(1);spectator.position.set(0,0,0);spectator.quaternion.identity();spectator.updateMatrixWorld(true);
     }
     plain(world,true);for(const o of cab.sheen)o.visible=false;
     host.dataset.xr='immersive';
   });
   xr.addEventListener('sessionend',()=>{
     wall?.stop();solo=false;game.setSolo(false);env.end();plain(world,false);for(const o of cab.sheen)o.visible=true;
     spectator.position.set(0,0,0);spectator.rotation.y=0;spectator.scale.setScalar(1);orbit.enabled=true;
     if(beforeXR){camera.position.copy(beforeXR.p);camera.quaternion.copy(beforeXR.q);beforeXR=null;}
     delete host.dataset.xr;resize();orbit.update();
   });
 }
 const orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.enablePan=false;orbit.minDistance=2.75;orbit.maxDistance=12;orbit.minPolarAngle=.39;orbit.maxPolarAngle=1.48;
 let camId='front';const goal={x:.5,y:.5,zoom:1},cur={x:.5,y:.5,zoom:1};
 const VIEWS=()=>({front:[[.72,2.05,6.3],[.71,1.68,.4]],shot:[[-3.7,2.65,4.7],[.62,1.62,.40]],close:[[seat*CAB.gap,1.98,2.75],[seat*CAB.gap,1.60,.36]]});
 function view(mode){
   camId=mode;dirty=true;const scale=host.clientWidth<610&&mode!=='close'?1.37:1,[from,to]=VIEWS()[mode];
   orbit.target.set(...to);camera.position.set(...from).sub(orbit.target).multiplyScalar(scale).add(orbit.target);orbit.update();
 }
 // 把机台挪到画面的某个位置，给右边的盘面或选单让位
 function frameAt(x,y,zoom){Object.assign(goal,{x,y,zoom});dirty=true;}
 // 同上，但说的是你那块圆屏的中心放在哪
 function focus(x,y,zoom){
   camera.clearViewOffset();camera.zoom=1;camera.updateProjectionMatrix();camera.updateMatrixWorld();const p=onPanel(0,0,0,seat).project(camera);
   frameAt(x-p.x*zoom/2,y+p.y*zoom/2,zoom);lens(0);
 }
 function lens(k){
   const {clientWidth:w,clientHeight:h}=host;if(!w||!h)return;
   for(const id of ['x','y','zoom'])cur[id]+=(goal[id]-cur[id])*k;
   camera.fov=37;camera.aspect=w/h;camera.zoom=cur.zoom;camera.setViewOffset(w,h,(.5-cur.x)*w,(.5-cur.y)*h,w,h);
 }
 function resize(){if(xr?.isPresenting)return;const {clientWidth:w,clientHeight:h}=host;if(!w||!h)return;renderer.setSize(w,h,false);lens(1);dirty=true;}
 new ResizeObserver(resize).observe(host);resize();view(camId);
 const gaze=V(),eyeAt=V(),above=V(MID,3.15,.55);let last=0,version=-1; // above：提示气泡放在机台顶上
 // 没有显卡、靠处理器画的时候，画面没变就不重画
 function frame(now=0){
   const immersive=!!xr?.isPresenting;if(immersive&&solo){renderer.render(wall.scene,camera);return;}
   const moved=immersive?false:orbit.update(),dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
   const settling=!immersive&&['x','y','zoom'].some(id=>Math.abs(goal[id]-cur[id])>.0005),fresh=cab.scr.tex.version!==version;
   if(lite&&!dirty&&!moved&&!settling&&!fresh)return;
   const redraw=dirty||fresh;dirty=false;version=cab.scr.tex.version;if(!immersive)lens(1-Math.exp(-6*dt));
   camera.getWorldPosition(eyeAt);camera.getWorldDirection(gaze);
   place.back.visible=immersive||eyeAt.z>-3.4;place.front.visible=immersive?gaze.z>-.5:eyeAt.z<4;place.bulbs.visible=!immersive; // VR 里面朝机台时，身后的背景完全看不到，不画
   fx.update(dt,above,immersive);renderer.render(world,camera,redraw);
 }
 // 待机和结算的画面是静止的，有变化时才重画（见 play.mjs 的 refresh）
 const step=()=>{if(game.mode!=='idle'&&game.mode!=='result')game.paint();};
 function loop(tick){
   if(xr)renderer.setAnimationLoop((ms,frame)=>{if(frame){if(solo)wall.update(ms,frame,xr.getReferenceSpace());else walk(ms,frame);}step();tick(ms);});
   else requestAnimationFrame(function next(t){step();tick(t);requestAnimationFrame(next);});
 }
 loading.hidden=true;
 return {loop,xr,game,enterXR(session,mixed,isWall=false,manual=false){manualWall=manual;solo=isWall;startMixed=mixed;return xr.setSession(session);},redraw(){dirty=true;},discCanvas:cab.scr.c,frame,frameAt,focus,view,setSeat,get seat(){return seat;},onSeat(fn){onSeat=fn;},say:fx.say,setMenu(m){Object.assign(menu,m);},onXRSelect(fn,cycle){onSelect=fn;onCycle=cycle;}};
}
