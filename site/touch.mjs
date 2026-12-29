// 同一拍里相邻的 Touch 算一组，打中一半以上，其余的跟着算。
// Neighborhood topology follows the documented MaiMuriDX A/B/C/D/E layout.
const pads='ABCDE';
export function adjacentTouch(a,b){
 if(a===b||!a||!b||!pads.includes(a[0])||!pads.includes(b[0]))return false;
 if(a>b)[a,b]=[b,a];
 const x=a[0],y=b[0],i=+a[1],j=+b[1],next=i%8+1;
 if(y==='C')return x==='B';
 if(x==='C')return false;
 if(x===y)return x==='B'&&(j===next||i===j%8+1);
 if(x==='A'&&y==='B'||x==='D'&&y==='E')return i===j;
 return (x==='A'&&(y==='D'||y==='E')||x==='B'&&y==='E')&&(j===i||j===next);
}
export function findTouchGroups(notes){
 const beats=new Map();
 for(const n of notes)if(n.kind==='touch'&&n.area){
   const id=n.touchBatch??n.t;
   if(!beats.has(id))beats.set(id,[]);
   beats.get(id).push(n);
 }
 const groups=[];
 for(const batch of beats.values()){
   if(batch.length<2)continue;
   const counts=new Map();
   for(const n of batch)counts.set(n.area,(counts.get(n.area)??0)+1);
   const unvisited=new Set(batch.filter(n=>counts.get(n.area)===1));
   while(unvisited.size){
     const start=unvisited.values().next().value;unvisited.delete(start);
     const component=[start];
     for(let i=0;i<component.length;i++)for(const n of unvisited)
       if(adjacentTouch(component[i].area,n.area)){unvisited.delete(n);component.push(n)}
     if(component.length>1)groups.push({notes:component,needed:Math.floor(component.length/2)+1});
   }
 }
 return groups;
}
