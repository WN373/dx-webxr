// 个人成绩：每一局都记下来，只存在这个浏览器里。
import {slot} from './edition.mjs';
const key=slot('scores');
let cache=[],failed=false;
export function history(){
  if(!failed)try{const rows=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(rows))cache=rows;}catch{failed=true;}
  return cache;
}
export function chartKey(track,chart){
  let h=2166136261;
  for(const c of String(chart.src))h=Math.imul(h^c.charCodeAt(0),16777619);
  return [track.title,chart.name,h>>>0].join('|');
}
export function record(track,chart,result,mode,speed){
  const rows=history(),id=chartKey(track,chart);
  const entry={id,partial:!!result.partial,stopMs:result.stopMs,title:track.title,diff:chart.name,time:Date.now(),mode,speed,score:result.score,best:result.best,count:{...result.count}};
  cache=[entry,...rows];
  try{localStorage.setItem(key,JSON.stringify(cache));}catch{failed=true;}
  return !failed;
}
export const percent=n=>n.toFixed(4)+'%';
export function ranked(all,mode,best){
  const rows=all.filter(r=>!mode||r.mode===mode);
  if(!best)return rows;
  const top=new Map();
  for(const r of rows){
    if(!r.partial&&(!top.has(r.id)||r.score>top.get(r.id).score))top.set(r.id,r);
  }
  return [...top.values()].sort((a,b)=>b.time-a.time);
}
export function bindScores(){
  const $=id=>document.getElementById(id),dialog=$('scores'),list=$('rounds');
  function draw(){
    const rows=ranked(history(),$('filter').value,false),best=ranked(rows,'',true),top=new Set(best);
    const view=$('group').value;
    const visible=view==='best'?best:view==='partial'?rows.filter(r=>r.partial):rows;
    $('stats').textContent=rows.length+' 局 · '+new Set(rows.map(r=>r.id)).size+' 张谱面'+(failed?' · 存储不可用，新成绩仅本次可见':' · 本机成绩');
    list.replaceChildren();
    if(!visible.length){list.textContent=rows.length?'当前筛选下没有记录。':'还没有游玩记录。';return;}
    const table=document.createElement('table'),head=table.createTHead().insertRow(),body=table.createTBody();
    for(const t of ['曲目 / 谱面','达成率','连击','CRIT','PERF','GR','GD','MISS','模式 / 流速','时间']){
      const th=document.createElement('th');th.textContent=t;head.append(th);
    }
    for(const r of visible){
      const row=body.insertRow(),c=r.count;
      const cell=(text,sub)=>{const e=row.insertCell();e.textContent=text;if(sub){const x=document.createElement('small');x.textContent=sub;e.append(x);}return e;};
      cell(r.title,r.diff);cell(r.partial?'未完成':percent(r.score),r.partial?'打到 '+Math.floor(r.stopMs/1000)+' 秒':top.has(r)?'谱面最佳':'');
      cell(r.best,!r.partial&&c[7]===0?'全连':'');
      for(const k of [0,1,3,6,7])cell(c[k]);
      cell(r.mode,'×'+r.speed);
      const d=new Date(r.time);cell(d.toLocaleDateString('zh-CN'),d.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}));
    }
    list.append(table);
  }
  $('personal').onclick=()=>{draw();dialog.showModal();};
  $('filter').onchange=$('group').onchange=draw;
  $('closeScores').onclick=()=>dialog.close();
  return ()=>{$('personal').textContent='个人成绩'+(history().length?' · '+history().length+' 局':'')+(failed?'（临时）':'');};
}
