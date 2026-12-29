// 打中时响什么音、分数和校正。按名字核对音效，不看音频内容，换音色不会影响这里
import assert from 'node:assert/strict';
import {openBlank,pageTest} from '../helpers/browser.mjs';

const TAPS='(300){4}'+Array.from({length:16},(_,i)=>i%8+1).join(',')+',E',MIX='(150){4}1,2x,3b,B1,Cf,4h[4:1],,Ch[4:2],,,5-1[4:1],,,,E';
pageTest('判定音、触碰声、正解音',()=>openBlank({sounds:true}),async(page,t)=>{
  const got=await page.evaluate(async([TAPS,MIX])=>{
    const {KEY,round,playLive}=await import('/tests/fake-xr.mjs');
    // delay：每一下固定晚多少秒；双数音符拍屏幕，单数拍按键；星星只点头，不划
    async function run(src,{delay=0,feel={},end}){
      localStorage.removeItem(KEY('feel'));const {g,notes}=round(src,{seconds:16,end});g.feel.set(feel);await g.start();
      await playLive(g,notes.flatMap((n,i)=>n.kind==='slide'?[]:[{t:n.time+delay,f:late=>g.put('x'+i,{zones:n.area?[n.area[0]==='C'?'C':n.area]:[(i%2?'K':'A')+n.button],ago:late})},{t:(n.kind.endsWith('hold')?n.end:n.time+.05)+delay,f:()=>g.lift('x'+i)}]));
      const heard=__sounds.filter(s=>s.ctx===g.audio),count={},silent=heard.filter(s=>!s.starts.length).map(s=>s.name);for(const s of heard)count[s.name]=(count[s.name]??0)+1;
      const drift=g.drift(),grades={...g.results().count},score=g.hud().score;g.correct();
      return {count,silent,muffled:heard.filter(s=>s.name==='tap'&&s.options.dull>0).length,drift,grades,score,judge:g.feel.o.judge,tuned:g.feel.o.tuned};
    }
    // 一场一场来：同时打的话，机器会忙不过来，拍子就乱了
    const runs={late:()=>run(TAPS,{delay:.04}),mix:()=>run(MIX,{end:7.8}),slight:()=>run(TAPS,{delay:.025}),great:()=>run(TAPS,{delay:.075}),good:()=>run(TAPS,{delay:.125}),fixed:()=>run(TAPS,{delay:.04,feel:{judge:2.4}}),guide:()=>run(TAPS,{feel:{guide:1}}),mute:()=>run(TAPS,{feel:{perfect:0,cueKey:0,cuePad:0}})},out={};for(const k in runs)out[k]=await runs[k]();return out;
  },[TAPS,MIX]);
  for(const [k,r] of Object.entries(got))assert.deepEqual(r.silent,[],k+'：有音效没真正播出来');
  const HEARD={tap:16,key:8,pad:8}; // 每下一声打击音，加一声触碰声
  for(const [k,name,grade,muffled,score] of [['slight','晚 1.5 帧：全是 PERFECT，打击音原样放',1,0,100],['late','晚 2.4 帧：还是 PERFECT',1,0,100],['great','晚 4.5 帧：全是 GREAT，打击音压暗，八成分',3,16,80],['good','晚 7.5 帧：全是 GOOD，打击音压暗，五成分',6,16,50]])
    await t.test(name,()=>{const r=got[k];assert.deepEqual(r.count,HEARD);assert.equal(r.grades[grade],16);assert.equal(r.muffled,muffled);assert.ok(Math.abs(r.score-score)<1e-6,'分数 '+r.score);});
  await t.test('16 下都晚 2.4 帧：量出 2.4，点应用后判定延迟就是 2.4',()=>{const r=got.late;assert.ok(Math.abs(r.drift-2.4)<=.2,'建议 '+r.drift);assert.equal(r.judge,r.drift);assert.equal(r.tuned,1);});
  await t.test('判定延迟调好以后，同样的拍法全是 CRITICAL，不再提示校正',()=>{const r=got.fixed;assert.equal(r.grades[0],16);assert.equal(r.drift,0);assert.ok(Math.abs(r.score-100)<1e-6);});
  await t.test('混合谱：每种音符放各自的音',()=>{
    const {key,pad,...r}=got.mix.count;
    // tap：1 号点按、长条的开头和松手、星星头；touch：B1、Touch 长按的开头和松手
    assert.deepEqual(r,{tap:4,ex:1,break:1,cheer:1,touch:3,firework:1,touch_hold:1,slide:1});assert.equal(key+pad,8);assert.equal(got.mix.grades[7],1,'只漏那条没划的星星');
  });
  await t.test('正解音：每个音符一声，打没打中都响',()=>assert.equal(got.guide.count.answer,16));
  await t.test('音量调到 0 就完全不放',()=>assert.deepEqual(got.mute.count,{}));
});
