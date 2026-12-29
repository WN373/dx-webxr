// 谱面预览的“自动打满”
import test from 'node:test';
import assert from 'node:assert/strict';
import {site} from '../helpers/node.mjs';

const {readChart,autoplay}=await site('field.mjs'),{songTrack}=await site('song.mjs'),track=songTrack(null);
test('每个音符都在该打的时刻算数：点按在开头，长条和星星在结尾，星星头在按下的那一刻',()=>{
  const d=readChart('(120){4}1,2h[4:2],,,3-7[4:1],,,,B1,,E',1),a=autoplay(d),of=k=>d.notes.find(n=>n.kind===k);
  for(const k of ['tap','hold','slide','touch'])assert.equal(a.main.get(of(k).src).t,of(k).end,k);
  assert.equal(a.head.get(of('slide-head').src).t,of('slide-head').time);assert.ok(of('hold').end>of('hold').time);
  assert.equal(a.main.size+a.head.size,d.notes.length);
});
for(const c of track.charts)test('内置谱“'+c.name+'”：连击从 0 数到满，往回拖进度也对',()=>{
  const d=readChart(c.src,track.offset),a=autoplay(d),mid=a.end/2,half=d.notes.filter(n=>(n.kind==='slide-head'?n.time:n.end)<=mid).length;
  assert.equal(a.comboAt(0),0);assert.equal(a.comboAt(a.end+1),d.notes.length);assert.equal(a.comboAt(mid),half);assert.equal(a.comboAt(0),0);
  assert.ok(a.recentAt(a.end).length>0);assert.equal(a.recentAt(a.end+1).length,0);
});
test('内置谱三档都没有读不懂的地方',async()=>{
  const {parseChart}=await site('chart.mjs');for(const c of track.charts)assert.deepEqual(parseChart(c.src,track.offset).warnings,[]);
});
