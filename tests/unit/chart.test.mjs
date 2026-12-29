// 谱面解析：我们自己的（chart.mjs，读曲目信息和变速用）和判定内核的（field.mjs，画面和判定用）要读出同一份谱
import test from 'node:test';
import assert from 'node:assert/strict';
import {site} from '../helpers/node.mjs';

const {parseChart,readMaidata}=await site('chart.mjs'),{readChart}=await site('field.mjs');
const wrap=s=>'(120){4}'+s+',,,,E',ours=s=>parseChart(wrap(s),1),engine=s=>readChart(wrap(s),1);
const kinds=s=>ours(s).notes.map(n=>n.kind+(n.star?'·头':'')+(n.brk?'·绝赞':'')+(n.ex?'·EX':'')).sort().join(' ');

const READS=[
  ['点按','1','tap'],['绝赞','1b','tap·绝赞'],['EX','1x','tap·EX'],['双押','1/8','tap tap'],['双押的简写','18','tap tap'],
  ['长条','1h[4:1]','hold'],['绝赞长条（b 在时长前）','1hb[4:1]','hold·绝赞'],['绝赞长条（b 在时长后）','1h[4:1]b','hold·绝赞'],['EX 长条','1hx[4:1]','hold·EX'],['按秒写的长条','1h[#1.5]','hold'],
  ['外屏 Touch','B1','touch'],['中间 Touch','C','touch'],['带烟花的 Touch','Cf','touch'],['Touch 长按','Ch[4:2]','touchhold'],
  ['直线星星','1-5[4:1]','slide tap·头'],['绝赞星星','1-5[4:1]b','slide·绝赞 tap·头'],['星星头是绝赞','1b-5[4:1]','slide tap·头·绝赞'],
  ['折线星星','1V35[4:1]','slide tap·头'],['Wi-Fi','1w5[4:1]','slide tap·头'],['接连两段的星星','1-3-5[4:1]','slide tap·头'],
  ['没有头的星星','1?-5[4:1]','slide'],['星星加点按','1-5[4:1]/8','slide tap tap·头'],['假双押','1`2','tap tap'],
];
for(const [name,src,want] of READS)test('读得出：'+name+'  '+src,()=>{
  assert.equal(kinds(src),want);assert.deepEqual(ours(src).warnings,[]);
  assert.equal(engine(src).notes.length,ours(src).notes.length,'两套解析器的音符数');
});

test('各种星星形状两边都认，数量一致',()=>{
  for(const s of ['1-4','2^4','3>1','3>3','4<2','5v8','6p2','7q3','8pp4','1qq6','2s6','3z7','4V68'])for(const len of ['4:1','8:3','160#8:3','#1.5','0.5##1.5']){
    const src=s+'['+len+']';assert.equal(kinds(src),'slide tap·头',src);assert.equal(engine(src).notes.length,2,src);
  }
});

// BPM 120：一拍半秒。默认等一拍再出发。返回 [两边的出发时刻, 两边的时长]
const span=len=>{const a=ours('1-5['+len+']').notes.find(n=>n.kind==='slide'),b=engine('1-5['+len+']').notes.find(n=>n.kind==='slide');return [[a.t,b.time+b.slideDelay],[a.end-a.t,b.slideDur]];};
const close=(got,want,name)=>got.forEach((x,i)=>assert.ok(Math.abs(x-want)<.002,name+'（'+['求解器','判定内核'][i]+'）：应为 '+want+'，得到 '+x));
test('星星时长的几种写法，两边算出同样的起止时刻',()=>{
  for(const [len,start,dur] of [['4:1',1.5,.5],['8:3',1.5,.75],['#1.5',1.5,1.5],['0.25##1.5',1.25,1.5]]){const [t,d]=span(len);close(t,start,len+' 出发');close(d,dur,len+' 时长');}
});

test('换速度、换分音之后，两边的时刻仍然一致',()=>{
  const src='(150){8}1,2,,3,{16}4,5,6,7,(90){4}8,1/5,2h[2:1],,{12}C,B1,3,E';
  const a=parseChart(src,2.5).notes.map(n=>n.t),b=readChart(src,2.5).notes.map(n=>n.time).sort((x,y)=>x-y);
  assert.equal(a.length,b.length);a.forEach((t,i)=>assert.ok(Math.abs(t-b[i])<.002,'第 '+(i+1)+' 个：'+t+' / '+b[i]));
});

test('“||” 后面的注释和 <HS*> 变速标记不影响两边',()=>{
  const plain='(120){4}1,2,3,\n4,5,E',noisy='(120){4}1,2,3, || 注释里有逗号,1,2,E\n<HS*2.5>4,<HS1.0>5,E';
  for(const f of [parseChart,readChart])assert.equal(f(noisy,1).notes.length,f(plain,1).notes.length);
  assert.deepEqual(parseChart(noisy,1).notes.map(n=>n.t),parseChart(plain,1).notes.map(n=>n.t));
});

test('{#秒数} 分音还不支持，两边都直接说明',()=>{
  for(const f of [parseChart,readChart])assert.throws(()=>f('(120){#0.25}1,2,3,E',1),/\{#秒数\}/);
});

test('空谱面、读不懂的内容会报错，不会悄悄当成能玩',t=>{
  t.mock.method(console,'error',()=>{}); // 判定内核会顺便打印一大段
  for(const src of ['(120){4},,,,E','(120){4}9,0,?,E','随便一段文字'])for(const f of [parseChart,readChart])assert.throws(()=>f(src,1),Error,src);
});

test('形状不规范的星星（真机没有的）也有轨迹可以画',()=>{
  for(const s of ['1-2','1^5','2s5','1V15','1-1']){
    const d=engine(s+'[4:1]'),n=d.bare[0];assert.equal(d.bare.length,1,s);
    for(const u of [0,.25,.5,.75,1])assert.ok(n.track(u).every(Number.isFinite),s+' @'+u);
  }
  const v=engine('1v5[4:1]');assert.equal(v.bare.length,0);assert.equal(v.notes.find(n=>n.kind==='slide').slideSegs[0].type,'-','正对的 v 等于直线');
});

test('maidata：标题、偏移、难度名，跳过空难度',()=>{
  const d=readMaidata('\uFEFF&title=测试曲 A\n&artist=某人\n&first=1.25\n&lv_4=12+\n&inote_4=(120){4}1,2,E\n&inote_5=\n&inote_6=(120){4}3,E\n');
  assert.equal(d.title,'测试曲 A');assert.equal(d.offset,1.25);assert.deepEqual(d.charts.map(c=>[c.id,c.name]),[[4,'EXPERT · 12+'],[6,'Re:MASTER']]);
});

test('一个星星头出几条轨迹：每条都读到',()=>{for(const [src,n] of [['1-5[8:1]*-3[8:1]',2],['1x-5[8:1]*-3[8:1]*-6[8:1]',3]]){assert.equal(engine(src).notes.filter(x=>x.kind==='slide').length,n);assert.equal(engine(src).notes.length,ours(src).notes.length);}});

// 以下是已知两边读得不一样的写法：现在记成 todo，不算失败；哪天修好了这里会报错，提醒你把它挪到上面去
const known=(name,why,check)=>test(name,t=>{let fixed=true;try{check();}catch{fixed=false;}if(fixed)assert.fail('已经修好了，请改成普通的测试');t.todo(why);});
for(const [src,why] of [
  ['1-3[8:1]-5[8:1]','每段各写时长的连续星星：我们当成两条，判定内核当成一条'],
  ['1@-5[4:1]','“@”（头是普通点按的样子）：我们漏掉了头'],['1!-5[4:1]','“!”（没有头、直接出发）：我们多算了一个头'],
])known('音符数还不一致：'+src,why,()=>assert.equal(engine(src).notes.length,ours(src).notes.length));
for(const [len,start,dur,why] of [
  ['240#4:1',1.25,.25,'判定内核的时长没有按 # 前面写的 BPM 算'],['240#2',1.25,2,'判定内核不认“BPM#秒数”，退回成一拍'],['0.25##8:3',1.25,.75,'判定内核不认“秒数##分音”，退回成一拍'],
])known('星星时长还不一致：1-5['+len+']',why,()=>{const [t,d]=span(len);close(t,start,'出发');close(d,dur,'时长');});
known('长条的“BPM#分音”还读不了：1h[240#4:1]','判定内核会丢掉这个长条',()=>assert.equal(engine('1h[240#4:1]').notes.length,1));
