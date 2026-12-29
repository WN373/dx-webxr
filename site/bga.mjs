// 以谱面时钟为准。关闭时取消下载并释放视频，加载失败不影响打歌。
export function backgroundVideo(redraw,failed){
  let video=null,request=null,visible=false;
  function clear(){
    request?.abort();request=null;visible=false;
    if(!video)return;
    video.onloadeddata=video.onseeked=video.onerror=null;
    video.pause();URL.revokeObjectURL(video.src);
    video.removeAttribute('src');video.load();video=null;
  }
  async function set(source){
    clear();redraw();
    if(!source)return;
    const token=request=new AbortController();
    const fail=()=>{if(request===token){clear();failed();}};
    try{
      // 有的静态站不支持按字节读取，转成本地 URL 后拖进度也能准确定位。
      let blob;
      if(typeof source==='function')blob=source();
      else{
        const response=await fetch(source,{signal:token.signal});
        if(!response.ok)throw Error('视频加载失败');
        blob=await response.blob();
      }
      if(request!==token)return;
      const v=video=document.createElement('video');
      v.muted=true;v.playsInline=true;v.disablePictureInPicture=true;
      v.onloadeddata=v.onseeked=redraw;v.onerror=fail;
      v.src=URL.createObjectURL(blob);
    }catch{fail();}
  }
  function sync(time,playing,show=true){
    const v=video;if(!v)return;
    visible=show;
    if(!show||!playing){if(!v.paused)v.pause();}
    if(!show||v.readyState<1)return;
    const t=Math.max(0,time);
    if(t>=v.duration){visible=false;if(!v.paused)v.pause();return;}
    if(!v.seeking&&Math.abs(v.currentTime-t)>(playing ? .18 : .035))v.currentTime=t;
    if(playing&&v.paused)v.play().catch(e=>{if(e.name!=='AbortError'&&v===video)v.onerror();});
  }
  return {set,sync,get frame(){return visible&&video?.readyState>=2?video:null;}};
}
