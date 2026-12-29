// 打击粒子，以及 VR 里的提示气泡。
import * as T from 'three';
import {word,INK} from './disc.mjs';
const canvasTex=(w,h,paint)=>{const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;};
export function effects(world){
  const N=220,pos=new Float32Array(N*3).fill(-99),col=new Float32Array(N*3),vel=Array.from({length:N},()=>[0,0,0,0,1,1,1]);let head=0;
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('color',new T.BufferAttribute(col,3));
  const dot=canvasTex(64,64,g=>{g.translate(32,32);g.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?9:30;g.lineTo(Math.sin(a)*r,Math.cos(a)*r);}g.closePath();g.fillStyle='#fff';g.fill();});
  const points=new T.Points(geo,new T.PointsMaterial({size:.075,map:dot,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));points.frustumCulled=false;world.add(points);
  function burst(x,y,z,color,power=1){
    const c=new T.Color(color),n=Math.round(9*power);
    for(let i=0;i<n;i++){const k=head++%N,a=Math.random()*Math.PI*2,s=(.35+Math.random()*.75)*power;pos.set([x,y,z],k*3);vel[k]=[Math.cos(a)*s,Math.sin(a)*s,(Math.random()-.25)*.5,.42+Math.random()*.2,c.r,c.g,c.b];}
  }
  const talkCanvas=document.createElement('canvas');talkCanvas.width=768;talkCanvas.height=160;const talkTex=new T.CanvasTexture(talkCanvas);talkTex.colorSpace=T.SRGBColorSpace;
  const talk=new T.Sprite(new T.SpriteMaterial({map:talkTex,transparent:true,depthTest:false}));talk.scale.set(1.15,.24,1);talk.visible=false;talk.renderOrder=10;world.add(talk);let talkLeft=0;
  function say(text,seconds){const g=talkCanvas.getContext('2d');g.clearRect(0,0,768,160);g.beginPath();g.roundRect(8,8,752,144,60);g.fillStyle=INK.ivory;g.fill();word(g,text,384,82,50,INK.deep,{outline:null});talkTex.needsUpdate=true;talkLeft=seconds;}
  function update(dt,at,xr){
    for(let k=0;k<N;k++){const v=vel[k];if(v[3]<=0){if(pos[k*3+1]>-50)pos[k*3+1]=-99;continue;}v[3]-=dt;v[1]-=1.5*dt;for(let j=0;j<3;j++)pos[k*3+j]+=v[j]*dt;const f=Math.min(1,Math.max(0,v[3])*3.2);col[k*3]=v[4]*f;col[k*3+1]=v[5]*f;col[k*3+2]=v[6]*f;}
    geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true;
    talkLeft-=dt;talk.visible=xr&&talkLeft>0;if(talk.visible)talk.position.copy(at);
  }
  return {burst,say,update};
}
