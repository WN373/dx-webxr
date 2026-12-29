export const DIFF=['','EASY','BASIC','ADVANCED','EXPERT','MASTER','Re:MASTER','UTAGE','UTAGE 2'];
const numeric='(?:\\d+(?:\\.\\d+)?|\\.\\d+)';
const TAU=Math.PI*2;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function position(i,r=1){const a=(i-.5)*TAU/8;return [Math.sin(a)*r,Math.cos(a)*r]}
function touch(k,i){if(k==='C')return [0,0]; const bias=k==='D'||k==='E'?-.5:0; return position(i+bias,{A:.82,B:.42,D:.85,E:.61}[k]??.6)}
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function quad(a,k,b,t){return mix(mix(a,k,t),mix(k,b,t),t)}
export function pathPart(start,end,type,via=0){
 const a=position(start,.86),b=position(end,.86);
 if (type==='V'||type==='v'||type==='w') {const m=via?position(via,.86):type==='w'?[0,-.19]:[0,0];return t=>t<.5?mix(a,m,t*2):mix(m,b,t*2-1)}
 if(type==='^'||type==='<'||type==='>'){
   let d=end-start; if(type==='>') {while(d<=0)d+=8} else if(type==='<'){while(d>=0)d-=8} else {while(d>4)d-=8;while(d< -4)d+=8}
   return t=>position(start+d*t,.86);
 }
 if(type==='s'||type==='z'){const sign=type==='s'?1:-1;return t=>{const q=mix(a,b,t);q[0]+=sign*.21*Math.sin(t*TAU);q[1]-=sign*.14*Math.sin(t*TAU);return q}}
 if(/^[pq]+$/.test(type)){let s=type[0]==='p'?1:-1,k=[s*(type.length>1?.82:.46),-.13];return t=>quad(a,k,b,t)}
 return t=>mix(a,b,t);
}
function span(src,bpm,{zero=false}={}){
 if(!src)return null;
 if(/^#(?:\d+\.?\d*|\.\d+)$/.test(src)){
   const len=+src.slice(1);return (zero||len>0)&&len<=90?{wind:60/bpm,len}:null;
 } const p=src.split('#');
 if(src.includes('##')){const [a,b]=src.split('##');const d=span(b,bpm);return d&&{wind:Number(a),len:d.len}}
 let beat=bpm;let val=src;
 if(p.length===2){beat=Number(p[0]);val=p[1]}
 const [den,count]=val.split(':').map(Number);
 const len=val.includes(':')?240/beat*count/den:Number(val);
 if(!Number.isFinite(len)||len<0||(!zero&&!len)||len>90||beat<=0)return null;
 return {wind:60/beat,len};
}
export function readMaidata(s){
 const keys=[...s.replace(/^\uFEFF/,'').matchAll(/^\s*&([^=\s]+)\s*=/gm)], tags={};
 for(let i=0;i<keys.length;i++){const m=keys[i];tags[m[1].toLowerCase()]=s.replace(/^\uFEFF/,'').slice(m.index+m[0].length,keys[i+1]?.index??Infinity).trim()}
 const charts=Object.keys(tags).filter(k=>/^inote_\d+$/.test(k)&&tags[k].length>2).map(k=>{let d=+k.slice(6);return {id:d,name:(DIFF[d]||'难度 '+d)+(tags['lv_'+d]?' · '+tags['lv_'+d]:''),src:tags[k]}});
 return {title:tags.title||'未命名谱面',artist:tags.artist||'',offset:Number(tags.first)||0,charts};
}
// 两套解析器（这里的和判定内核里的）读同一份整理过的谱面，否则一边会比另一边少音符。
// 要在合并行之前去掉注释。
export function cleanSource(src){
 src=src.replace(/\r\n?/g,'\n').replace(/\|\|[^\n]*/g,'').replace(/<HS\*?[\d.]+>/gi,'');
 if(/\{\s*#/.test(src))throw Error('暂不支持用 {#秒数} 写分音的谱面');
 return src;
}
export function parseChart(src,offset=0){
 let t=offset,bpm=120,div=4,notes=[],warnings=[],bpms=[],touchBatch=0;
 src=cleanSource(src).replace(/\s/g,'');
 function push(note){if(notes.length>=38000)throw Error('谱面音符过多（超过 38,000）');notes.push(note)}
 const slidePattern=/((?:[<>^vwsz-]|pp?|qq?|V[1-8]))([1-8])(?:\[([^\]]+)\])?/g;
 for(let beat of src.split(',')){
   beat=beat.replace(/\(([^)]+)\)|\{([^}]+)\}/g,(_,b,d)=>{if(b!==undefined&&Number(b)>10&&Number(b)<2000){bpm=Number(b);bpms.push({t,bpm})}if(d!==undefined&&Number(d)>=1&&Number(d)<=512)div=Number(d);return ''});
   if(t>3600)throw Error('谱面超过 60 分钟');
   if(beat==='E')break;
   touchBatch++;
   for(const part of beat.matchAll(/([^/`]+)|(`)/g)){
     if(part[2]){touchBatch++;continue}
     const token=part[1];
     if(/^[1-8]{2,}$/.test(token)){for(const k of token)push({kind:'tap',t,end:t+.055,i:+k,pos:position(+k),mark:k});continue}
     const tt=token.match(/^([ABCDE])([1-8]?)([fhb]*)(?:\[([^\]]+)\])?$/);
     if(tt){const length=(tt[3].includes('h')?span(tt[4],bpm,{zero:true})?.len:0)||.06;push({kind:tt[3].includes('h')?'touchhold':'touch',t,end:t+length,pos:touch(tt[1],+tt[2]||1),mark:tt[1]+tt[2],area:tt[1]==='C'?'C':tt[1]+(+tt[2]||1),touchBatch});continue}
     const first=token.match(/^([1-8])([bx$!@f?]*)(.*)$/);if(!first){warnings.push(token);continue}
     let i=+first[1],rest=first[3],flags=first[2],pos=position(i);
     if(!rest||/^[bx$!@f?]*$/.test(rest)){push({kind:'tap',t,end:t+.055,i,pos,mark:i,brk:(flags+rest).includes('b'),ex:(flags+rest).includes('x')});continue}
     if(/^h[bx]*\[/.test(rest)){const d=span(rest.match(/\[([^\]]+)\]/)?.[1],bpm,{zero:true});if(d)push({kind:'hold',t,end:t+Math.max(d.len,.024),i,pos,mark:i,ex:flags.includes('x')||/^h[bx]*x/.test(rest),brk:flags.includes('b')||/^h[bx]*b/.test(rest)||/\]b/.test(rest)});else warnings.push(token);continue}
     const branches=rest.split('*');
     let added=0;
     for(const branch of branches){
       const parts=[...branch.matchAll(slidePattern)];if(!parts.length)continue;
       let groups=[],acc=[],from=i;
       for(const m of parts){
         const type=m[1],to=+m[2],via=type[0]==='V'?+type[1]:0;
         acc.push(pathPart(from,to,via?'V':type,via));from=to;
         if(m[3]){const d=span(m[3],bpm);if(d)groups.push({d,paths:acc});acc=[]}
       }
       if(!groups.length||acc.length){warnings.push(token);continue}
       const wifi=parts.length===1&&parts[0][1]==='w'&&from===(i+3)%8+1;
       if(/w/.test(branch)&&!wifi){warnings.push('不支持的 Wi-Fi 复合或非对向轨迹：'+token);continue}
       let at=t+groups[0].d.wind;
       for(const g of groups){
         const f=u=>{let z=clamp(u,0,1)*g.paths.length,k=Math.min(Math.floor(z),g.paths.length-1);return g.paths[k](z-k)};
         push({kind:'slide',t:at,end:at+g.d.len,appear:t,i,pos:f(0),path:f,brk:/\]b/.test(branch),keepUniform:wifi,...(wifi?{wifi:true,wifiPaths:[3,4,5].map(d=>pathPart(i,(i+d-1)%8+1,'-'))}:{}),mark:i+'→'+from});at+=g.d.len;
       }
       added++;
     }
     if(added&&!/[@?]/.test(flags))push({kind:'tap',t,end:t+.055,i,pos,mark:i,star:true,ex:flags.includes('x'),brk:flags.includes('b')});
     if(!added)warnings.push(token);
   }
   t+=240/(bpm*div);
 }
 if(!notes.length)throw Error('这份谱面没有可识别的音符');
 notes.sort((a,b)=>a.t-b.t||a.end-b.end);
 for(let i=0;i<notes.length;){
   let j=i+1;while(j<notes.length&&notes[j].t-notes[i].t<=.0005)j++;
   const chord=notes.slice(i,j).filter(n=>n.kind==='tap'||n.kind==='hold');
   if(chord.length>1)for(const note of chord)note.each=true;
   i=j;
 }
 let high=-Infinity;
 const endPrefix=notes.map(n=>(high=Math.max(high,n.end)));
 const duration=Math.max(1,...notes.map(n=>n.end))+1.4;
 return {notes,endPrefix,warnings:[...new Set(warnings)],duration,bpms};
}
