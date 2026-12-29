const EPS=1e-7;
function upper(events,time){
 let lo=0,hi=events.length;while(lo<hi){const m=(lo+hi)>>>1;if(events[m].t<=time)lo=m+1;else hi=m}return lo;
}
// 只按时刻查表，不留状态，所以往回拖进度和正常播放结果一样。
export function createPlayback(results){
 const events=[...results].map(([note,outcome])=>({note,...outcome})).sort((a,b)=>a.t-b.t);
 const streak=[0];
 for(const e of events)streak.push(e.grade>=7?0:streak.at(-1)+1);
 return {
   comboAt:t=>streak[upper(events,t+EPS)],
   recentAt:(t,window=.38)=>events.slice(upper(events,t-window),upper(events,t+EPS)),
 };
}
export function styleJudgment(e){
 if(e.grade===7)return ['MISS','#ff6989',''];
 const label=e.grade<=2?'PERFECT':e.grade<=5?'GREAT':'GOOD';
 return [e.grade===0?'CRITICAL PERFECT':label,e.grade<=2?'#ffe995':e.grade<=5?'#f59be7':'#a9e9ff',
   e.grade>0&&Math.abs(e.timing??0)>1?(e.timing<0?'FAST':'LATE'):''];
}
