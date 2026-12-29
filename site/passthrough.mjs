// Three 在 alpha-blend 会话里强制透明清屏。用远处的球壳填满游戏厅的缝隙，
// 半透时只压暗真实背景，保持盘面、手和菜单的亮度。
import * as T from 'three';
export function environment(world,hall){
  const sky=world.background,haze=world.fog.density;
  const shell=new T.Mesh(new T.SphereGeometry(26,24,16),new T.MeshBasicMaterial({
    side:T.BackSide,transparent:true,depthWrite:false,fog:false,toneMapped:false
  }));
  shell.renderOrder=-100;
  shell.visible=false;
  world.add(shell);
  let available=false,level=0;
  function set(value){
    level=available?value:0;
    hall.visible=!level;
    world.background=level?null:sky;
    world.fog.density=level?0:haze;
    shell.visible=available&&level<1;
    shell.material.color.copy(sky);
    if(level)shell.material.color.setHex(0x000000);
    shell.material.opacity=1-level;
  }
  return {
    start(session,mixed){
      available=session.environmentBlendMode==='alpha-blend';
      set(mixed?1:0);
    },
    end(){available=false;set(0);},
    get level(){return level;},
    choose(id){if(available)set({'env:hall':0,'env:dim':.5,'env:full':1}[id]??level);},
    rows(){return available?[[{id:'env:hall',t:'游戏厅',on:!level},{id:'env:dim',t:'暗透视',on:level===.5},{id:'env:full',t:'全透视',on:level===1}]]:[];}
  };
}
