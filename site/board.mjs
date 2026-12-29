import * as T from 'three';
import {percent,ranked} from './scores.mjs';

// Replaces the disc while browsing. Buttons and rows use the same pixel coordinate system.
export function scoreBoard(){
 const w=1536,h=1024,width=.78,height=width*h/w,limit=6;
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d'),texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
 const mesh=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:texture,transparent:true}));
 mesh.position.z=.045;mesh.visible=false;
 let all=[],page=0,best=false,filter=0,pages=1;
 const modes=['全部','贴墙','VR','网页'],buttons=[];
 function box(x,y,b,d,r,color){g.fillStyle=color;g.beginPath();g.roundRect(x,y,b,d,r);g.fill();}
 function text(s,x,y,size,color='#fffdf2',max=w,align='left'){
   g.font='bold '+size+'px system-ui,sans-serif';g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';g.fillText(s,x,y,max);
 }
 function button(id,t,x,y,b,on=false,enabled=true){
   box(x,y,b,90,24,!enabled?'#212858':on?'#ffd05a':'#4053b7');
   text(t,x+b/2,y+46,39,!enabled?'#8490bd':on?'#131b45':'#fffdf2',b-28,'center');
   if(enabled)buttons.push({id:'list:'+id,x,y,b});
 }
 function draw(){
   buttons.length=0;g.clearRect(0,0,w,h);
   const rows=ranked(all,filter?modes[filter]:'',best);
   pages=Math.max(1,Math.ceil(rows.length/limit));page=Math.min(pages-1,Math.max(0,page));
   box(0,0,w,h,54,'#131b45');text('个人成绩',54,85,62);
   text(rows.length+(best?' 张谱面':' 局'),344,89,37,'#94ffe3',210);
   button('recent','最近游玩',594,42,234,!best);button('best','谱面最佳',844,42,234,best);
   button('filter',modes[filter]+'  ›',1094,42,194);button('close','返回',1304,42,184);
   const xs=[58,560,890,1070],ink='#abc0ff';
   ['曲目 / 谱面','达成率','连击','P / GR / GD / M'].forEach((v,i)=>text(v,xs[i],190,34,ink));
   if(!rows.length){text('还没有'+(filter?modes[filter]:'')+'成绩',w/2,460,60,'#fffdf2',1200,'center');text('游玩后可在这里回看成绩',w/2,550,39,ink,1200,'center');}
   rows.slice(page*limit,(page+1)*limit).forEach((r,i)=>{
     const y=230+i*109,d=new Date(r.time),a=r.count,pad=n=>String(n).padStart(2,'0');
     box(32,y,1472,101,19,i%2?'#212d67':'#283775');
     text(r.title,58,y+31,39,'#fffdf2',475);text(r.diff+' · '+r.mode,58,y+75,31,ink,475);
     text(r.partial?'未完成 '+Math.floor(r.stopMs/1000)+'s':percent(r.score),560,y+33,44,'#ffd05a',274);
     text((d.getMonth()+1)+'/'+d.getDate()+' '+pad(d.getHours())+':'+pad(d.getMinutes())+' · ×'+r.speed,560,y+75,29,ink,278);
     text(r.best,890,y+50,40,'#fffdf2',120);
     text([a[0]+a[1],a[3],a[6],a[7]].join(' / '),1070,y+50,35,a[7]||r.partial?'#fffdf2':'#94ffe3',420);
   });
   button('prev','上一页',54,902,255,false,page>0);button('next','下一页',1227,902,255,false,page+1<pages);
   text((page+1)+' / '+pages,768,949,43,'#fffdf2',460,'center');texture.needsUpdate=true;
 }
 return {mesh,open(rows){all=rows;page=filter=0;best=false;draw();},
   hit(p){const x=(p.x/width+.5)*w,y=(.5-p.y/height)*h;return {z:p.z-mesh.position.z,id:buttons.find(b=>x>b.x&&x<b.x+b.b&&y>b.y&&y<b.y+90)?.id};},
   press(id){if(id==='next')page++;else if(id==='prev')page--;else{page=0;if(id==='filter')filter=(filter+1)%modes.length;else best=id==='best';}draw();}
 };
}
