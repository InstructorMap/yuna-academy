// Browser capabilities are probed locally. No permissions or sessions requested.
export function probeGraphics(create=()=>document.createElement("canvas")){
 let gl;
 try{gl=create().getContext("webgl2");return !!gl&&!gl.isContextLost()}
 catch{return false}
 finally{try{gl?.getExtension("WEBGL_lose_context")?.loseContext()}catch{}}
}
export function clockHold(check,field){
 return check?"Pausa · comprobación":field?"Pausa · ajuste de escena":""
}
export async function timedStage(task,ms=15000){
 let timer,expired=false;
 try{return await Promise.race([Promise.resolve(task).then(result=>{
  if(expired){result?.dispose?.();return}
  return result
 }),new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(Error("Tiempo de carga agotado"))},ms)})])}
 finally{clearTimeout(timer)}
}
export function modeState(id,mode,ready,blocked,active,immersive,vr){
 return {pressed:ready&&(id===mode||(id==="ar"&&["native","camera"].includes(mode))),
 disabled:blocked||(!ready&&id!=="3d")||(id==="gear"&&(!active||immersive))||(id==="vr"&&!vr)}
}
