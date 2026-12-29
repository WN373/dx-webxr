const EPS=1e-7;
export function touchGrade(fr){
 if(Math.abs(fr-Math.round(fr*2)/2)<EPS)fr=Math.round(fr*2)/2;
 return fr< -9-EPS||fr>18+EPS?7:fr<=9+EPS?0:fr<10.5?1:fr<12?2:fr<13?3:fr<14?4:fr<15?5:6;
}
