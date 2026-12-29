// 触点怎么算成感应区和按键。坐标以判定圈半径为 1，y 向上；a 是第几个键位（1 是 1 号键正中，1.5 是 1、2 号之间）
import test from 'node:test';
import assert from 'node:assert/strict';
import {site} from '../helpers/node.mjs';

const {keyAt,zonesAt,touchPanel}=await site('panel.mjs');
const at=(a,r,o={})=>{const g=(a-.5)*Math.PI/4;return {x:Math.sin(g)*r,y:Math.cos(g)*r,...o};},HAND=.05,GRIP=.152; // 手指大约这么粗；手柄的触点半径 4 厘米
const list=s=>[...s].sort().join(' ');

test('按键：拍在按键上算那一个，八个方向都对',()=>{
  for(let b=1;b<=8;b++)for(const r of [1.14,1.22,1.3,1.48]){assert.equal(keyAt(at(b,r)),b);assert.equal(keyAt(at(b+.25,r)),b);assert.equal(keyAt(at(b-.25,r)),b);}
});
test('按键：拍在两个按键之间的隔块上、拍在外面，都不算',()=>{
  for(let b=1;b<=8;b++)for(const r of [1.14,1.22,1.3,1.48])for(const off of [.4,.5,.6])assert.equal(keyAt(at(b+off,r)),0,b+off+' @'+r);
  for(const r of [0,.5,1,1.08,1.6,2])assert.equal(keyAt(at(1,r)),0,'半径 '+r);
});
test('按键：已经按住的，手抖出去三厘米以内不算松开，再远才算',()=>{
  const p=touchPanel();p.set('手',at(1,1.3,{r:HAND}));assert.ok(p.held(1));
  // 判定圈半径约 26 厘米：0.1 约 2.6 厘米，0.2 约 5 厘米
  p.set('手',at(1,1.52+.1,{r:HAND}));assert.ok(p.held(1),'往外 2.6 厘米');p.set('手',at(1,1.52+.2,{r:HAND}));assert.ok(!p.held(1),'往外 5 厘米');
  assert.equal(keyAt(at(1,1.62)),0,'没按住时，同样的位置不算拍到');
});
test('按键和屏幕互不串：拍按键不碰屏幕区，拍屏幕不按按键',()=>{
  const p=touchPanel(),k=p.set('手',at(3,1.3,{r:HAND}));assert.deepEqual(k.keys,[3]);assert.deepEqual(k.areas,[]);assert.deepEqual(k.buttons,[3]);assert.ok(k.key);p.lift('手');
  const s=p.set('手',at(3,.86,{r:HAND}));assert.deepEqual(s.keys,[]);assert.ok(s.areas.includes('A3'));assert.deepEqual(s.buttons,[3]);assert.ok(!s.key);
});
test('屏幕：手柄正好拍在两个 A 区中间才会两个一起，偏一点就只算一个；手指细，不会一次碰两个',()=>{
  const A=(a,r)=>[...zonesAt(at(a,.86,{r}))].filter(z=>z[0]==='A').sort().join();
  for(let b=1;b<=8;b++){const next=b%8+1;
    assert.equal(A(b+.5,GRIP),['A'+b,'A'+next].sort().join());assert.deepEqual(touchPanel().set('手柄',at(b+.5,.86,{r:GRIP})).buttons.sort(),[b,next].sort());
    for(const off of [0,.25,-.25])assert.equal(A(b+off,GRIP),'A'+b,'偏 '+off);assert.ok(A(b+.5,HAND).length<4);
  }
});
test('屏幕：中心和内圈',()=>{
  assert.equal(list(zonesAt({x:0,y:0})),'C');for(let b=1;b<=8;b++)assert.equal(list(zonesAt(at(b,.48))),'B'+b);
});
test('手机上落在缝里的手指算最近的区；鼠标不补',()=>{
  let gap=null;for(let a=1;a<2&&!gap;a+=.01)for(let r=.2;r<1.05&&!gap;r+=.01)if(!zonesAt(at(a,r)).size)gap=at(a,r);
  assert.ok(gap,'盘面上应当有缝');assert.equal(zonesAt({...gap,soft:true}).size,1);assert.equal(zonesAt(gap).size,0);
});
test('两只手压同一个键：先抬的那只不影响另一只，第二只手拍下去算新的一下',()=>{
  const p=touchPanel();p.set('左手1',at(1,1.3));const e=p.set('右手1',at(1,1.3));assert.deepEqual(e.buttons,[1]);
  p.lift('左手1');assert.ok(p.held(1));p.lift('右手1');assert.ok(!p.held(1));
});
test('同一只手的第二根手指落在同一个键上，不算又按了一下',()=>{
  const p=touchPanel();p.set('righth0',at(1,1.3));assert.deepEqual(p.set('righth1',at(1.1,1.3)).buttons,[]);
});
test('不动就不会重复触发，清空后全部松开',()=>{
  const p=touchPanel(),q=at(2,1.3);assert.ok(p.set('手',q).fresh);const e=p.set('手',q);assert.ok(!e.fresh);assert.deepEqual(e.buttons,[]);p.clear();assert.ok(!p.held(2));
});
