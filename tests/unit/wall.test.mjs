// 贴墙：定位、徒手输入、面板、暂停、断追踪、手动定位和成绩页，用假的头显数据一步步走
import test from 'node:test';
import assert from 'node:assert/strict';
import {site} from '../helpers/node.mjs';

test('贴墙全流程',async t_=>{
const T=await import('three'),{locate,wallMode}=await site('wall.mjs')
const V=(...a)=>new T.Vector3(...a)
const noop=()=>{}
const ctx=new Proxy({},{get:(o,k)=>o[k]||noop})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const left=V(-.2,1.35,0),right=V(.2,1.35,0),eye=V(0,1.55,.48)
let hits=0
const db=new Map();globalThis.localStorage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};const game={feel:(await site('feel.mjs')).feel(),sample:noop,drift:noop,mode:'idle',speed:()=>6,armed:()=>true,put(){hits++},lift:noop,gliding:()=>false,refresh:noop,pause(){this.mode='paused'},start(){this.mode='playing'}}
const menu={get:()=>({tracks:['one'],diffs:['expert'],diff:0,track:0})}
const wall=wallMode(game,{scr:{tex:new T.Texture()},pads:Array.from({length:8},()=>new T.MeshStandardMaterial())},menu)
const source=(handedness,v)=>({handedness,hand:new Map([['index-finger-tip',v]])})
const frame={session:{inputSources:[source('left',left),source('right',right)]},getViewerPose:()=>({transform:{position:eye,orientation:new T.Quaternion()}}),getJointPose:j=>({transform:{position:j}})}
const ref={},step=t=>wall.update(t,frame,ref)
assert.equal(locate(left,right,eye,frame,ref).matched,false)
frame.detectedPlanes=[{orientation:'vertical',semanticLabel:'wall',polygon:[V(-1,0,-1),V(1,0,-1),V(1,0,1),V(-1,0,1)]}]
frame.getPose=()=>({transform:{position:V(0,1.35,0),orientation:new T.Quaternion().setFromAxisAngle(V(1,0,0),Math.PI/2)}})
assert(locate(left,right,eye,frame,ref).matched)
assert(!locate(V(-.2,1.35,.14),V(.2,1.35,.14),eye,frame,ref))
step(10);step(1150);right.x=0;step(1200);step(1750)
left.z=right.z=.1;step(2700);step(2800);assert.equal(hits,0)
const panel=wall.scene.children[0].children.find(c=>c.userData.spot),sheet=wall.scene.children[0].children[0]
let t=2800
const poke=(fn)=>{for(const z of [.075,0,0,.075]){right.copy(fn(z));t+=75;step(t)}}
const tap=id=>poke(z=>panel.localToWorld(panel.userData.spot(id,z)))
tap('audio');tap('opt:music+');assert.equal(game.feel.o.music,.8)
tap('touch');tap('choice:glow:2');assert.equal(game.feel.o.glow,2)
tap('timing');tap('opt:judge-');assert.equal(game.feel.o.judge,-.1)
assert.equal(game.feel.o.wallLearn,1)
tap('choice:wallLearn:0');assert.equal(game.feel.o.wallLearn,0)
assert.equal((await site('feel.mjs')).feel().o.wallLearn,0)
tap('choice:wallLearn:1');assert.equal(game.feel.o.wallLearn,1)
tap('choice:wallLearn:0');tap('defaults');assert.equal(game.feel.o.wallLearn,1)
tap('logs');assert(sheet.visible)
poke(z=>sheet.localToWorld(V(.32,.213,z)));assert(!sheet.visible)
right.set(0,1.35,.006);step(t+=100);step(t+=920);assert.equal(hits,2);assert.equal(game.mode,'playing')
let presses=0,resumes=0;const down=new Set()
game.put=id=>{if(!down.has(id))presses++;down.add(id)}
game.lift=id=>down.delete(id)
game.exit=()=>game.mode='idle'
game.resume=()=>{resumes++;game.mode='playing'}
right.x=.26
for(let i=0;i<24;i++){right.z=.006;step(t+=12);right.z=.020;step(t+=12)}
assert.equal(presses,24)
right.z=.007;step(t+=12);assert.equal(presses,25)
const hands=frame.session.inputSources
frame.session.inputSources=hands.slice(0,1);step(t+=13);assert(down.has('righth0'))
frame.session.inputSources=hands;step(t+=13);assert.equal(presses,25)
frame.session.inputSources=hands.slice(0,1);step(t+=12);step(t+=66);assert(!down.has('righth0'))
frame.session.inputSources=hands;right.x=0;game.pause();step(t+=15);step(t+=1100);assert.equal(resumes,0)
right.z=.09;step(t+=15);right.z=.005;step(t+=15);step(t+=910);assert.equal(resumes,1)
game.mode='loading';const view=frame.getViewerPose;frame.getViewerPose=()=>null;step(t+=15);assert.equal(game.mode,'idle')
frame.getViewerPose=view;game.mode='playing'
t_.diagnostic('24 strikes, short gap, long gap, pause rearm and load interruption passed')
frame.session.inputSources=[{gamepad:{}}];step(t+=100);step(t+=520);assert.equal(game.mode,'paused')
let why
game.exit=reason=>{why=reason;game.mode='idle'}
frame.session.inputSources=hands;right.z=.08;step(t+=90);tap('discard')
assert.equal(why,'discard');assert.equal(game.mode,'idle')
game.mode='paused';step(t+=120);tap('quit');assert.equal(why,undefined);assert.equal(game.mode,'idle')
wall.stop()
t_.diagnostic('wall calibration, input, pause passed')
const scores=await site('scores.mjs')
for(const mode of ['网页','VR','贴墙'])scores.record({title:'Test'},{name:'Expert',src:'chart'},{score:99.932,best:31,count:{0:31}},mode,6)
const h=JSON.parse(db.get('dx-webxr-scores'));assert.equal(h.length,3);assert.equal(h[0].mode,'贴墙');assert.equal(h[0].id,h[2].id);t_.diagnostic('personal score reload passed')

const table=(await site('board.mjs')).scoreBoard()
table.open([...h,...h,...h])
const next=V(.29,-.22,.045);assert.equal(table.hit(next).id,'list:next')
table.press('next');assert(!table.hit(next).id);table.press('best')
assert.equal(scores.ranked(h,'',true).length,1)
assert.equal(scores.ranked(h,'贴墙',false).length,1)
t_.diagnostic('menu, sheet pagination and filters passed')

// A wall elsewhere must not validate this pose. Require an explicit manual selection.
const other=frame.getPose
frame.getPose=()=>{const pose=other();pose.transform.position.z=-1;return pose}
left.set(-.2,1.35,0);right.set(.2,1.35,0)
const plane=wall.scene.children[0]
wall.begin();step(t+=20);step(t+=1200);assert.equal(plane.visible,false)
assert(!locate(left,right,eye,frame,ref))
assert.equal(locate(left,right,eye,frame,ref,true).matched,false)
hands[1].hand.set('thumb-tip',right.clone());step(t+=50);step(t+=1100);step(t+=1500)
hands[1].hand.delete('thumb-tip');step(t+=45);assert(plane.visible)
step(t+=1150);right.x=0;step(t+=90);step(t+=550)
left.z=right.z=.09;step(t+=950);step(t+=65);assert(panel.visible)
wall.begin(true);left.z=right.z=0;right.x=.2;step(t+=110);assert(plane.visible)
wall.begin(false);step(t+=110);assert(!plane.visible)
frame.getPose=other;step(t+=50);step(t+=1120);assert(plane.visible)
frame.detectedPlanes=[];step(t+=30);assert(!plane.visible)
step(t+=1200);assert(!plane.visible)
t_.diagnostic('Wall pause choices, unrelated scan rejection, pinch switch, manual entry and re-verification passed')
});
