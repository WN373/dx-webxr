// 判定内核认不认得真机上的全部星星形状，每个起点都试
import test from 'node:test';
import assert from 'node:assert/strict';
import {site} from '../helpers/node.mjs';

const E=await site('vendor/maiengine.mjs'),L={cx:0,cy:0,radius:1},ALL=[1,2,3,4,5,6,7,8];
// 从 1 号键出发时合法的终点；其他起点跟着转
const ENDS={'-':[3,4,5,6,7],'^':[2,3,4,6,7,8],'<':ALL,'>':ALL,v:[2,3,4,6,7,8],p:ALL,q:ALL,pp:ALL,qq:ALL,s:[5],z:[5],w:[5]},BEND={3:[5,6,7,8],7:[2,3,4,5]};
const turn=(k,from)=>(k+from-2)%8+1;
function slide(shape){
  const d=E.parseMaidata('&title=x\n&first=1\n&lv_5=1\n&inote_5=(120){4}'+shape+'[4:1],,,E').difficulties[0],n=d?.notes.find(n=>n.kind==='slide');
  assert.ok(n,shape+' 没读出星星');return n;
}
function check(from,shape,to){
  const n=slide(shape),s=n.slideSegs[0],chains=E.isWifi(s)?E.wifiRays(s).map(r=>E.barChain(r,L)):[E.barChain(s,L)];
  assert.equal(chains.length,E.isWifi(s)?3:1,shape);for(const c of chains)assert.ok(c?.length>3,shape+' 没有轨迹');
  const a=E.pointAlongPath(0,n.slideSegs,L),z=E.pointAlongPath(1,n.slideSegs,L);
  for(const [p,key] of [[a,from],[z,to]]){const g=(key-.5)*Math.PI/4;assert.ok(Math.hypot(p.x-Math.sin(g),p.y+Math.cos(g))<.06,shape+' 的端点不在 '+key+' 号键上');}
}
for(const [type,ends] of Object.entries(ENDS))test('星星 '+type+'：8 个起点 × '+ends.length+' 个终点都有轨迹，首尾落在键位上',()=>{
  for(const from of ALL)for(const e of ends){const to=turn(e,from);check(from,from+type+to,to);}
});
test('星星 V：两种折点 × 4 个终点',()=>{
  for(const from of ALL)for(const mid of [3,7])for(const e of BEND[mid]){const to=turn(e,from);check(from,from+'V'+turn(mid,from)+to,to);}
});
