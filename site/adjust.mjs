// VR 里的调整面板（位置 / 手感两页）。它跟着玩家，不跟机台，所以按“近一点”时按钮不会自己跑掉。
import * as T from 'three';
const W=512,H=720,WIDE=.27,TALL=WIDE*H/W,HEAD=86,MINI=112; // HEAD：标题栏高度，收起后只剩它
const inside=(b,x,y,pad=0)=>x>b.x-pad&&x<b.x+b.w+pad&&y>b.y-pad&&y<b.y+b.h+pad;
const TITLE={id:'title',x:0,y:0,w:W-120,h:HEAD},FOLD={id:'fold',x:W-120,y:0,w:120,h:HEAD};
export function adjuster(){
  const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  const group=new T.Group();group.add(new T.Mesh(new T.PlaneGeometry(WIDE,TALL),new T.MeshBasicMaterial({map:tex,transparent:true,side:T.DoubleSide})));group.visible=false;
  let key='',open=true,mini=false,buttons=[],flash='',until=0;
  const round=(b,r)=>{g.beginPath();g.roundRect(b.x,b.y,b.w,b.h,r);g.fill();};
  const text=(s,x,y,size,color,max)=>{g.fillStyle=color;g.font='800 '+size+'px system-ui';g.fillText(s,x,y,max);};
  // s.tabs / s.rows（一行一个数值，左右各一个按钮）/ s.extra（若干排按钮）由调用方给
  // s.mini：打歌时只留一个要按住的“暂停”
  const fit=s=>Math.min(1,(H-172)/(s.rows.length*80+s.extra.length*70)); // 行数多时整体压扁一点
  function layout(s){
    if(s.mini)return [{id:'x:pause',t:s.keys?'按住 B 或这里暂停':'按住这里暂停',x:8,y:8,w:W-16,h:MINI-16}];
    if(!s.open)return [{...TITLE,id:'fold'},FOLD];
    const list=s.plain?[]:[FOLD],bar=(items,y,h)=>{const w=(W-40-(items.length-1)*10)/items.length;items.forEach((b,i)=>list.push({...b,x:20+i*(w+10),y,w,h}));};
    bar(s.tabs,96,58);const k=fit(s);
    s.rows.forEach((r,i)=>{const y=166+i*80*k,h=80*k-10;list.push({id:r.id+'-',t:r.a,x:20,y,w:124,h},{id:r.id+'+',t:r.b,x:W-144,y,w:124,h});});
    s.extra.forEach((items,i)=>bar(items,166+(s.rows.length*80+i*70)*k,70*k-10));
    return list;
  }
  function draw(s,ms){
    const lit=ms<until?flash:'',next=JSON.stringify(s)+lit;if(next===key)return;key=next;mini=!!s.mini;open=s.open&&!mini;buttons=layout(s);
    g.clearRect(0,0,W,H);g.textAlign='center';g.textBaseline='middle';
    if(mini){
      g.fillStyle='#26308ab0';round({x:0,y:0,w:W,h:MINI},34);
      for(const b of buttons){g.fillStyle='#4458d2';round(b,26);const p=s.hold===b.id?s.p:0;
        if(p>0){g.save();g.beginPath();g.roundRect(b.x,b.y,b.w,b.h,26);g.clip();g.fillStyle='#ffd05a';g.fillRect(b.x,b.y,b.w*p,b.h);g.restore();}
        text(b.t,b.x+b.w/2,b.y+b.h/2,34,p>.5?'#26308a':'#fffdf2',b.w-20);}
      tex.needsUpdate=true;return;
    }
    g.fillStyle='#26308af2';round({x:0,y:0,w:W,h:open?H:HEAD},34);
    g.fillStyle=s.held?'#ffd05a':'#5367dc';round({x:8,y:8,w:W-16,h:HEAD-16},28);
    const ink=s.held?'#26308a':'#fffdf2';text(s.title,(W-110)/2,HEAD/2,33,ink,W-140);if(!s.plain)text(open?'收起':'展开',W-66,HEAD/2,30,s.held?ink:'#ffd05a');
    if(open){
      const k=fit(s);s.rows.forEach((r,i)=>{const y=166+i*80*k+(80*k-10)/2;text(r.name,W/2,y-17,26,'#c9d2ff');text(r.value,W/2,y+16,31,'#fffdf2',216);});
      for(const b of buttons)if(b.t){const on=b.on||b.id===lit;g.fillStyle=on?'#ffd05a':'#4458d2';round(b,20);text(b.t,b.x+b.w/2,b.y+b.h/2,b.size??32,on?'#26308a':'#fffdf2',b.w-14);}
    }
    tex.needsUpdate=true;
  }
  // 世界坐标 → 面板像素；z 是离面板正面的距离（米）
  const at=p=>{const q=group.worldToLocal(p.clone());return {x:(q.x/WIDE+.5)*W,y:(.5-q.y/TALL)*H,z:q.z};};
  const near=q=>q.x<-26||q.x>W+26||q.y<-26||q.y>MINI+26?null:buttons[0].id; // 打歌时只有这一个按钮，边上放宽一点
  const pick=q=>mini?near(q):q.x<0||q.x>W||q.y<0||q.y>(open?H:HEAD)?null:buttons.find(b=>inside(b,q.x,q.y,4))?.id??'';
  group.userData.spot=(id,d=0)=>{const b=id==='title'?TITLE:buttons.find(b=>b.id===id);return b&&new T.Vector3(((b.x+b.w/2)/W-.5)*WIDE,(.5-(b.y+b.h/2)/H)*TALL,d);};
  return {group,draw,at,pick,TALL,
    grab:q=>open&&inside(TITLE,q.x,q.y,50)&&Math.abs(q.z)<.05,
    press(id,ms){flash=id;until=ms+180;},
    ray(o,f){const a=at(o),b=at(o.clone().add(f)),u=a.z/(a.z-b.z);if(!(u>0)||a.z<=0)return null;const id=pick({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u});return id===null?null:{id,point:o.clone().addScaledVector(f,u)};}};
}
