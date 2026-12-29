export function tempoMap(marks=[],fallback=120){
 const r=[];
 for(const m of marks.slice().sort((a,b)=>a.t-b.t)){
   if(!Number.isFinite(m.t)||!Number.isFinite(m.bpm)||m.bpm<=0)continue;
   if(r.at(-1)?.t===m.t)r[r.length-1]=m;else r.push(m);
 }
 if(!r.length)r.push({t:0,bpm:fallback});
 const starts=[0];
 for(let i=1;i<r.length;i++)starts.push(starts[i-1]+(r[i].t-r[i-1].t)*r[i-1].bpm/60);
 function index(t){let a=0,b=r.length;while(a<b){const m=(a+b)>>1;if(r[m].t<=t)a=m+1;else b=m}return Math.max(0,a-1)}
 return {
   bpmAt(t){return r[index(t)].bpm},
   beatAt(t){const i=index(t);return starts[i]+(t-r[i].t)*r[i].bpm/60}
 };
}
