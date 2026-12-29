import {Matrix4,Color,Vector3} from 'three';
// A CPU 3D fallback: projected triangles, depth buffer and UV textures.
// It keeps orbit, the cabinet display and animated linkages usable without WebGL.
export class SoftwareRenderer {
 constructor(){
   this.domElement=document.createElement('canvas');this.ctx=this.domElement.getContext('2d',{alpha:false});
   if(!this.ctx)throw Error('Canvas 2D unavailable');
   this.cache=new WeakMap();this.last=0;this.pv=new Matrix4();this.mvp=new Matrix4();this.color=new Color();this.maps=new WeakMap();
 }
 setPixelRatio(){}
 setSize(w,h){const cap=Math.min(1,850/w,520/h);this.domElement.width=Math.floor(w*cap);this.domElement.height=Math.floor(h*cap);this.w=this.domElement.width;this.h=this.domElement.height;this.last=0;this.out=this.ctx.createImageData(this.w,this.h);this.z=new Float32Array(this.w*this.h)}
 geom(g){
   if(this.cache.has(g))return this.cache.get(g);
   const p=g.attributes.position,n=p.count,idx=g.index;
   const count=(idx?idx.count:n)/3;
   const faces=new Int32Array(count*3);
   for(let k=0;k<faces.length;k++)faces[k]=idx?idx.getX(k):k;
   const xyz=new Float32Array(n*3);
   for(let k=0;k<n;k++){xyz[k*3]=p.getX(k);xyz[k*3+1]=p.getY(k);xyz[k*3+2]=p.getZ(k);}
   const data={xyz,faces,screen:new Float32Array(n*3)};
   this.cache.set(g,data);return data;
 }
 render(scene,cam,urgent=false){
   const now=performance.now();
   if(!this.w||!urgent&&now-this.last<42)return;
   this.last=now;scene.updateMatrixWorld();cam.updateMatrixWorld();
   this.pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
   const w=this.w,h=this.h,ctx=this.ctx;
   const pix=this.out.data, zbuf=this.z;zbuf.fill(0);
   for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){const q=y/h,l=Math.max(0,1-Math.hypot((x/w-.54)*1.5,(q-.33)*1.3));pix[k]=30+11*q+8*l;pix[k+1]=23+9*q+5*l;pix[k+2]=46+14*q+12*l;pix[k+3]=255;}
   const gray=new Color(),skinned=new Vector3();
   scene.traverseVisible(o=>{
     if(!o.isMesh||Array.isArray(o.material)||!o.material?.visible)return;
     const g=o.geometry,m=o.material;
     this.mvp.multiplyMatrices(this.pv,o.matrixWorld);const e=this.mvp.elements;
     const d=this.geom(g),s=d.screen,xyz=o.isSkinnedMesh?(o.userData.deformed??=new Float32Array(d.xyz.length)):d.xyz,uv=g.attributes.uv,vcAttr=m.vertexColors?g.attributes.color:null;
     if(o.isSkinnedMesh){o.skeleton.update();for(let i=0;i<xyz.length;i+=3){skinned.fromArray(d.xyz,i);o.applyBoneTransform(i/3,skinned);skinned.toArray(xyz,i);}}
     const map=m.map??m.emissiveMap, image=map?.image;
     let tex=null;
     if(image&&uv){
       let old=this.maps.get(image);
       if(!old||old.ver!==map.version){
         try{
           let cache=old?.cache;
           if(!cache){cache=document.createElement('canvas');cache.width=Math.min(512,image.width);cache.height=Math.min(512,image.height);}
           const dc=cache.getContext('2d',{willReadFrequently:true});
           dc.clearRect(0,0,cache.width,cache.height);dc.drawImage(image,0,0,cache.width,cache.height);
           old={cache,ver:map.version,data:dc.getImageData(0,0,cache.width,cache.height).data};this.maps.set(image,old);
         }catch{}
       }
       if(old)tex={src:old.data,w:old.cache.width,h:old.cache.height,flip:map.flipY};
     }
     if(g.type==='PlaneGeometry'&&g.parameters.width>=80)return; // environment gradient replaces infinite floor
     if(!m.color)return;
     const base=m.color,em=m.emissive,ep=m.emissiveIntensity??0;
     // Visual simplification retains each material, not the original texture sampling.
     const world=o.matrixWorld.elements;
     for(let i=0;i<xyz.length;i+=3){
       const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
       const q=e[3]*x+e[7]*y+e[11]*z+e[15],r=1/q;
       s[i]=(1+(e[0]*x+e[4]*y+e[8]*z+e[12])*r)*w*.5;s[i+1]=(1-(e[1]*x+e[5]*y+e[9]*z+e[13])*r)*h*.5;s[i+2]=q;
     }
     const ix=d.faces;
     for(let j=0;j<ix.length;j+=3){
       const a=ix[j]*3,b=ix[j+1]*3,c=ix[j+2]*3;
       const ax=s[a],ay=s[a+1],bx=s[b],by=s[b+1],cx=s[c],cy=s[c+1];
       const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
       if((area>=-.035&&m.side!==2)||Math.abs(area)<.05||s[a+2]<=0||s[b+2]<=0||s[c+2]<=0||
        Math.max(ax,bx,cx)<0||Math.min(ax,bx,cx)>w||Math.max(ay,by,cy)<0||Math.min(ay,by,cy)>h)continue;
       const ux=xyz[b]-xyz[a],uy=xyz[b+1]-xyz[a+1],uz=xyz[b+2]-xyz[a+2],
         vx=xyz[c]-xyz[a],vy=xyz[c+1]-xyz[a+1],vz=xyz[c+2]-xyz[a+2];
       const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
       const wx=world[0]*nx+world[4]*ny+world[8]*nz,wy=world[1]*nx+world[5]*ny+world[9]*nz,wz=world[2]*nx+world[6]*ny+world[10]*nz;
       const lam=Math.max(0,(.42*wx+.72*wy+.55*wz)/(Math.hypot(wx,wy,wz)||1));
       const light=m.isMeshBasicMaterial?1:.62+.47*lam;
       const cr=vcAttr?(vcAttr.getX(a/3)+vcAttr.getX(b/3)+vcAttr.getX(c/3))/3:1;
       const cg=vcAttr?(vcAttr.getY(a/3)+vcAttr.getY(b/3)+vcAttr.getY(c/3))/3:1;
       const cb=vcAttr?(vcAttr.getZ(a/3)+vcAttr.getZ(b/3)+vcAttr.getZ(c/3))/3:1;
       gray.r=Math.min(1,base.r*cr*light+(em?.r??0)*ep*.45);
       gray.g=Math.min(1,base.g*cg*light+(em?.g??0)*ep*.45);
       gray.b=Math.min(1,base.b*cb*light+(em?.b??0)*ep*.45);
       const rgb=gray.getHex();
       const q0=1/s[a+2],q1=1/s[b+2],q2=1/s[c+2];
       const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx)));
       const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(h-1,Math.ceil(Math.max(ay,by,cy)));
       const uc=tex?[uv.getX(a/3)*q0,uv.getX(b/3)*q1,uv.getX(c/3)*q2]:null;
       const vv=i=>tex.flip?1-uv.getY(i):uv.getY(i);
       const vc=tex?[vv(a/3)*q0,vv(b/3)*q1,vv(c/3)*q2]:null;
       const uxStep=(by-cy)/area,uyStep=(cx-bx)/area,vxStep=(cy-ay)/area,vyStep=(ax-cx)/area;
       let urow=((by-cy)*(x0+.5-cx)+(cx-bx)*(y0+.5-cy))/area;
       let vrow=((cy-ay)*(x0+.5-cx)+(ax-cx)*(y0+.5-cy))/area;
       for(let yy=y0;yy<=y1;yy++,urow+=uyStep,vrow+=vyStep){
         let l=urow,mix=vrow,k=yy*w+x0;
         for(let xx=x0;xx<=x1;xx++,l+=uxStep,mix+=vxStep,k++){
           const n=1-l-mix;if(l<-.0001||mix<-.0001||n<-.0001)continue;
           const q=l*q0+mix*q1+n*q2;if(q<=zbuf[k])continue;
           const off=k*4;
           if(tex){
             const u=(l*uc[0]+mix*uc[1]+n*uc[2])/q, v=(l*vc[0]+mix*vc[1]+n*vc[2])/q;
             const tx=Math.min(tex.w-1,Math.max(0,Math.floor(u*tex.w))),ty=Math.min(tex.h-1,Math.max(0,Math.floor(v*tex.h)));
             const s=(ty*tex.w+tx)*4,alpha=tex.src[s+3]/255;if(alpha<.03)continue;
             const factor=(o.material.isMeshBasicMaterial||o.material.emissiveMap)?1:Math.max(.55,light);
             pix[off]=pix[off]*(1-alpha)+tex.src[s]*alpha*factor;pix[off+1]=pix[off+1]*(1-alpha)+tex.src[s+1]*alpha*factor;pix[off+2]=pix[off+2]*(1-alpha)+tex.src[s+2]*alpha*factor;
             if(alpha>.70)zbuf[k]=q;
           }else{
             zbuf[k]=q;pix[off]=(rgb>>16)&255;pix[off+1]=(rgb>>8)&255;pix[off+2]=rgb&255;
           }
         }
       }
     }
   });
   ctx.putImageData(this.out,0,0);
 }
}
