// 校正延迟用的小曲子：120 拍的稳定节拍，左右交替各拍一下，跟着鼓点就行。
export const LEAD=1,BPM=120,TAPS=32,SKIP=4; // 前 SKIP 下用来找拍子，不计入
export const calibSource='('+BPM+'){4},,,,'+Array.from({length:TAPS},(_,i)=>i%2?'2':'7').join(',')+',E';
export const calibLength=LEAD+(4+TAPS)*60/BPM;
export function calibMusic(ctx){
  const R=ctx.sampleRate,beat=60/BPM,n=Math.ceil((calibLength+1.6)*R),b=ctx.createBuffer(1,n,R),d=b.getChannelData(0),T=Math.PI*2;
  const add=(at,sec,f)=>{const s=Math.round(at*R),m=Math.min(n-s,Math.ceil(sec*R));for(let i=0;i<m;i++)d[s+i]+=f(i/R);};
  const bass=[87.31,98,110,65.41],chord=[[349.2,440,523.3],[392,493.9,587.3],[440,523.3,659.3],[329.6,392,523.3]];
  let seed=11;const noise=()=>{seed=(seed*16807)%2147483647;return seed/1073741824-1;};
  for(let i=0;i<4+TAPS;i++){
    const at=LEAD+i*beat,bar=i>>2&3;
    add(at,.16,t=>Math.sin(T*(52*t+4.2*(1-Math.exp(-t/.022))))*Math.exp(-t/.055)*.62);           // 底鼓
    add(at,.05,t=>(Math.sin(T*1760*t)*.5+Math.sin(T*2640*t)*.25)*Math.exp(-t/.010)*(i%4?.30:.46)); // 拍点上的木鱼，起音很利落
    if(i>=4){
      add(at+beat/2,.05,t=>noise()*Math.exp(-t/.012)*.07);
      add(at,beat*.9,t=>Math.sin(T*bass[bar]*t)*Math.exp(-t/.28)*.20);
      if(i%4===0)for(const f of chord[bar])add(at,beat*3.6,t=>Math.sin(T*f*t)*Math.min(1,t/.02)*Math.exp(-t/.9)*.055);
    }
  }
  for(let i=0;i<n;i++)d[i]=Math.tanh(d[i]);
  return b;
}
