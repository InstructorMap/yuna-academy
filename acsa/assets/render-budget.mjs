// Desktop/mobile screen budget. XR framebuffer scale stays under the XR session's control.
export function ratioCap({width,height,dpr=1,mode="auto",lowPower=false}){
 const max=mode==="high"?2:mode==="low"?1:lowPower?1:1.4;
 const pixels=mode==="high"?3200000:mode==="low"||lowPower?1050000:2000000;
 const area=Math.max(1,Number(width)||1)*Math.max(1,Number(height)||1);
 return Math.min(Math.max(.45,Number(dpr)||1),max,Math.sqrt(pixels/area));
}
export function createRenderBudget(options={}){
 let mode=options.mode||"auto",cap=ratioCap(options),ratio=cap,bad=0,good=0,cooldown=0;
 function reset(next={}){options={...options,...next};mode=options.mode||"auto";cap=ratioCap(options);ratio=cap;bad=good=0;cooldown=0;return ratio}
 function resize(next={}){const previousCap=cap;options={...options,...next};cap=ratioCap({...options,mode});ratio=Math.min(cap,ratio>=previousCap-.01?cap:ratio);bad=good=0;return ratio}
 function sample(fps,now){
  if(mode!=="auto"||!Number.isFinite(fps)||!Number.isFinite(now)||now<cooldown)return ratio;
  if(fps<26){bad++;good=0}else if(fps>=53){good++;bad=0}else{bad=good=0}
  if(bad>=2){ratio=Math.max(Math.min(cap,.65),ratio-.15);bad=good=0;cooldown=now+4000}
  else if(good>=3){ratio=Math.min(cap,ratio+.1);bad=good=0;cooldown=now+6000}
  return ratio
 }
 function suspend(){bad=good=0}
 return {reset,resize,sample,suspend,get ratio(){return ratio},get cap(){return cap}}
}
