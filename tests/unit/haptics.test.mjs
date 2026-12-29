// 手柄震动：不同头显的浏览器给的接口不一样，都要能震，都没有时要说清楚
import test from 'node:test';
import assert from 'node:assert/strict';
import {site} from '../helpers/node.mjs';

const {haptics,actuators,isMeta}=await site('haptics.mjs');
const QUEST=['meta-quest-touch-plus','oculus-touch-v3'],PICO=['pico-4u','generic-trigger-squeeze-thumbstick'];
const pulser=(log,back=true)=>({pulse:async(v,ms)=>{log.push(['pulse',+v.toFixed(2),ms]);return back;}});
const player=(log,back='complete')=>({playEffect:async(k,o)=>{log.push([k,+o.strongMagnitude.toFixed(2),o.duration]);return back;}});
const source=(gamepad,profiles=PICO,hand='right')=>({handedness:hand,profiles,gamepad});

test('Quest 照旧：只用 pulse，轻重长短不变',()=>{
  const log=[];haptics().play(source({hapticActuators:[pulser(log)],vibrationActuator:player(log)},QUEST),.32,12,.6);assert.deepEqual(log,[['pulse',.19,12]]);
});
test('PICO：只有 vibrationActuator 也能震，太轻太短的提到感觉得到',()=>{
  const log=[],h=haptics(),s=source({vibrationActuator:player(log)});assert.equal(h.play(s,.2,9),40);h.play(s,1,45);assert.deepEqual(log,[['dual-rumble',.4,40],['dual-rumble',1,45]]);
});
test('两种接口都有时都发；是同一个马达就只发一次',()=>{
  const log=[],a=pulser(log);haptics().play(source({hapticActuators:[a],vibrationActuator:player(log)}),1,45);assert.equal(log.length,2);
  log.length=0;haptics().play(source({hapticActuators:[a],vibrationActuator:a}),1,45);assert.equal(log.length,1);
});
test('手柄上没有时，从 getGamepads 里找同一只手的',()=>{
  const log=[],right={hand:'right',hapticActuators:[pulser(log)]},pads=()=>[null,{hand:'left',hapticActuators:[pulser(log)]},{hand:'',vibrationActuator:player(log)},right];
  assert.deepEqual(actuators(source({}),pads),[right.hapticActuators[0]]);
});
test('设置调到 0 就不震',()=>{const log=[];haptics().play(source({vibrationActuator:player(log)}),1,45,0);assert.equal(log.length,0);});
test('PICO 浏览器冒充 Quest 手柄也认得出',()=>{assert.equal(isMeta({profiles:QUEST},'Mozilla/5.0 PICO 4 PicoBrowser'),false);assert.equal(isMeta({profiles:QUEST},'OculusBrowser'),true);assert.equal(isMeta({}),false);});
test('试震：说清楚是发出了、没接口还是被拒绝，出错也不往外抛',async()=>{
  const log=[],h=haptics();assert.equal(h.label,'试一下震动');
  assert.equal(await h.test([source({vibrationActuator:player(log)})]),'sent');h.play(source({vibrationActuator:player(log)}),.4,30);assert.deepEqual(log,[['dual-rumble',1,400]],'长震时不被轻的打断');
  assert.equal(await haptics().test([source({})]),'none');
  const no=haptics();assert.equal(await no.test([source({hapticActuators:[{pulse(){throw Error('x');}}],vibrationActuator:player([],'not-supported')})]),'refused');assert.equal(no.label,'浏览器没让震动');
});
