// VR / 透视时换上的便宜材质：不算高光和环境反射，只算漫反射。机台占满视野，每个像素省下的都很可观。
// 颜色、贴图、发光与原材质共用，按键亮灯之类的变化照样跟着走；退出时换回原来的。
import * as T from 'three';
const twins=new Map();
function twin(m){
  if(!m.isMeshStandardMaterial)return m;let t=twins.get(m);if(t)return t;
  t=new T.MeshLambertMaterial({map:m.map,emissiveMap:m.emissiveMap,alphaMap:m.alphaMap,alphaTest:m.alphaTest,transparent:m.transparent,opacity:m.opacity,side:m.side,depthWrite:m.depthWrite,depthTest:m.depthTest,vertexColors:m.vertexColors,blending:m.blending,toneMapped:m.toneMapped,fog:m.fog});
  t.name=m.name;t.color=m.color;t.emissive=m.emissive;Object.defineProperty(t,'emissiveIntensity',{get:()=>m.emissiveIntensity,set(v){m.emissiveIntensity=v;}});
  twins.set(m,t);return t;
}
const kept=new Map(),swap=(o,f)=>{o.material=Array.isArray(o.material)?o.material.map(f):f(o.material);};
export function plain(root,on){
  if(on)root.traverse(o=>{if(o.isMesh&&!kept.has(o)){kept.set(o,o.material);swap(o,twin);}});
  else{for(const [o,m] of kept)o.material=m;kept.clear();}
}
