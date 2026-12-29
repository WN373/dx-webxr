// 导入谱包：zip（.adx）、单独的 maidata.txt、坏文件、超限
import test from 'node:test';
import assert from 'node:assert/strict';
import {site} from '../helpers/node.mjs';
import {beeps,maidata,pack,taps,zip} from '../helpers/fixtures.mjs';

const {unpack}=await site('import.mjs'),{parseChart}=await site('chart.mjs');

test('生成的 .adx：标题、难度、声音都在',async()=>{
  const [t,...more]=unpack(await pack({charts:{4:taps(10),5:taps(20)}}),'a.adx');
  assert.equal(more.length,0);assert.equal(t.title,'测试曲 A');assert.equal(t.sourceName,'a.adx');assert.deepEqual(t.charts.map(c=>c.id),[4,5]);
  assert.equal(parseChart(t.charts[1].src,t.offset).notes.length,20);
  assert.equal(t.audio.type,'audio/wav');assert.deepEqual(new Uint8Array(await t.audio.arrayBuffer()),beeps());
});
test('一个包里几首歌，各配各的声音；系统垃圾文件不算',async()=>{
  const list=unpack(await zip({'合集/甲/maidata.txt':maidata({title:'测试曲 A'}),'合集/甲/track.mp3':new Uint8Array([1]),'合集/甲/别的.ogg':new Uint8Array([9,9]),'合集/乙/maidata.txt':maidata({title:'测试曲 B'}),'合集/乙/track.ogg':new Uint8Array([2,2]),
    '__MACOSX/合集/甲/maidata.txt':maidata({title:'垃圾'}),'合集/甲/._maidata.txt':'垃圾','合集/甲/bg.png':new Uint8Array(50)}),'b.zip');
  const by=Object.fromEntries(list.map(t=>[t.title,t.audio]));assert.deepEqual(Object.keys(by).sort(),['测试曲 A','测试曲 B']);
  assert.equal(by['测试曲 A'].size,1);assert.equal(by['测试曲 A'].type,'audio/mpeg');assert.equal(by['测试曲 B'].size,2);assert.equal(by['测试曲 B'].type,'audio/ogg');
});
test('没有声音也能导入；只有 maidata.txt 也行',async()=>{
  assert.equal(unpack(await zip({'maidata.txt':maidata()}),'a.adx')[0].audio,null);
  const [t]=unpack(new TextEncoder().encode(maidata({title:'测试曲 C'})),'测试曲 C.txt');assert.equal(t.title,'测试曲 C');assert.equal(t.audio,null);assert.equal(t.charts.length,1);
});
test('空难度的歌不会出现在列表里',async()=>{
  assert.deepEqual(unpack(await zip({'maidata.txt':'&title=空\n&inote_4=\n'}),'a.adx'),[]);
});
test('不是谱包、包里没有谱面、坏掉的 zip，都会报错',async()=>{
  assert.throws(()=>unpack(new Uint8Array([1,2,3,4]),'a.adx'),/不是 ZIP/);
  assert.throws(()=>unpack(new Uint8Array(0),'a.adx'),/不是 ZIP/);
  const none=await zip({'readme.md':'没有谱面'});assert.throws(()=>unpack(none,'a.adx'),/maidata\.txt/);
  const cut=(await pack()).slice(0,300);assert.throws(()=>unpack(cut,'a.adx'),Error);
});
test('太大的包直接拒绝，不会先去解压',async()=>{
  const MB=1024*1024;assert.throws(()=>unpack(new Uint8Array(96*MB+1),'a.adx'),/超过 96 MB/);
  const many=Object.fromEntries(Array.from({length:201},(_,i)=>[i+'.wav',new Uint8Array(1)]));
  await assert.rejects(async()=>unpack(await zip({...many,'maidata.txt':maidata()}),'a.adx'),/太多/);
  // 压得很小、解开很大：几十 KB 的包，里面是 97 MB 的静音
  const bomb=await zip({'maidata.txt':maidata(),'track.wav':new Uint8Array(97*MB)},{level:1});
  assert.ok(bomb.length<MB);assert.throws(()=>unpack(bomb,'a.adx'),/解压后.*超过 96 MB/);
});
