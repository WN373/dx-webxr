// 把不会动的零件按材质合并，减少绘制次数（VR 里每只眼睛都要画一遍）。外观不变。
// keep：会单独改颜色或换贴图的材质，原样留着。
import * as T from 'three';
import {mergeGeometries} from './vendor/utils/BufferGeometryUtils.js';
const FIELDS=['type','roughness','metalness','emissiveIntensity','opacity','transparent','side','depthWrite','depthTest','clearcoat','clearcoatRoughness','envMapIntensity','toneMapped','vertexColors','blending'],MAPS=['map','emissiveMap','envMap'];
const plain=m=>!MAPS.slice(0,2).some(k=>m[k])&&!m.transparent;
const seen=new Map(),tag=o=>o?seen.get(o)??(seen.set(o,seen.size+1),seen.size):0;
export function bake(root,keep=new Set()){
  root.updateWorldMatrix(true,true);const back=root.matrixWorld.clone().invert(),groups=new Map();
  root.traverseVisible(o=>{
    if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||Array.isArray(o.material)||o.children.length||keep.has(o.material))return;
    const m=o.material,free=plain(m); // 纯色材质把颜色写进顶点，不同颜色也能并成一个
    const id=[...FIELDS.map(k=>m[k]),...MAPS.map(k=>tag(m[k])),free?m.emissiveIntensity>0&&m.emissive?.getHex()||'':m.color?.getHex()+'/'+(m.emissive?.getHex()??''),o.renderOrder].join();
    (groups.get(id)??groups.set(id,{free,list:[]}).get(id)).list.push(o);
  });
  let saved=0;
  for(const {free,list} of groups.values()){
    if(list.length<2)continue;
    const parts=list.map(o=>{
      const src=o.geometry,g=new T.BufferGeometry(),n=src.attributes.position.count;
      for(const k of ['position','normal','uv'])g.setAttribute(k,src.attributes[k]?.clone()??new T.BufferAttribute(new Float32Array(n*(k==='uv'?2:3)),k==='uv'?2:3));
      const at=back.clone().multiply(o.matrixWorld);g.setIndex(src.index?[...src.index.array]:Array.from({length:n},(_,i)=>i));
      if(at.determinant()<0){const i=g.index.array;for(let k=0;k<i.length;k+=3)[i[k],i[k+1]]=[i[k+1],i[k]];}
      g.applyMatrix4(at);
      if(free){const c=o.material.color,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new T.BufferAttribute(a,3));}
      return g;
    });
    const merged=mergeGeometries(parts);if(!merged)continue;
    const m=free?list[0].material.clone():list[0].material;if(free){m.color.setHex(0xffffff);m.vertexColors=true;}
    const mesh=new T.Mesh(merged,m);mesh.renderOrder=list[0].renderOrder;root.add(mesh);
    for(const o of list){o.removeFromParent();}saved+=list.length-1;
  }
  return saved;
}
