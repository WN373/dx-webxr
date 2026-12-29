import {slot} from './edition.mjs';
import {bindScores,record} from './scores.mjs';
import {backgroundVideo} from './bga.mjs';
import {parseChart} from './chart.mjs';
import {unpack} from './import.mjs';
import {calibSource,calibMusic,calibLength,LEAD} from './calib.mjs';
import {savePack,loadPacks,clearPacks} from './library.mjs';
import {createScene} from './scene.mjs';
import {readChart,autoplay} from './field.mjs';
import {tempoMap} from './tempo.mjs';
import {FRAME,offsetText,driftText,TONES,VOICES,CUES,GLOWS} from './feel.mjs';
import {songTrack,renderSong,toWav} from './song.mjs';

const $=id=>document.getElementById(id);
const audio=new Audio();
audio.preload='auto';
const neon={...songTrack(null),synth:true},builtin=[neon];
let tracks=builtin,beats=tempoMap(),diff=null,track,chart=null,auto=null,t=0,last=NaN,playing=false,hasAudio=false,url='',generation=0,session=null;
let stage,drawn=null,stale=false;
const status=s=>{$('status').textContent=s;};
// 打歌直接用当前选中的曲目和谱面。读不了时 ready 会报错，开局就停在原处
let ready=Promise.reject(Error('没有谱面'));ready.catch(()=>{});
// 解码要一两秒，选好歌就先解；只留最近一首，头显内存放不下太多
let decoded={};
function decode(ctx,x){
  if(decoded.track!==x)decoded={track:x,buffer:(async()=>ctx.decodeAudioData(await x.audio.arrayBuffer()))()};
  decoded.buffer.catch(()=>{if(decoded.track===x)decoded={};});return decoded.buffer;
}
function warm(){const ctx=stage?.game.audio;if(ctx&&!track.synth&&track.audio)decode(ctx,track).catch(()=>{});}
async function song(ctx){
  await ready;const now=track,d=diff,b=beats;let buffer=null;
  if(ctx)try{
    if(now.synth)buffer=await renderSong();
    else if(now.audio)buffer=await decode(ctx,now);
  }catch(e){console.warn(e);}
  return {diff:d,end:Math.max(...d.notes.map(n=>n.end)),beats:b,buffer,center:d.notes.some(n=>n.area?.[0]==='C')};
}
// 校正用的小曲子：不走选歌流程
const calib=async ctx=>({diff:readChart(calibSource,LEAD),end:calibLength,beats:tempoMap(parseChart(calibSource,LEAD).bpms),buffer:ctx?calibMusic(ctx):null,center:false});
let toastTimer=0;
function say(text,ms=1500){const b=$('toast');b.textContent=text;b.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{b.hidden=true;},ms);stage?.say(text,ms/1000);}
// 背景视频：谱包里带 pv.mp4 / bga.mp4（或 webm）才有得开
const bga=backgroundVideo(()=>{stale=true;stage?.redraw();},()=>{$('bga').checked=false;say('背景视频加载失败，已关闭',3000);});
function updateBga(){$('bga').disabled=!track.video;bga.set($('bga').checked&&track.video);}
$('bga').onchange=updateBga;
try{stage=createScene($('scene'),$('loading'),{song,calib,bga,onSay:say,onEvent:gameEvent});}catch(e){$('loading').textContent='此浏览器无法绘制场景。';console.error(e);}
// 谱面预览：自动打满，能暂停、拖进度。画面由 play.mjs 画在机台的圆屏上
const stop=()=>{playing=false;delete $('stage').dataset.watching;audio.pause();previewLabel();place();};
const previewLabel=()=>{$('play').textContent=playing?'暂停':t>.05&&chart&&t<chart.duration-.025?'继续预览':'预览谱面';};
function seekStart(){
  t=0;last=NaN;stale=true;previewLabel();
  if(hasAudio)audio.currentTime=0;
}
function restart(){
  seekStart();
  if(playing&&hasAudio&&audio.paused)audio.play().catch(()=>{hasAudio=false;});
}
// VR 里没有进度条，预览总是从头开始，再点就停
function previewVR(){if(playing){stop();seekStart();}else{seekStart();play();}}
function play(){
  if($('play').disabled)return;
  if(playing){stop();return;}
  if(t>=chart.duration-.025)seekStart();
  last=NaN;playing=true;$('stage').dataset.watching='';place();$('play').textContent='暂停';
  const stamp=generation;
  if(hasAudio)audio.play().catch(()=>{
    if(stamp===generation&&playing){hasAudio=false;status('音频没有启动，按谱面时钟静音播放。');}
  });
}
function showTracks(list){tracks=list;$('track').replaceChildren(...list.map((x,i)=>new Option(x.title,i)));}
function selectTracks(list){
  if(!list.length||!list[0].charts.length)throw Error("没有找到可播放的谱面");
  showTracks(list);selectTrack(0);
}
const imported=()=>tracks.filter(x=>!builtin.includes(x));
// 上次导入的谱包放到列表后面，不打断当前选中的曲目
async function restore(){
  const old=[];
  for(const p of await loadPacks())try{old.push(...unpack(p.data,p.name));}catch(e){console.warn('存过的谱包读不了：'+p.name,e);}
  if(old.length){const names=new Set(imported().map(x=>x.sourceName));showTracks([...tracks,...old.filter(x=>!names.has(x.sourceName))]);$('track').value=String(tracks.indexOf(track));}
}
function selectTrack(i){
  track=tracks[i];updateBga();
  const j=track.synth?1:Math.max(0,track.charts.findIndex(x=>x.id===4));
  $('diff').replaceChildren(...track.charts.map((x,k)=>new Option(x.name,k,false,j===k)));
  $('diff').value=String(j);
  configure(j);
}
let loadFailed=false;
function configure(i){
  loadFailed=false;
  const stamp=++generation;stop();chart=diff=auto=null;hasAudio=false;t=0;last=NaN;lastUi=-1;stale=true;$('play').disabled=true;
  if(url){URL.revokeObjectURL(url);url='';}
  const {src,name}=track.charts[i];stage?.game.setLabel(track.title,name);
  try{const next=parseChart(src,track.offset);diff=readChart(src,track.offset);chart=next;beats=tempoMap(next.bpms);auto=autoplay(diff);ready=Promise.resolve();}
  catch(e){ // 读不了就停在这里：上一首的谱面不能配这一首的音乐
    console.warn(e);diff=chart=null;ready=Promise.reject(e);ready.catch(()=>{});loadFailed=true;stage?.game.setLabel('谱面读取失败，请换谱');$('time').textContent='—';$('seek').value=0;status('这份谱面读不了：'+e.message);return;
  }
  const attach=()=>{
    if(track.audio)url=URL.createObjectURL(track.audio);hasAudio=!!url;if(hasAudio)audio.src=url;else audio.removeAttribute('src');audio.load();
    $('play').disabled=false;status(track.title+' · '+name+(hasAudio?'':' · 无音频'));warm();
  };
  // 内置曲要现场合成几秒，谱面先准备好，不用干等
  if(track.synth&&!track.audio){status(track.title+' · '+name+' · 音乐准备中…');renderSong().then(b=>{neon.audio??=toWav(b);},console.warn).then(()=>{if(stamp===generation)attach();});}
  else attach();
}
let lastUi=-1,seeking=false;
function tick(now){
  const game=stage.game,dt=Number.isFinite(last)?Math.max(0,(now-last)/1000):0,vr=!!stage.xr?.isPresenting;last=now;
  if(game.mode!=='idle'){
    const on=game.mode==='playing';bga.sync(on||game.mode==='paused'?game.now():0,on,!game.tuning&&(on||game.mode==='paused'));
    if(!vr&&on)hud(game.hud());stage.frame(now);return;
  }
  if(chart){
    if(playing){
      t=hasAudio&&!audio.ended?Math.max(0,audio.currentTime-game.feel.o.sound*FRAME):t+dt;
      if(t>=chart.duration){t=chart.duration;stop();}
    }
    const shown=playing||t>.02&&t<chart.duration-.025;bga.sync(t,playing&&(!hasAudio||!audio.paused),shown);
    const ui=Math.floor(t*15);
    if(ui!==lastUi){lastUi=ui;$('time').textContent=t.toFixed(1)+' / '+chart.duration.toFixed(1)+' s';if(!seeking)$('seek').value=t/chart.duration;}
    if(shown){
      if(stale||drawn===null||Math.abs(t-drawn)>(vr?.03:.004)){game.preview({diff,t,beat:beats.beatAt(t),speed:game.speed(6.5),auto});drawn=t;stale=false;}
    }else if(drawn!==null){drawn=null;game.preview(null);}
  }else{bga.sync(0,false,false);if(drawn!==null){drawn=null;game.preview(null);}}
  stage.frame(now);
}
const portrait=()=>innerWidth<=832||innerWidth<=innerHeight;
let shown='';
function hud(h){
  const key=h.score.toFixed(2)+'/'+h.combo;if(key===shown)return;shown=key;
  $('score').textContent=h.score.toFixed(2)+'%';$('combo').textContent=h.combo>1?h.combo+' 连击':'';
}
const SEAT=slot('seat'),updateScores=bindScores();updateScores();
function place(){
  if(!stage)return;const idle=stage.game.mode==='idle';
  // 预览时把你那块圆屏拉近；打歌时机台让到一边
  if(!idle)portrait()?stage.frameAt(.5,.235,.46):stage.frameAt(.215,.52,.66);
  else if(playing&&$('view').value!=='close')portrait()?stage.focus(.5,.36,1.9):stage.focus(.5,.46,2.5);
  else portrait()?stage.frameAt(.5,.36,.80):stage.frameAt(.40,.48,.92);
}
let savedView='front',wasIdle=true,playMode='网页';
function gameEvent(type,data){
  if(!stage)return;const game=stage.game,mode=game.mode,idle=mode==='idle',tuning=game.tuning;
  if(type==='mode'&&mode==='loading')playMode=game.solo?'贴墙':stage.xr?.isPresenting?'VR':'网页';
  if((type==='result'||type==='partial')&&!data.tune){ // 打到一半退出的也记，标成“未完成”
    record(track,track.charts[+$('diff').value],data,playMode,game.speed());updateScores();
    if(type==='partial')return;
  }
  $('discard').hidden=mode!=='paused'||tuning;$('leave').textContent=mode==='playing'?'暂停':'退出';$('leave').hidden=mode==='paused'||mode==='result';
  const off=game.drift();$('fix').hidden=!off;if(off)$('fix').textContent='刚才'+driftText(off)+'，点此应用';
  $('retry').textContent=tuning?'再校正一次':'再来一次';$('done').textContent=tuning?'好了':'返回';$('retry').classList.toggle('primary',!off);
  $('hud').hidden=tuning;$('tip').textContent=tuning?'跟着鼓点拍，拍哪里都行，键盘也可以':'';
  $('stage').dataset.mode=mode;$('game').hidden=idle;$('after').hidden=mode!=='result'&&mode!=='paused';$('resume').hidden=mode!=='paused';$('resume').disabled=game.counting;
  if(mode==='paused'){$('fix').hidden=true;$('retry').textContent='从头再来';$('done').textContent=tuning?'退出校准':'退出并保留记录';$('retry').classList.remove('primary');}
  if(idle===wasIdle){if(type==='mode')place();return;}
  wasIdle=idle;shown='';
  if(!idle){stop();seekStart();drawn=null;game.preview(null);hud(game.hud());savedView=$('view').value;if(!stage.xr?.isPresenting)stage.view('front');}
  else{stage.view(savedView);lastUi=-1;}
  place();
}
const start=()=>stage?.game.start(stage.game.mode!=='idle'&&stage.game.tuning?'tune':undefined);
async function xrSupport(){
  const ways=[['xr','immersive-vr','VR'],['mr','immersive-ar','透视'],['wall','immersive-ar','贴墙实验'],['manualWall','immersive-ar','手动定位']],label=$('status'),can=async m=>{try{return await navigator.xr.isSessionSupported(m);}catch{return false;}};
  const usable=!!(navigator.xr&&stage?.xr&&window.isSecureContext),vr=usable&&await can('immersive-vr'),mr=vr&&await can('immersive-ar'); // 手机也有 immersive-ar，但没有手柄，不算
  $('novr').hidden=vr;if(!vr)$('novr').textContent='想在 VR 里打：'+(window.isSecureContext?'用头显里支持 WebXR 的浏览器打开这个网页':'网址要以 https:// 开头，或者用 localhost，浏览器才让网页进 VR');
  if(!vr)return;$('xrhelp').hidden=false;
  let pureVR=false,skipPlanes=false; // 透视会话起不来就退回纯 VR；扫描不了墙就不再要这个权限
  const show=(on='')=>{for(const [id,,name] of ways){const b=$(id);b.hidden=id!=='xr'&&!mr||!!on&&on!==id;b.disabled=false;b.textContent=on?'退出'+name:id==='xr'?(pureVR?'进入纯 VR':'进入 VR'):name;}};show();
  for(const [id,mode,name] of ways)$(id).onclick=async()=>{
    if(session){await session.end();return;}
    for(const [i] of ways)$(i).disabled=true;
    let next;
    try{
      stage.game.unlock();stop();seekStart();warm();
      const manual=id==='manualWall',wall=id==='wall'||manual;
      next=await navigator.xr.requestSession(mr&&!pureVR?'immersive-ar':mode,wall?
        {requiredFeatures:['local-floor','hand-tracking'],optionalFeatures:manual&&skipPlanes?[]:['plane-detection','anchors']}:
        {requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking']});
      if(wall&&next.environmentBlendMode!=='alpha-blend')throw Error('需要透视支持');
      session=next;
      next.addEventListener('end',()=>{session=null;show();label.textContent='已回到网页预览。';},{once:true});
      await stage.enterXR(next,id!=='xr',wall,manual);
      show(id);label.textContent='已进入'+name+'。';
    }catch(err){
      if(next){try{await next.end();}catch{}}
      session=null;show();
      if(id==='wall'||id==='manualWall'){skipPlanes=true;label.textContent='请启用手部追踪和透视，也可以选“手动定位”跳过扫描。';return;}
      if(mr&&id==='xr'&&!pureVR){pureVR=true;$('xr').textContent='进入纯 VR';label.textContent='透视会话没能启动，可以点“进入纯 VR”继续，或点“透视”重试。';return;}
      $(id).textContent='再试一次';
      label.textContent='没能进入'+name+'，可继续使用 3D 预览。';console.warn(err);
    }
  };
}
$('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;$('import').classList.remove('hint');
  try{
    const data=new Uint8Array(await file.arrayBuffer()),fresh=unpack(data,file.name);
    selectTracks([...fresh,...imported().filter(x=>x.sourceName!==file.name),...builtin]);
    savePack(file.name,data).catch(e=>{console.warn(e);if(!loadFailed)status('《'+track.title+'》这次能玩，但浏览器空间不够，没存下来。');});say(loadFailed?'这份谱读不了，换个难度或换首歌试试':'已导入《'+track.title+'》',2600);
  }catch(error){status('导入失败：'+error.message);say('这个谱包读不了',2500);}
  finally{e.target.value='';}
};
$('demo').onclick=()=>{if(!imported().length||!confirm('清空导入过的谱？内置曲目会保留。'))return;clearPacks().catch(console.warn);selectTracks(builtin);};
$('track').onchange=e=>selectTrack(+e.target.value);
$('diff').onchange=e=>configure(+e.target.value);
// 手感：和 VR 面板共用一份设置。流速拉到最左恢复默认值。
function paintFeel(){
  const f=stage.game.feel.o;$('speed').value=f.speed??2.75;$('speedout').textContent=f.speed==null?'默认 6.00':f.speed.toFixed(2);
  for(const k of ['sound','judge','guideShift']){$(k).value=f[k];$(k+'out').textContent=offsetText(f[k]);}
  for(const [v] of VOICES){$(v).value=f[v];$(v+'Tone').value=f[v+'Tone'];}
  for(const v of ['music','cueKey','cuePad']){$(v).value=f[v];$(v+'out').textContent=Math.round(f[v]*100)+'%';}$('cueStyle').value=f.cueStyle;$('glow').value=f.glow;audio.volume=f.music;$('guide').value=f.guide;$('guideout').textContent=f.guide?Math.round(f.guide*100)+'%':'关';$('tune').classList.toggle('hint',!f.tuned);$('tune').textContent=f.tuned?'重新校正延迟':'第一次玩？先校正延迟';stale=true;
}
if(stage){
  for(const [v] of VOICES){$(v+'Tone').replaceChildren(...TONES.map(([x,n])=>new Option('音高 '+n,x)));
    $(v).oninput=e=>stage.game.feel.set({[v]:+e.target.value});$(v).onchange=()=>stage.game.sample(v);$(v+'Tone').onchange=e=>{stage.game.feel.set({[v+'Tone']:+e.target.value});stage.game.sample(v);};}
  $('cueStyle').replaceChildren(...CUES.map((n,i)=>new Option(n,i)));
  $('glow').replaceChildren(...GLOWS.map((n,i)=>new Option(n.slice(2),i)));$('glow').onchange=e=>stage.game.feel.set({glow:+e.target.value});
  const both=()=>{stage.game.sample('cueKey');setTimeout(()=>stage.game.sample('cuePad'),280);};
  $('cueStyle').onchange=e=>{stage.game.feel.set({cueStyle:+e.target.value});both();};
  for(const v of ['music','cueKey','cuePad'])$(v).oninput=e=>stage.game.feel.set({[v]:+e.target.value});
  for(const v of ['cueKey','cuePad'])$(v).onchange=()=>stage.game.sample(v);
  paintFeel();stage.game.feel.on(paintFeel);
  $('speed').oninput=e=>stage.game.feel.set({speed:+e.target.value<3?null:+e.target.value});
  for(const k of ['sound','judge','guide','guideShift'])$(k).oninput=e=>stage.game.feel.set({[k]:+e.target.value});
  $('guide').onchange=()=>stage.game.sample('guide');
  $('fix').onclick=()=>{stage.game.correct();$('fix').hidden=true;};
}
$('view').onchange=e=>stage?.view(e.target.value);
$('play').onclick=play;
$('restart').onclick=restart;
$('seek').oninput=e=>{if(!chart)return;seeking=true;t=e.target.value*chart.duration;stale=true;if(hasAudio)audio.currentTime=t;previewLabel();};
$('seek').onchange=()=>{seeking=false;};
$('mute').onclick=e=>{audio.muted=!audio.muted;stage?.game.mute(audio.muted);e.currentTarget.textContent=audio.muted?'取消静音':'静音';e.currentTarget.setAttribute('aria-pressed',String(audio.muted));};
if(stage){
  $('disc').append(stage.discCanvas);
  // 坐 1P 还是 2P：网页和 VR 面板共用，记在这个浏览器里
  ['1P','2P'].forEach((name,i)=>{const w=document.createElement('label'),q=document.createElement('input');q.type='radio';q.name='seat';q.value=i;q.onchange=()=>stage.setSeat(i);w.append(q,name);$('seats').append(w);});
  stage.onSeat(i=>{try{localStorage.setItem(SEAT,i);}catch{}document.querySelectorAll('#seats input')[i].checked=true;if(!stage.xr?.isPresenting&&$('view').value==='close')stage.view('close');place();});
  stage.setSeat(+(localStorage.getItem(SEAT)??0));
  // VR 里左手 X 换歌
  stage.onXRSelect(previewVR,kind=>{const s=$(kind);if(s.options.length<2)return;s.selectedIndex=(s.selectedIndex+1)%s.options.length;s.onchange({target:s});});
  stage.setMenu({get:()=>({tracks:tracks.map(x=>x.title),track:tracks.indexOf(track),diffs:[...$('diff').options].map(o=>o.text),diff:+$('diff').value,playing,bga:track.video?$('bga').checked:null,busy:!chart&&!loadFailed,loadFailed}),
    pick(kind,i){
      if(kind==='bga'){$('bga').click();return;}
      // 头显里打不开选文件的窗口，先回到网页，把按钮指出来
      if(kind==='import'){session?.end().catch(()=>{});$('import').classList.add('hint');say('在这里选谱包，选好再进 VR',5000);return;}
      if(kind==='track'){if(i===tracks.indexOf(track))return;$('track').value=String(i);selectTrack(i);}else{$('diff').value=String(i);configure(i);}}});
  $('tune').onclick=()=>stage.game.start('tune');
  $('join').onclick=$('retry').onclick=start;$('leave').onclick=()=>{if(stage.game.mode==='playing')stage.game.pause();else stage.game.exit();};
  $('done').onclick=()=>stage.game.exit();$('discard').onclick=()=>{if(stage.game.mode==='paused')stage.game.exit('discard');};
  $('resume').onclick=()=>stage.game.resume();
  window.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return;if(e.code==='Escape'&&stage.game.mode!=='idle'){if(stage.game.mode==='playing')stage.game.pause();else stage.game.exit();}else if(e.code==='Enter'&&stage.game.mode==='result'&&e.target.tagName!=='BUTTON')start();});
  window.addEventListener('resize',place);place();
}
selectTracks(builtin);
if(stage)stage.loop(tick);
restore().catch(console.warn);
xrSupport();
