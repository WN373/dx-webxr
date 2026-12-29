// 原创曲《霓虹节拍》。旋律、和弦与三档谱面写在同一张表里，音符落点始终跟着旋律走。
import {NAME} from './edition.mjs';
export const BPM=152;
const BEAT=60/BPM,CELL=BEAT/2,LEADIN=4*BEAT;
// [段落, 和弦, 旋律, 正常谱, 认真谱]，每小节八个半拍。
const BARS=[
 ['in','F','A4 . C5 . F5 . C5 .','8 . . . 1 . . .','8 . 1 . 7 . 2 .'],
 ['in','G','B4 . D5 . G5 . D5 .','7 . . . 2 . . .','6 . 3 . 5 . 4 .'],
 ['in','Em','G4 . B4 . E5 . B4 .','6 . . . 3 . . .','5 . 6 . 7 . 8 .'],
 ['in','Am','A4 . C5 . E5 . E5 .','5 . 4 . 1/8 . . .','4 . 3 . 1/8 . 1/8 .'],
 ['verse','F','A4 . C5 . A4 . G4 .','7 . 8 . 7 . 6 .','7 . 8 . 7 2 6 .'],
 ['verse','G','B4 . D5 . B4 . G4 .','2 . 1 . 2 . 3 .','2 . 1 . 2 7 3 .'],
 ['verse','Em','G4 . B4 . E5 . D5 .','6 . 7 . 1 . 8 .','6 3 7 . 1 . 8 .'],
 ['verse','Am','C5 . . B4 A4 . . .','1 . . 8 7 . . .','1/8 . . 8 7 . 2 3'],
 ['verse','F','A4 . C5 . F5 . E5 .','7 . 8 . 1 . 2 .','7 . 8 . 1 8 2 .'],
 ['verse','G','D5 . B4 . G4 . B4 .','3 . 2 . 4 . 3 .','3 6 2 . 4 . 3 5'],
 ['verse','Em','E5 . D5 . B4 . G4 .','1 . 8 . 7 . 6 .','1 . 8 1 7 . 6 3'],
 ['verse','Am','A4 . . . E5 . . .','5h[2:1] . . . 4 . . .','5h[2:1] . 3 . 1/4 . 1/8 .'],
 ['build','F','C5 C5 . C5 F5 F5 . F5','8 . 8 . 1 . 1 .','8 8 . 8 1 1 . 1'],
 ['build','G','D5 D5 . D5 G5 G5 . G5','7 . 7 . 2 . 2 .','7 7 . 7 2 2 . 2'],
 ['build','Am','E5 C5 E5 C5 A5 E5 A5 E5','6 . 3 . 6 . 3 .','6 3 6 3 7 2 7 2'],
 ['fill','G','G5 A5 B5 D6 G6 . . .','8 1 8 1 1/8b . . .','8 1 8 1 1/8b . . .'],
 ['drop','F','E5 . E5 D5 . C5 . D5','1/8 . 7 . 1/8 . 2 .','1/8 . 7 8 . 1 . 2'],
 ['drop','G','E5 . G5 . D5 . . .','1-5[4:1] . . . 8 . . .','1-5[4:1] . 7 . 8 . 6 .'],
 ['drop','Em','B4 . E5 D5 . B4 . D5','2/7 . 6 . 2/7 . 3 .','2/7 . 3 2 . 7 . 6'],
 ['drop','Am','C5 . A4 . C5 . E5 .','8-4[4:1] . . . 1 . . .','8-4[4:1] . 2 . 1 . 3 .'],
 ['drop','F','A5 . G5 E5 . C5 . E5','1/8 . 2 . 1/8 . 7 .','1/8 . 2 1 . 8 . 7'],
 ['drop','G','G5 . D5 . G5 . A5 .','3 . 6 . 2 . 7 .','3 6 . 6 2 7 . 7'],
 ['drop','Em','B5 . A5 G5 . E5 . D5','1/8 . 1/8 . 2/7 . 3/6 .','1/8 . 8 1 . 8 . 2/7'],
 ['drop','Am','E5 . . D5 C5 . . .','4h[2:1]/5h[2:1] . . . 1/8b . . .','4h[2:1]/5h[2:1] . . . 8 1 2/7b .'],
 ['rest','F','C5 . . . A4 . . .','1h[2:1] . . . 8 . . .','1h[2:1] . 7 . 8h[2:1] . 2 .'],
 ['rest','G','D5 . . . B4 . . .','7h[2:1] . . . 2 . . .','7h[2:1] . 1 . 2h[2:1] . 8 .'],
 ['build','Am','E5 . E5 . A5 . A5 .','3 . 3 . 6 . 6 .','3 4 3 4 6 5 6 5'],
 ['fill','G','G5 A5 B5 D6 G6 . . .','1 2 3 4 1/8b . . .','8 7 6 5 1 2 3 4'],
 ['drop','F','E5 . E5 D5 . C5 . D5','1/8 . 7 . 1/8 . 2 .','1/8 . 7 8 . 2 1 .'],
 ['drop','G','E5 . G5 . D5 . . .','8>2[4:1] . . . 7 . . .','8>2[4:1] . 6 . 7 . 5 .'],
 ['drop','Em','B4 . E5 D5 . B4 . D5','2/7 . 3 . 2/7 . 6 .','2/7 . 6 7 . 2 . 3'],
 ['drop','Am','C5 . A4 . C5 . E5 .','1<7[4:1] . . . 2 . . .','1<7[4:1] . 3 . 2 . 4 .'],
 ['drop','F','A5 . G5 E5 . C5 . E5','1/8 . 2 . 3 . 4 .','1/8 . 2 1 3 . 4 .'],
 ['drop','G','G5 . D5 . G5 . A5 .','5 . 6 . 7 . 8 .','5 4 6 3 7 2 8 1'],
 ['drop','Em','B5 . A5 G5 . E5 . D5','1/8 . 1/8 . 2/7 . 2/7 .','1/8 . 1/8 . 2/7 . 3/6 .'],
 ['drop','Am','E5 . D5 . C5 . B4 .','4h[2:1]/5h[2:1] . . . 3/6 . 2/7 .','4h[2:1]/5h[2:1] . . . 3 6 2 7'],
 ['end','C','C6 . . . . . . .','1b/8b . . . . . . .','1b/8b . . . . . . .'],
];
const cells=s=>s.split(' ').map(x=>x==='.'?'':x);
function easy(row,bar){
  // 只留正拍；双押每四小节给一次，星星换成单点。
  return cells(row).map((x,i)=>{
    if(!x||i%4&&!(BARS[bar][0]==='drop'&&i===6&&bar%2===0))return '';
    const keep=i===0&&bar%4===0||BARS[bar][0]==='end';
    return x.split('/').slice(0,keep?2:1).map(k=>k.replace(/[-<>][1-8]\[[^\]]+\]/,'')).join('/');
  });
}
function source(level){
  return '('+BPM+'){8}'+BARS.map((b,i)=>(level===0?easy(b[3],i):cells(b[level+2])).join(',')+',').join('\n')+'E';
}
export const sources=[0,1,2].map(i=>source(i));
export const songTrack=audio=>({title:'霓虹节拍',artist:NAME,offset:LEADIN,audio,
  charts:['入门','进阶','挑战'].map((name,i)=>({id:i+2,name,src:sources[i]}))});

const semis={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const hz=n=>440*2**((semis[n[0]]+12*(+n[1]+1)-69)/12);
const CHORDS={F:['F3','A3','C4','E4'],G:['G3','B3','D4','F4'],Em:['E3','G3','B3','D4'],Am:['A3','C4','E4','G4'],C:['C3','E4','G4','C5']};
export const songLength=LEADIN+BARS.length*8*CELL+1.6;
export const RATE=32000;
// 直接写采样：带限波表加几条总线，比 WebAudio 离线图快得多，手机上也不用等。
export function synthSong(){
  const n=Math.ceil(songLength*RATE),music=new Float32Array(n),tune=new Float32Array(n),drums=new Float32Array(n),duck=new Float32Array(n).fill(1),tables=new Map();
  const SIZE=2048;
  function table(type,f){
    const top=Math.max(1,Math.min(type==='sine'?1:28,Math.floor(RATE*.42/f))),id=type+top;let w=tables.get(id);if(w)return w;
    w=new Float32Array(SIZE+1);
    for(let h=1;h<=top;h++){const a=type==='sine'?1:type==='sawtooth'?.6/h:h%2?type==='square'?1.1/h:(h%4===1?.8:-.8)/(h*h):0;if(a)for(let i=0;i<=SIZE;i++)w[i]+=a*Math.sin(2*Math.PI*h*i/SIZE);}
    tables.set(id,w);return w;
  }
  function osc(to,type,f,t,d,v,{cents=0,a=.004,drop=0,fall=.1}={}){
    const base=f*2**(cents/1200),w=table(type,base+drop),s=Math.floor(t*RATE),len=Math.min(n-s,Math.floor(d*RATE)),att=a*RATE,k=Math.log(.0008/v)/(d*RATE-att);let ph=(s*.013)%1;
    for(let i=0;i<len;i++){const env=i<att?v*i/att:v*Math.exp(k*(i-att)),fi=drop?base+drop*Math.exp(-i/(RATE*fall)):base;ph+=fi/RATE;ph-=Math.floor(ph);to[s+i]+=w[(ph*SIZE)|0]*env;}
  }
  let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/1073741823.5-1;};
  function hiss(t,d,v,lo,hi=RATE*.45,sweep=0){ // 两个一阶滤波器夹出频带
    const s=Math.floor(t*RATE),len=Math.min(n-s,Math.floor(d*RATE)),k=Math.log(.001)/(d*RATE);let l1=0,l2=0;
    for(let i=0;i<len;i++){const f=sweep?i/len:0,A=1-Math.exp(-2*Math.PI*(hi+(sweep-hi)*f)/RATE),B=1-Math.exp(-2*Math.PI*lo*(1+f*4)/RATE);l1+=(rnd()-l1)*A;l2+=(l1-l2)*B;drums[s+i]+=(l1-l2)*v*(sweep?.35+f:Math.exp(k*i));}
  }
  function kick(t){osc(drums,'sine',46,t,.27,.80,{drop:125,fall:.035,a:.001});const s=Math.floor(t*RATE),len=Math.floor(BEAT*.6*RATE);for(let i=0;i<len&&s+i<n;i++)duck[s+i]=Math.min(duck[s+i],.30+.70*i/len);}
  const clap=(t,v=.5)=>{hiss(t,.16,v,900,5200);hiss(t+.012,.11,v*.6,1500,7000);osc(drums,'triangle',205,t,.09,v*.35);};
  for(let i=0;i<4;i++)osc(drums,'triangle',i===3?1760:1175,i*BEAT,.09,.24);
  BARS.forEach(([part,chord,line],b)=>{
    const t0=LEADIN+b*8*CELL,tones=CHORDS[chord],drop=part==='drop',root=hz(tones[0]);
    if(part==='end'){kick(t0);hiss(t0,1.5,.34,4000);tones.forEach(x=>osc(music,'sawtooth',hz(x),t0,1.6,.09));osc(music,'triangle',root/2,t0,1.4,.34);}
    else for(let c=0;c<8;c++){
      const t=t0+c*CELL;
      if(drop?c%2===0:part==='verse'?c===0||c===3||c===4:part==='build'?c%2===0:part==='fill'?c<4:part==='in'?b>1&&c%4===0:c===0)kick(t);
      if((drop||part==='verse')&&c%4===2)clap(t);
      if(part==='build'||part==='fill'&&c<4){clap(t,.16+.03*c);if(b%2)clap(t+CELL/2,.16);}
      if(part!=='rest'&&part!=='fill')hiss(t,c%2?.09:.035,c%2?.20:.11,7000);
      if(drop)hiss(t+CELL/2,.03,.09,8000);
      if(part!=='rest'&&part!=='in'&&!(part==='fill'&&c>3)){const f=root/2*(c===3||c===7?2:1);osc(music,'square',f,t,CELL*1.2,drop?.12:.08);osc(music,'triangle',f,t,CELL*1.3,.28);}
      if(drop?[0,3,6].includes(c):c===0)for(const x of tones)for(const cents of [-9,8])osc(music,'sawtooth',hz(x)*(drop?2:1),t,drop?CELL*2.6:CELL*7.6,drop?.052:.036,{cents,a:drop?.006:.08});
      if(part!=='drop'&&part!=='build'&&part!=='fill')osc(tune,'sine',hz(tones[c%4])*4,t,.24,.055);
    }
    if(drop&&(b===16||b===28))hiss(t0,1.3,.40,3500);
    if(part==='fill')hiss(t0,CELL*4,.22,300,900,9000);
    cells(line).forEach((x,c,row)=>{
      if(!x)return;let len=1;while(c+len<8&&!row[c+len])len++;
      const t=t0+c*CELL,d=Math.min(len,4)*CELL*1.25+.08,f=hz(x);
      osc(tune,'square',f,t,d,drop?.105:.08);osc(tune,'sawtooth',f,t,d,drop?.075:.03,{cents:11});if(drop)osc(tune,'triangle',f*2,t,d*.7,.08);
    });
  });
  const gap=Math.floor(CELL*1.5*RATE),echo=new Float32Array(n),L=new Float32Array(n),R=new Float32Array(n);
  for(let i=0;i<n;i++){
    echo[i]=i>=gap?(tune[i-gap]+echo[i-gap]*.34):0;
    const e=echo[i]*.26,dry=drums[i]+music[i]*duck[i]+tune[i]*(.7+.3*duck[i]);
    L[i]=Math.tanh((dry+e)*1.15)*.86;R[i]=Math.tanh((dry+(i>=400?echo[i-400]*.26:0))*1.15)*.86;
  }
  return {L,R};
}
let cache;
export function renderSong(){
  return cache??=new Promise((ok,fail)=>{
    const w=new Worker('./song-worker.mjs',{type:'module'});
    w.onmessage=e=>{w.terminate();const {L,R}=e.data,buffer=new AudioBuffer({length:L.length,numberOfChannels:2,sampleRate:RATE});buffer.copyToChannel(L,0);buffer.copyToChannel(R,1);ok(buffer);};
    w.onerror=e=>{w.terminate();cache=null;fail(Error(e.message||'合成失败'));};w.postMessage(0);
  });
}
export function toWav(buffer){
  const n=buffer.length,a=buffer.getChannelData(0),b=buffer.getChannelData(buffer.numberOfChannels-1),v=new DataView(new ArrayBuffer(44+n*2));
  const text=(p,s)=>[...s].forEach((c,i)=>v.setUint8(p+i,c.charCodeAt(0)));
  text(0,'RIFF');v.setUint32(4,36+n*2,true);text(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
  v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);text(36,'data');v.setUint32(40,n*2,true);
  for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.max(-1,Math.min(1,(a[i]+b[i])/2))*32767,true);
  return new Blob([v],{type:'audio/wav'});
}
