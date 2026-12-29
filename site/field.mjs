// 盘面画面：由嵌入的开源引擎负责音符、星星、Hold、Touch 的真实画法。
import {MainRenderer,parseMaidata,areaCenter,pointAlongPath,barChain,isWifi} from './vendor/maiengine.mjs';
import {position,pathPart,cleanSource} from './chart.mjs';
import {createPlayback} from './playback.mjs';
const BLANK='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==',L={cx:0,cy:0,radius:1};
export function readChart(src,offset=0){
  // 内核只读星星的第一条分支。把其余分支写成同一拍、同一起点的无头滑轨。
  const source=cleanSource(src).replace(/([1-8])[bx$!@f?]*[-<>^vwszpqV][^,/\x60\s]*/g,
    (note,start)=>note.replace(/\*(?=[-<>^vwszpqV])/g,'/'+start+'?'));
  const d=parseMaidata('&title=x\n&first='+offset+'\n&lv_5=1\n&inote_5='+source+'\n').difficulties[0];
  if(!d||!d.notes.length)throw Error('引擎读不了这份谱面');
  // 引擎只认真机存在的星星形状。正对的 V 与直线等价，直接换成直线；其余不规范的写法记下来自己画。
  d.bare=[];
  for(const n of d.notes)if(n.kind==='slide'){
    for(const s of n.slideSegs)if(s.type==='v'&&!barChain(s,L))s.type='-';
    if(n.slideSegs.some(s=>!isWifi(s)&&!barChain(s,L))){
      const parts=n.slideSegs.map(s=>pathPart(s.startPos,s.endPos,s.midPos?'V':s.type,s.midPos??0)),k=1/.86;
      n.track=u=>{const z=Math.min(.99999,Math.max(0,u))*parts.length,i=Math.floor(z),p=parts[i](z-i);return [p[0]*k,p[1]*k];};d.bare.push(n);
    }
  }
  for(const n of d.notes){
    n.end=n.time+(n.kind==='slide'?n.slideDelay+n.slideDur:n.duration??0);
    if(n.kind==='slide'){const p=pointAlongPath(1,n.slideSegs,L);n.at=[p.x,-p.y];}
    else if(n.area){const p=areaCenter(n.area,L);n.at=[p.x,-p.y];}
    else n.at=position(n.button);
  }
  return d;
}
// 状态：main 记录音符本体的结果，head 记录星星头；值为 {t,grade}
export function field(canvas,size,bg=['#2c3796','#1a2266','#0d1238']){
  const r=new MainRenderer(canvas,{sensorImagePath:BLANK});r.resizeToSize(size);r.setPreviewOverlays(false);r.setShowHitEffect(false);r.setIsPlaying(true);r.setHighlightExNotes(true);
  const g=canvas.getContext('2d');let pulse=0,video=null;
  r.clear=()=>{
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,size,size);const c=size/2,d=g.createRadialGradient(c,c*.9,size*.02,c,c,c);
    bg.forEach((c,i)=>d.addColorStop([0,.6,1][i],c));
    g.fillStyle=d;g.beginPath();g.arc(c,c,c,0,7);g.fill();
    if(video?.videoWidth&&video.videoHeight){
      const side=Math.min(video.videoWidth,video.videoHeight);
      g.save();g.clip();g.globalAlpha=.55;
      g.drawImage(video,(video.videoWidth-side)/2,(video.videoHeight-side)/2,side,side,0,0,size,size);
      g.restore();
    }
    if(pulse>.02){g.beginPath();g.arc(c,c,size*.45,0,7);g.strokeStyle='rgba(255,208,90,'+pulse*.5+')';g.lineWidth=size*.018;g.stroke();}
  };
  return {canvas,size,g,
    empty(o={}){video=null;pulse=o.pulse??0;r.renderEmptyStage();},
    draw(diff,t,{main,head,held=()=>false,speed=6.5,...o}){
      pulse=o.pulse??0;video=o.video;
      const gone=m=>n=>{const e=m.get(n);return !!e&&e.t<=t;};
      r.setConsumedFilter(gone(main));r.setStarConsumedFilter(gone(head));r.setHeldFilter(held);r.setHiSpeed(speed);
      r.renderFrame(diff.chart,diff.timeline.beatFromMs(diff.timing.toMs(t)),4);
      g.setTransform(1,0,0,1,0,0);
      const R=size*.45,at=(n,u)=>{const p=n.track(u);return [size/2+p[0]*R,size/2-p[1]*R];};
      for(const n of diff.bare){
        if(t<n.time-.45||t>n.end+.35||main.get(n.src)?.t<=t)continue;
        const go=Math.max(0,Math.min(1,(t-n.time-n.slideDelay)/Math.max(.001,n.slideDur))),w=size*.02,color=n.isBreak?'#ff9a3c':n.isEach?'#ffd84a':'#4fd0ff';
        g.globalAlpha=Math.min(1,(t-n.time+.45)/.3);g.lineCap=g.lineJoin='round';
        for(let j=1;j<16;j++){const u=j/16;if(u<go+.02)continue;const [x,y]=at(n,u),[a,b]=at(n,u-.02);g.save();g.translate(x,y);g.rotate(Math.atan2(y-b,x-a));g.beginPath();g.moveTo(-w*.6,-w*1.5);g.lineTo(w*.6,0);g.lineTo(-w*.6,w*1.5);g.strokeStyle='#10163f';g.lineWidth=w*1.1;g.stroke();g.strokeStyle=color;g.lineWidth=w*.62;g.stroke();g.restore();}
        if(t>=n.time){const [x,y]=at(n,go);g.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2+t*6,q=w*(i%2?1.05:2.1);g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q);}g.closePath();g.fillStyle=color;g.fill();g.strokeStyle='#fff';g.lineWidth=w*.25;g.stroke();}
      }
      g.globalAlpha=1;
    }};
}
// 谱面预览用的“自动打满”：每个音符都在该打的那一刻算 CRITICAL PERFECT
export function autoplay(d){
  const main=new Map(),head=new Map(),events=new Map();
  for(const n of d.notes){const o={t:n.kind==='slide-head'?n.time:n.end,grade:0,timing:0};(n.kind==='slide-head'?head:main).set(n.src,o);events.set({pos:n.at},o);}
  return {...createPlayback(events),main,head,end:Math.max(...d.notes.map(n=>n.end))};
}
