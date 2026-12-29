// Observation only. Predict the deepest reported fingertip during one approach,
// NOT the location of a physical wall. No access to inputs, scores or storage.
const limitMm=55, warmup=12;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];

// Online linear fit with bounded influence. Keep a 4x4 inverse normal matrix
// instead of retaining or re-fitting a growing list of strikes.
function depthModel(){
 const weights=new Float64Array([limitMm,0,0,0]),inverse=new Float64Array(16),u=new Float64Array(4);
 for(let i=0;i<4;i++)inverse[i*5]=1;
 let count=0;
 function update(x,depth){
   const error=depth-dot(weights,x);
   for(let i=0;i<4;i++){
     const k=i*4;
     u[i]=inverse[k]*x[0]+inverse[k+1]*x[1]+inverse[k+2]*x[2]+inverse[k+3]*x[3];
   }
   const den=Math.max(1,Math.abs(error)/20)+dot(x,u);
   for(let i=0;i<4;i++){
     weights[i]+=u[i]*error/den;
     for(let j=0;j<4;j++)inverse[4*i+j]-=u[i]*u[j]/den;
   }
   count++;
 }
 return {update,trial:x=>count<warmup?null:Math.max(0,Math.min(20,dot(weights,x)-limitMm))};
}

function hand(){
 // Last ~45 ms of wrist depth for approach speed. No per-frame allocations.
 const times=new Float64Array(10),depths=new Float64Array(10),features=new Float64Array(4);
 let cursor=0,n=0,wx,wy,wz,last,armed=false,active=false,started,peak,valid,trial;
 function clear(){n=cursor=0;armed=active=false;}
 function step(ms,tips,base,wrist,model,stats){
   if(!wrist||!Number.isFinite(wrist.x+wrist.y+wrist.z)){clear();return;}
   let index=0;
   for(let i=0;i<5;i++){
     const p=tips[base+i];
     if(!p||!Number.isFinite(p.x+p.y+p.z)){clear();return;}
     if(p.z<tips[base+index].z)index=i;
   }
   if(n&&(ms<=last||ms-last>50||(wrist.x-wx)**2+(wrist.y-wy)**2+(wrist.z-wz)**2>=.075**2))clear();
   const tip=tips[base+index],z=tip.z;
   if(active){
     if(ms-started>350||z<-.12)active=false;
     else if(z>.07){
       if(valid&&peak<=.03){
         if(trial!==null){
           stats.trials++;
           stats.meanExtraMm+=(trial-stats.meanExtraMm)/stats.trials;
         }
         model.update(features,-peak*1000);
         stats.samples++;
       }
       active=false;
     }
   }
   if(z>.08)armed=true;
   if(armed&&z<=.06){
     armed=false;
     // Choose a preceding sample by time, independent of headset refresh rate.
     let best=-1;
     for(let i=0;i<n;i++){
       const dt=ms-times[i];
       if(dt>=25&&dt<=65&&(best<0||Math.abs(dt-45)<Math.abs(ms-times[best]-45)))best=i;
     }
     if(best>=0&&z>=-.12&&tip.x**2+tip.y**2<=.41**2){
       const speed=(depths[best]-wrist.z)*1000/(ms-times[best]);
       if(speed>=0&&speed<=3){
         features[0]=1;features[1]=speed-.8;features[2]=tip.x/.35;features[3]=tip.y/.35;
         // Freeze the proposal before observing this strike's peak. Only
         // estimate extra back-depth tolerance, never synthesize a contact.
         trial=model.trial(features);started=ms;active=true;peak=Infinity;
       }
     }
   }
   if(active&&z<peak){
     peak=z;valid=index<3&&tip.x**2+tip.y**2<=.39**2;
   }
   times[cursor]=last=ms;depths[cursor]=wz=wrist.z;wx=wrist.x;wy=wrist.y;
   cursor=(cursor+1)%times.length;n=Math.min(n+1,times.length);
 }
 return {step,clear};
}

export function wallLearning(){
 const left=hand(),right=hand();
 let model=depthModel();
 // Aggregate numbers only, shown on the pause and result screens. Nothing is saved.
 const stats={frames:0,samples:0,trials:0,meanExtraMm:0,totalMs:0,maxMs:0,over1ms:0};
 function gap(){left.clear();right.clear();}
 function observe(ms,tips,l,r){
   left.step(ms,tips,0,l,model,stats);
   right.step(ms,tips,5,r,model,stats);
 }
 function timing(cost){
   stats.frames++;stats.totalMs+=cost;stats.maxMs=Math.max(stats.maxMs,cost);
   if(cost>=1)stats.over1ms++;
 }
 function report(){
   if(!stats.frames)return '';
   const mean=stats.totalMs/stats.frames;
   const load=mean===0?'低于计时精度':(mean<.001?'<0.001':mean.toFixed(3))+' ms/帧';
   return '仅学习 · '+stats.trials+' 次试算 · '+load;
 }
 return {observe,stats,timing,report,gap,recalibrate(){gap();model=depthModel();}};
}
