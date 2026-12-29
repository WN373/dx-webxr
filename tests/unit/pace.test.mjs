// 帧率调节：假头显能稳住 cap 帧（盘面每省一档多 12 帧），超过就有三成的帧迟到。时间是算出来的，和机器快慢无关
import test from 'node:test';
import assert from 'node:assert/strict';
import {site} from '../helpers/node.mjs';

const {pace}=await site('pace.mjs');
function headset({list,cap,rate=0}){
  const mem={};globalThis.localStorage={getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=String(v);},removeItem:k=>{delete mem[k];}};
  let thrift=0;const game={mode:'idle',feel:{o:{rate},set(p){Object.assign(this.o,p);}},thrift(n){thrift=n;}};
  return {game,mem,enter(){
    const s={frameRate:list?90:undefined,supportedFrameRates:list??undefined,updateTargetFrameRate(r){this.frameRate=r;return Promise.resolve();}},p=pace(game),log=[];p.start(s);let i=0;
    const seen=()=>{const now=(s.frameRate??'?')+'/'+thrift;if(log.at(-1)!==now)log.push(now);};seen();
    return {p,log,go(mode,seconds){game.mode=mode;for(let t=0;t<seconds*1000;){const r=s.frameRate??72,slow=r>cap+thrift*12&&i++%10<3,d=1000/r*(slow?2:1);t+=d;p.tick(d);seen();}return log.at(-1);}};
  }};
}
// 记号是“目标帧率/盘面省几档”
const FULL=[72,80,90,120];
test('跑得动：一直最高档，盘面不省',()=>{
  const v=headset({list:FULL,cap:200}).enter();assert.equal(v.go('idle',15),'120/0');v.go('playing',40);assert.deepEqual(v.log,['120/0']);assert.match(v.p.label,/自动 120/);
});
test('只稳得住 90：退到 90 就停，不会一路退到底',()=>{
  const v=headset({list:FULL,cap:92}).enter();v.go('idle',15);v.go('playing',40);assert.deepEqual(v.log,['120/0','90/0']);
});
test('先退帧率，再把盘面画小，最后才隔帧；没在打歌时不隔帧',()=>{
  const v=headset({list:[72,90],cap:40}).enter();assert.equal(v.go('idle',60),'72/1');assert.equal(v.go('playing',40),'72/2');
  const rates=v.log.map(x=>+x.split('/')[0]);assert.deepEqual(rates,rates.toSorted((a,b)=>b-a));assert.deepEqual(v.log,['90/0','72/1','72/2']);
});
test('打歌时试出来的档会记住，下次进来直接从它开始；切回自动会重新试',()=>{
  const h=headset({list:[72,90],cap:40}),a=h.enter();a.go('playing',40);assert.equal(a.log.at(-1),'72/2');
  h.game.mode='idle';const b=h.enter();assert.equal(b.log[0],'72/0');b.p.auto();b.go('idle',.1);assert.equal(b.log.at(-1),'90/0');
});
test('自己定了 90：不会动帧率，只省盘面',()=>{
  const v=headset({list:[72,90,120],cap:70,rate:90}).enter();v.go('idle',15);v.go('playing',40);assert.deepEqual(v.log,['90/0','90/1','90/2']);
});
test('头显不报支持哪些帧率：不改帧率，跟不上时仍会省盘面，面板上不显示帧率按钮',()=>{
  const v=headset({list:null,cap:60}).enter();v.go('idle',15);assert.deepEqual(v.log,['?/0']);assert.equal(v.go('playing',40),'?/1');assert.equal(v.p.label,'');
});
test('偶尔卡一下（加载、切换时的大停顿）不会降档',()=>{
  const v=headset({list:FULL,cap:200}).enter();v.go('playing',5);for(let i=0;i<20;i++){v.p.tick(300);v.go('playing',2);}assert.deepEqual(v.log,['120/0']);
});
test('帧率按钮：自动 → 各档 → 自动',()=>{
  const v=headset({list:[72,90,120],cap:200}).enter(),seen=[];for(let i=0;i<4;i++){v.p.next();seen.push(v.p.label.replace('帧率 ',''));}assert.deepEqual(seen,['120','90','72','自动 120']);
});
