// 帧率能跑多高就跑多高：从头显支持的最高档开始，持续跟不上才退一档。
// 先退高帧率，再把盘面画小，最后才隔帧。面板上也可以自己定死一档。
import {slot} from './edition.mjs';
const KEY=slot('rate');
export function pace(game){
  let s=null,rates=[],steps=[],at=0,seen=0,late=0,bad=0,rest=0;
  const fixed=()=>rates.includes(game.feel.o.rate)?game.feel.o.rate:0;
  // 每一步是 [目标帧率, 盘面省几档]
  function plan(){
    const top=fixed();let list=rates;
    if(!top){let known=0;try{known=+localStorage.getItem(KEY)||0;}catch{}if(rates.includes(known))list=rates.filter(r=>r<=known);} // 上次打歌试出来的档，直接从它开始
    if(top||list.length<2){const r=top||list[0]||0;steps=[[r,0],[r,1],[r,2]];}
    else{const low=list.at(-1);steps=[...list.slice(0,-1).map(r=>[r,0]),[list.at(-2),1],[low,1],[low,2]];}
    at=-1;go(0);
  }
  function go(n){
    at=n;const [rate,thrift]=steps[n];seen=late=bad=0;rest=1500;game.thrift?.(thrift);
    if(rate&&s?.frameRate!==rate)s.updateTargetFrameRate?.(rate)?.catch?.(()=>{});
  }
  return {
    start(session){s=session;rates=[...s?.supportedFrameRates??[]].map(Math.round).filter(r=>r>=72).sort((a,b)=>b-a);plan();},
    tick(d){
      if(!s||!(d>0&&d<500))return;if(rest>0||game.mode==='loading'){rest-=d;return;} // 刚换档、正在加载时的卡顿不算
      seen++;if(d>1500/(s.frameRate||steps[at][0]||72))late++;if(seen<90)return;
      bad=late>9?bad+1:0;seen=late=0;if(bad<2)return; // 连着两轮都有一成以上的帧迟到，才算跟不上
      const playing=game.mode==='playing',n=playing?at+1:steps.findIndex((x,i)=>i>at&&x[0]<steps[at][0]); // 没在打歌时盘面不重画，省它没用
      if(n<1||n>=steps.length){bad=0;return;}go(n);
      if(playing&&!fixed()&&steps[n][0])try{localStorage.setItem(KEY,steps[n][0]);}catch{}
    },
    // 自动 → 各档 → 自动；回到自动时重新试一遍
    next(){const all=[0,...rates],v=all[(all.indexOf(fixed())+1)%all.length];if(!v)return this.auto();game.feel.set({rate:v});plan();},
    auto(){try{localStorage.removeItem(KEY);}catch{}game.feel.set({rate:0});plan();},
    get label(){return rates.length>1?'帧率 '+(fixed()||'自动 '+steps[at][0]):'';},
  };
}
