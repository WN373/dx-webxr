// Units are 1/60 s, independent of display refresh rate. Reference:
// https://github.com/Minepig/MaiMuriDX/blob/master/docs/开发笔记.md
// See the sections on Tap, Hold, Touch and Slide 尾判.
export const EPS=1e-7;
export const slideTimeout=33/60;
export const grades=['critical','perfect','perfect','great','great','great','good','miss'];
export function tapGrade(fr,ex=false){
 const d=Math.abs(fr);
 if(d>9+EPS)return 7;
 return ex||d<=1+EPS?0:Math.min(6,Math.ceil(d-EPS)-1);
}
export function slideGrade(fr,tailFrames){
 // The deadline is measured from the *end*. Timing error is measured from entry into the last zone.
 if(fr>tailFrames+33+EPS)return 7;
 const extend=Math.min(36,14+tailFrames/4);
 if(fr>=-Math.max(17,extend)-EPS&&fr<=extend+EPS)return 0;
 if(fr<0)return fr>=-21-EPS?3:fr>=-25-EPS?4:fr>=-29-EPS?5:6;
 return fr<=19+EPS?4:fr<=23+EPS?5:6;
}
export function holdGrade(head,released,total){
 if(total<=EPS)return head;
 const off=released/total;
 if(head===7)return off>.95+EPS?7:6;
 if(off>.67+EPS)return 6;
 if(off>.33+EPS)return head===6?6:3;
 if(head>=3)return 3;
 return off>EPS||head>0?1:0;
}
