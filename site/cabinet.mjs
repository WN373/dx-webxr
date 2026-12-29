// 双人圆屏机台：外形和尺寸参考公开的实机照片，全部用代码重画，不含官方标识。单位是米，再整体放大 S 倍进场景。
// 左边是 1P（player 0），右边是 2P（player 1）。打歌的画面只有一份，坐哪边就贴到哪边的圆屏上，见 setSeat。
import * as T from 'three';
export const CAB={S:1.43,tilt:.20,y:1.592,z:.364,gap:.996*1.43,disc:.292*1.43,judge:.292*.9*1.43,button:1.30};
const TAU=Math.PI*2,sin=Math.sin(CAB.tilt),cos=Math.cos(CAB.tilt);
// 盘面坐标（判定圈半径为 1，y 向上，d 为离屏距离）到世界坐标。
export function onPanel(x,y,d=0,player=0,out=new T.Vector3()){
  const r=CAB.judge;return out.set(player*CAB.gap+x*r,CAB.y+y*r*cos+d*sin,CAB.z-y*r*sin+d*cos);
}
export function toPanel(p,player=0){
  const x=p.x-player*CAB.gap,y=p.y-CAB.y,z=p.z-CAB.z;return {x:x/CAB.judge,y:(y*cos-z*sin)/CAB.judge,d:y*sin+z*cos};
}
export function keyGeometry(r1,r2,half,depth,round=.006,bevel=.003){
  const s=new T.Shape(),k1=round/r1,k2=round/r2,p=(r,a)=>[Math.sin(a)*r,Math.cos(a)*r],n=10;
  s.moveTo(...p(r2,-half+k2));for(let i=1;i<=n;i++)s.lineTo(...p(r2,-half+k2+(2*half-2*k2)*i/n));
  s.quadraticCurveTo(...p(r2,half),...p(r2-round,half));s.lineTo(...p(r1+round,half));
  s.quadraticCurveTo(...p(r1,half),...p(r1,half-k1));for(let i=1;i<=n;i++)s.lineTo(...p(r1,half-k1-(2*half-2*k1)*i/n));
  s.quadraticCurveTo(...p(r1,-half),...p(r1+round,-half));s.lineTo(...p(r2-round,-half));s.quadraticCurveTo(...p(r2,-half),...p(r2,-half+k2));
  return new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:4});
}
function softbox(renderer){
  const s=new T.Scene();s.add(new T.Mesh(new T.BoxGeometry(12,8,12),new T.MeshBasicMaterial({color:0x4a5078,side:T.BackSide})));
  for(const [x,y,z,w,h,c] of [[0,3.9,1,7,3,0xffffff],[-5.8,1,2,3,5,0xcfe4ff],[5.8,1,2,3,5,0xffe6f2],[0,.5,5.8,8,1,0xffffff]]){const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(2.6),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m);}
  const p=new T.PMREMGenerator(renderer),t=p.fromScene(s,.03).texture;p.dispose();return t;
}
const RAIN=['#ff5b6e','#ff9f3f','#ffe14d','#63d471','#49b8ff','#8a6cff'];
export function machine(scene,{renderer,lite=false,size=1024}={}){
  const g=new T.Group();g.scale.setScalar(CAB.S);g.position.set(0,0,CAB.z);scene.add(g);
  const cy=CAB.y/CAB.S,mid=CAB.gap/CAB.S/2,floor=.12/CAB.S;
  const env=lite?null:softbox(renderer);
  const Phys=lite?T.MeshStandardMaterial:T.MeshPhysicalMaterial;
  const mat=(color,rough=.4,metal=0,more={})=>new Phys({color,roughness:rough,metalness:metal,envMap:env,envMapIntensity:.4,...more});
  const coat=lite?{}:{clearcoat:.7,clearcoatRoughness:.15};
  const black=mat(0x15161d,.45,.1,coat),matte=mat(0x101117,.9),silver=mat(0xb4b2b6,.36,.55),plate=mat(0xc9c5c4,.42,.35),chrome=mat(0xd6d9df,.2,.9);
  const glow=(c,i=1)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:i,roughness:.5});
  const add=(geo,m,x=0,y=0,z=0,to=g)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);to.add(o);return o;};
  const seg=lite?24:72;
  const canvas=(w,h,paint)=>{const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;};
  const print=(w,h,paint,more={})=>new T.MeshBasicMaterial({map:canvas(w,h,paint),transparent:true,...more});
  function slab(w,h,d,r,m,x,y,z,to=g){
    const s=new T.Shape(),a=-w/2,b=-h/2;s.moveTo(a+r,b);s.lineTo(a+w-r,b);s.quadraticCurveTo(a+w,b,a+w,b+r);s.lineTo(a+w,b+h-r);s.quadraticCurveTo(a+w,b+h,a+w-r,b+h);s.lineTo(a+r,b+h);s.quadraticCurveTo(a,b+h,a,b+h-r);s.lineTo(a,b+r);s.quadraticCurveTo(a,b,a+r,b);
    const e=Math.min(.006,d*.3),geo=new T.ExtrudeGeometry(s,{depth:d-2*e,bevelEnabled:true,bevelSize:e,bevelThickness:e,bevelSegments:lite?1:3,curveSegments:lite?3:8});geo.translate(0,0,-(d-2*e)/2);return add(geo,m,x,y,z,to);
  }
  const drum=(r,d,m,x,y,z,to=g)=>{const o=add(new T.CylinderGeometry(r,r,d,seg),m,x,y,z,to);o.rotation.x=Math.PI/2;return o;};
  const star=(c,x,y,r)=>{c.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,q=i%2?r*.5:r;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q);}c.closePath();};
  const cloud=(c,x,y,r)=>{c.fillStyle='#fff';for(const [a,b,q] of [[0,0,1],[-1,.25,.7],[1,.25,.75],[.2,-.5,.75]]){c.beginPath();c.arc(x+a*r,y+b*r,q*r,0,TAU);c.fill();}};
  const bows=(c,x,y,r,t)=>RAIN.forEach((k,i)=>{c.beginPath();c.arc(x,y,r-i*t,0,TAU);c.strokeStyle=k;c.lineWidth=t+1;c.stroke();});
  // 后倾的前脸：原点在两块屏幕连线中点，所有面板都挂在这里
  const face=new T.Group();face.position.set(mid,cy,0);face.rotation.x=-CAB.tilt;g.add(face);
  // 黑色箱体与底座
  const side=new T.Shape();[[.04,.22],[.06,.34],[-.02,.60],[-.29,1.95],[-.34,2.02],[-.78,2.02],[-.78,.22]].forEach(([z,y],i)=>side[i?'lineTo':'moveTo'](z,y+floor));side.closePath();
  const box=new T.ExtrudeGeometry(side,{depth:1.86,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:2});box.translate(0,0,-.93);box.rotateY(-Math.PI/2);add(box,black,mid,0,.03);
  slab(1.90,.22,.98,.012,matte,mid,floor+.11,-.33);slab(1.78,.012,.02,.004,mat(0x2a2c36,.6),mid,floor+.215,.165);
  // 发光白壳：内透光，绕着按键环最亮，往下渐变成淡蓝
  const lit=(flip)=>canvas(512,768,(c,w,h)=>{
    const L=c.createLinearGradient(0,0,0,h);L.addColorStop(0,'#aebcff');L.addColorStop(.35,'#93a4f6');L.addColorStop(.72,'#7f92ee');L.addColorStop(1,'#5468cf');c.fillStyle=L;c.fillRect(0,0,w,h);
    const x=w*(flip?.475:.525),y=h*.336,k=w/.93;
    const q=c.createRadialGradient(x,y,k*.36,x,y,k*.62);q.addColorStop(0,'#ffffff');q.addColorStop(.18,'#f2f5ff');q.addColorStop(.5,'#c4d0ff99');q.addColorStop(1,'#a8b8ff00');c.fillStyle=q;c.fillRect(0,0,w,h);
    c.lineCap='round';for(const a of [-.78,-2.36,.78,2.36,0,Math.PI]){c.save();c.translate(x,y);c.rotate(a);const t=c.createLinearGradient(k*.41,0,k*.53,0);t.addColorStop(0,'#fff');t.addColorStop(1,'#ffffff00');c.strokeStyle=t;c.lineWidth=k*.014;c.beginPath();c.moveTo(k*.42,0);c.lineTo(k*.53,0);c.stroke();c.restore();}
  });
  function shell(flip){
    const W=.93,top=.475,bot=-.94,U=lite?16:44,V=lite?20:64,pos=[],uv=[],idx=[],R=.10;
    for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
      const v=j/V,u=i/U*2-1,y=top+(bot-top)*v,inset=Math.max(0,R-(y-bot)),half=W/2-(inset?R-Math.sqrt(Math.max(0,R*R-inset*inset)):0);
      const ex=(1-Math.abs(u))*half,ey=y-bot,e=Math.max(0,Math.min(1,Math.min(ex,ey)/.05)),fall=.075*(1-Math.sqrt(1-(1-e)**2));
      const belly=.045*Math.exp(-(((y+.50)/.26)**2)),curl=y<-.66?.55*(-.66-y)**2/.28:0;
      const q=Math.max(0,Math.min(1,(.415-Math.hypot(u*half-(flip?-.022:.022),y))/.05));pos.push(u*half,y,-.010+belly-curl-fall-.06*q*q*(3-2*q));uv.push(i/U,1-v);
      if(j<V&&i<U){const a=j*(U+1)+i,b=a+U+1;idx.push(a,b,a+1,b,b+1,a+1);}
    }
    const s=new T.BufferGeometry();s.setAttribute('position',new T.Float32BufferAttribute(pos,3));s.setAttribute('uv',new T.Float32BufferAttribute(uv,2));s.setIndex(idx);s.computeVertexNormals();
    return add(s,mat(0x9aa6e0,.32,0,{...coat,emissive:0xffffff,emissiveMap:lit(flip),emissiveIntensity:.60}),0,0,0,face);
  }
  const seats=[],sheen=[];
  const c=document.createElement('canvas');c.width=c.height=size;const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=1;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter; // 每帧都在换的画面，不值得每次重算一整套缩小版
  const smoke=mat(0x6d605d,.42,.05,{...coat,transparent:true,opacity:.96}),groove=mat(0x3b3331,.7);
  for(let j=0;j<2;j++){
    const s=j?1:-1,x0=s*mid,q=new T.Group(),pads=[];q.position.x=x0;face.add(q);
    shell(!!j).position.x=x0+s*.022;
    // 上部印刷面板与横屏
    const theme=add(new T.PlaneGeometry(.94,.36),print(940,360,(c,w,h)=>{
      const k=c.createLinearGradient(0,0,w,0);k.addColorStop(j?1:0,'#e8455c');k.addColorStop(j?.72:.28,'#ff8d6b');k.addColorStop(j?0:1,'#7ccdf7');c.fillStyle=k;c.fillRect(0,0,w,h);
      bows(c,j?-30:w+30,h*1.05,h*1.12,22);cloud(c,j?120:w-120,h*.86,30);cloud(c,j?w-210:210,h*.10,18);
      c.fillStyle='#ffffffd0';for(let i=0;i<7;i++)c.fillRect(j?w-104+i*5:18,70+i*30,78-i*5,11);
    }),0,.655,.018,q);theme.position.x=s*.022;
    slab(.655,.352,.034,.016,black,s*.02,.665,.030,q);
    const map=canvas(512,288,(c,w,h)=>{const k=c.createLinearGradient(0,0,0,h);k.addColorStop(0,'#5cc4ff');k.addColorStop(1,'#c8f1ff');c.fillStyle=k;c.fillRect(0,0,w,h);bows(c,w/2,h*1.05,h*.86,13);cloud(c,w*.18,h*.8,24);cloud(c,w*.82,h*.8,24);c.fillStyle='#5fd06a';c.fillRect(0,h*.88,w,h);c.textAlign='center';c.textBaseline='middle';c.font='900 78px system-ui';c.lineJoin='round';c.lineWidth=14;c.strokeStyle='#27336f';c.strokeText(j?'2P':'1P',w/2,h*.56);c.fillStyle='#fff';c.fillText(j?'2P':'1P',w/2,h*.56);});
    add(new T.PlaneGeometry(.600,.3),new T.MeshBasicMaterial({map}),s*.02,.665,.049,q);
    // 按键环：烟灰色半透明塑料，八个透明键与八段带螺丝的隔块相间
    const ring=new T.Shape();ring.absarc(0,0,.388,0,TAU);const hole=new T.Path();hole.absarc(0,0,.296,0,TAU,true);ring.holes.push(hole);
    add(new T.ExtrudeGeometry(ring,{depth:.022,bevelEnabled:true,bevelSize:.006,bevelThickness:.008,bevelSegments:lite?1:4,curveSegments:seg}),groove,0,0,.004,q);
    for(let i=1;i<=8;i++){
      const a=-(i-.5)*Math.PI/4,cap=mat(0xb9aaa6,.22,0,{...coat,transparent:true,opacity:.92,emissive:0xff6fa8,emissiveIntensity:.05});
      const key=add(keyGeometry(.303,.384,.212,.018),cap,0,0,.024,q);key.rotation.z=a;pads.push(cap);
      const lamp=glow(0xff6fa8,1.15);lamp.transparent=true;const strip=add(keyGeometry(.374,.389,.165,.012,.005,.002),lamp,0,0,.036,q);strip.rotation.z=a;
      const gap=add(keyGeometry(.303,.384,.162,.014),smoke,0,0,.022,q);gap.rotation.z=a-Math.PI/8;
      if(!lite)for(const r of [.318,.368]){const b=a-Math.PI/8;drum(.0055,.004,chrome,-Math.sin(b)*r,Math.cos(b)*r,.041,q);}
    }
    // 圆屏
    add(new T.TorusGeometry(.2965,.0045,lite?5:10,seg),matte,0,0,.034,q);
    // 没人坐的那边放一张静止的牌子
    const empty=canvas(512,512,(k,w,h)=>{k.fillStyle='#26308a';k.fillRect(0,0,w,h);k.textAlign='center';k.fillStyle='#fff';k.font='900 58px system-ui';k.fillText('dx-webxr',w/2,250);k.fillStyle='#9fe4ff';k.font='700 24px system-ui';k.fillText((j?'2P':'1P')+'  JOIN IN',w/2,296);});
    const disc=add(new T.CircleGeometry(.292,seg),new T.MeshBasicMaterial({map:empty}),0,0,0,q);seats.push({disc:disc.material,empty,pads});
    add(new T.CircleGeometry(.30,seg),matte,0,0,-.004,q);
    if(!lite)sheen.push(add(new T.CircleGeometry(.293,seg),new Phys({color:0xffffff,transparent:true,opacity:.05,roughness:.05,envMap:env,envMapIntensity:1.4,depthWrite:false}),0,0,.003,q));if(sheen[j])sheen[j].renderOrder=2;
    // 耳机挂钩、压印的 DX
    slab(.034,.075,.05,.012,black,0,-.425,.045,q);drum(.010,.03,matte,0,-.437,.066,q);
    add(new T.PlaneGeometry(.36,.18),print(720,360,(c,w,h)=>{
      c.translate(w/2,h*.54);c.transform(1,0,-.08,1,0,0);c.textAlign='center';c.textBaseline='middle';c.font='900 300px "Arial Black",system-ui';c.lineJoin='round';
      c.lineWidth=16;c.strokeStyle='#5f73d8aa';c.strokeText('DX',5,6);c.strokeStyle='#ffffffcc';c.strokeText('DX',-4,-5);c.fillStyle='#93a5f5';c.fillText('DX',0,0);
      star(c,-112,2,36);c.fillStyle='#dfe6ff';c.fill();c.lineWidth=7;c.strokeStyle='#6d80dd';c.stroke();
    }),.20,-.585,.064,q);
  }
  // 中柱：摄像头、告示、箭头、读卡器、支付终端
  slab(.150,1.52,.05,.006,plate,0,-.10,-.004,face);slab(.006,1.50,.052,.002,matte,-.078,-.10,-.002,face);slab(.006,1.50,.052,.002,matte,.078,-.10,-.002,face);
  slab(.118,.085,.075,.018,mat(0xe9e8ec,.35,.05,coat),0,.615,.045,face);drum(.026,.02,black,0,.612,.086,face);drum(.016,.024,mat(0x20242e,.05,.2,coat),0,.612,.087,face);
  add(new T.PlaneGeometry(.134,1.16),print(268,2320,(c,w,h)=>{
    const y=v=>(.50-v)/1.16*h,plateBox=(a,b,col,r=10)=>{c.fillStyle=col;c.beginPath();c.roundRect(22,y(a),w-44,y(b)-y(a),r);c.fill();};
    plateBox(.47,.36,'#d9ae52');plateBox(.34,.22,'#e6bd62');c.fillStyle='#5b431f';c.textAlign='center';c.font='900 34px system-ui';c.fillText('HOW TO',w/2,y(.43));c.fillText('PLAY',w/2,y(.40));star(c,w/2,y(.28),46);c.fillStyle='#fff';c.fill();c.lineWidth=6;c.strokeStyle='#5b431f';c.stroke();
    c.fillStyle='#2f3f94';c.font='900 52px system-ui';c.fillText('WEBXR',w/2,y(.165),w-56);
    c.font='800 34px system-ui';c.fillStyle='#3a5fd0';c.fillText('1P',74,y(.115));c.fillStyle='#e04848';c.fillText('2P',w-74,y(.115));
    c.fillStyle='#3a5fd0';c.beginPath();c.moveTo(96,y(.10));c.lineTo(50,y(.083));c.lineTo(96,y(.066));c.fill();c.fillStyle='#e04848';c.beginPath();c.moveTo(w-96,y(.10));c.lineTo(w-50,y(.083));c.lineTo(w-96,y(.066));c.fill();
    c.fillStyle='#f3c73a';c.fillRect(w/2-34,y(-.115),68,58);plateBox(-.17,-.205,'#dfc36c',4);plateBox(-.215,-.25,'#dfc36c',4);
  }),0,-.08,.0225,face);
  slab(.072,.135,.016,.008,black,0,-.022,.026,face);slab(.044,.074,.006,.006,glow(0xdfe6ff,.55),0,-.035,.036,face);drum(.0065,.004,glow(0xffffff,.8),-.014,.026,.035,face);drum(.0065,.004,glow(0xff5a5a,.8),.014,.026,.035,face);
  slab(.140,.42,.03,.006,plate,0,-.62,.012,face);slab(.104,.074,.06,.012,black,0,-.485,.052,face);slab(.078,.040,.006,.004,glow(0x4b6dff,.9),0,-.478,.084,face);drum(.010,.01,chrome,0,-.40,.030,face);drum(.012,.01,chrome,0,-.70,.030,face);
  // 喇叭条与弧形灯顶
  slab(1.78,.17,.12,.02,black,0,.905,.05,face);
  if(!lite)for(const x of [-.52,.52]){add(new T.PlaneGeometry(.62,.055),print(620,55,(c,w,h)=>{c.fillStyle='#2b2d38';for(let i=0;i<w;i+=9)for(let k=4;k<h;k+=9){c.beginPath();c.arc(i+4,k,2.4,0,TAU);c.fill();}}),x,.905,.112,face);}
  const top=new T.Shape();top.moveTo(-.86,0);top.lineTo(.86,0);top.quadraticCurveTo(.99,.05,1.005,.24);top.quadraticCurveTo(1.0,.30,.94,.305);top.quadraticCurveTo(0,.335,-.94,.305);top.quadraticCurveTo(-1.0,.30,-1.005,.24);top.quadraticCurveTo(-.99,.05,-.86,0);
  const canopy=new T.ExtrudeGeometry(top,{depth:.20,bevelEnabled:true,bevelSize:.028,bevelThickness:.035,bevelSegments:lite?1:5,curveSegments:lite?6:20});
  {const p=canopy.attributes.position,u=canopy.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,(p.getX(i)+1.03)/2.06,(p.getY(i)+.03)/.37);}
  const lampTop=mat(0x8a6a86,.35,0,{...coat,emissive:0xffffff,emissiveIntensity:.72,emissiveMap:canvas(1024,128,(c,w,h)=>{const k=c.createLinearGradient(0,0,w,0);['#ff5f8f','#ff86c0','#b98cff','#6fb8ff','#5fe0dc'].forEach((x,i)=>k.addColorStop(i/4,x));c.fillStyle=k;c.fillRect(0,0,w,h);const v=c.createLinearGradient(0,0,0,h);v.addColorStop(0,'#00000059');v.addColorStop(.6,'#00000000');v.addColorStop(1,'#ffffff66');c.fillStyle=v;c.fillRect(0,0,w,h);})});
  const roof=add(canopy,lampTop,0,.965,.02,face);roof.rotation.x=.20;
  add(new T.PlaneGeometry(.34,.15),print(680,300,(c,w,h)=>{bows(c,w/2,h*1.0,h*.92,20);c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.font='900 118px "Arial Rounded MT Bold",system-ui';c.lineWidth=30;c.strokeStyle='#fff';c.strokeText('dx-webxr',w/2,h*.60,w-60);c.lineWidth=14;c.strokeStyle='#27336f';c.strokeText('dx-webxr',w/2,h*.60,w-60);c.fillStyle='#ffd23f';c.fillText('dx-webxr',w/2,h*.60,w-60);}),0,.90,.125,face);
  // 两侧圆喇叭和扶手
  for(const s of [-1,1]){
    const o=new T.Group();o.position.set(s*.975,.60,-.01);o.rotation.y=s*1.32;o.scale.setScalar(.9);face.add(o);
    drum(.150,.10,mat(0xd9384a,.35,0,coat),0,0,0,o);add(new T.TorusGeometry(.132,.013,lite?6:12,seg),glow(0xffb53d,1.2),0,0,.053,o);add(new T.TorusGeometry(.108,.010,lite?6:12,seg),glow(0xff5a76,1),0,0,.055,o);drum(.094,.02,black,0,0,.052,o);
    add(new T.CircleGeometry(.07,28),print(160,160,(c,w,h)=>{c.strokeStyle='#fff';c.lineWidth=13;c.beginPath();c.arc(80,72,42,0,TAU);c.stroke();c.fillStyle='#fff';c.beginPath();c.moveTo(66,108);c.lineTo(94,108);c.lineTo(80,138);c.fill();}),0,0,.064,o);
    const pipe=new T.CatmullRomCurve3([[s*.93,.72,-.06],[s*1.06,.80,-.10],[s*1.07,1.10,-.10],[s*.96,1.20,-.08]].map(p=>new T.Vector3(...p)));add(new T.TubeGeometry(pipe,24,.022,lite?6:10),black,0,0,0,face);
  }
  // 印花地垫
  const rug=add(new T.PlaneGeometry(1.86,.80),new T.MeshStandardMaterial({roughness:.95,map:canvas(1116,480,(c,w,h)=>{
    const k=c.createLinearGradient(0,0,w,h);k.addColorStop(0,'#8fdcff');k.addColorStop(1,'#d9c6ff');c.fillStyle=k;c.fillRect(0,0,w,h);bows(c,w/2,h*1.18,h*1.10,34);cloud(c,120,h*.80,44);cloud(c,w-120,h*.80,44);cloud(c,w*.16,h*.2,26);cloud(c,w*.86,h*.24,28);
    c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.font='900 120px "Arial Rounded MT Bold",system-ui';c.lineWidth=30;c.strokeStyle='#fff';c.strokeText('dx-webxr',w/2,h*.62);c.lineWidth=14;c.strokeStyle='#27336f';c.strokeText('dx-webxr',w/2,h*.62);c.fillStyle='#ffd23f';c.fillText('dx-webxr',w/2,h*.62);
  })}),mid,floor+.004,.66);rug.rotation.x=-Math.PI/2;
  // 换机位：按键灯交给新的一边，旧的一边熄灯、换回牌子。pads 是同一个数组，里面的材质换掉
  const pads=[];
  function setSeat(i){
    seats.forEach((o,j)=>{o.disc.map=j===i?tex:o.empty;for(const m of o.pads){m.emissiveIntensity=.05;m.emissive.setHex(0xff6fa8);}});
    pads.splice(0,8,...seats[i].pads);
  }
  setSeat(0);
  return {s:g,scr:{c,tex},pads,setSeat,parts:seats.flatMap(o=>[o.disc,...o.pads]),sheen};
}
