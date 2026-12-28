// The simulation engine is the sole owner of interventions. This layer
// only previews a placement until an explicit confirmation.
import {canConfirmContact,contactAction} from "./clinical-interaction.mjs?v=2";
const names={mask:"Máscara",screen:"Monitor"};
export function withinTarget(x,y,r){return [x,y,r].every(Number.isFinite)&&r>0&&x*x+y*y<=r*r}
export function smoothPinch(prev,next,dt){
 if(!prev||dt<=0||dt>120||prev.distanceToSquared(next)>.0144)return next;
 return prev.lerp(next,1-Math.exp(-dt/32))
}
export function createPlacement(T,host,scene,camera,parts,state,act){
 const layer=document.createElement('div'),bar=document.createElement('div'),target=document.createElement('button'),note=document.createElement('span');
 layer.style.cssText="position:absolute;inset:0;pointer-events:none;z-index:3;overflow:hidden";
 bar.style.cssText="position:absolute;bottom:calc(var(--base,10px) + 74px);left:50%;transform:translateX(-50%);display:flex;gap:5px;padding:4px;border:1px solid #87adbd70;border-radius:16px;background:#061d2ee8;pointer-events:auto";
 note.style.cssText="position:absolute;top:max(15%,58px);left:50%;transform:translateX(-50%);background:#061d2ee8;border-radius:12px;padding:6px 10px;font:600 13px system-ui;text-align:center;color:white;width:max-content;max-width:84%";
 note.setAttribute('role','status');
 target.type="button";target.setAttribute('aria-label','Colocar en la zona marcada');
 target.style.cssText="position:absolute;transform:translate(-50%,-50%);padding:0;min-width:0;min-height:0;border:2px dashed #8affec;border-radius:50%;background:#36e6c926;box-shadow:0 0 0 4px #061d2e66;pointer-events:auto;touch-action:none";
 layer.className="xr-bedside-tools";
 const style=document.createElement("style");
 style.textContent=`
 .xr-bedside-tools [hidden]{display:none!important}
 #ux-workspace.xr-live:has(.xr-bedside-tools:not([hidden])>div:not([hidden])) .xr-notices{bottom:calc(var(--base) + 135px)}
 #ux-workspace.xr-live:has(.ux-side:not([hidden]),.xr-chat[open],.xr-menu[open]) .xr-bedside-tools{visibility:hidden}
 @media(max-height:500px) and (min-width:560px){
  .xr-bedside-tools>div{left:10px!important;top:45%;transform:translateY(-50%)!important;bottom:auto!important;flex-direction:column}
  #ux-workspace.xr-live:has(.xr-bedside-tools:not([hidden])) .xr-notices{bottom:calc(var(--base) + 73px)}
 }`;
 layer.append(bar,target,note,style);host.append(layer);layer.hidden=true;
 let tool=null,ghost=null,placed=false,drag=null,aim=null,point=null,until=0,enabled=false;
 const anchor=new T.Vector3(),projected=new T.Vector3(),pos=new T.Vector3(),cam=new T.Vector3(),quat=new T.Quaternion();
 function say(msg,ms=0){note.textContent=msg;note.hidden=!msg;until=ms?performance.now()+ms:0}
 function button(text,fn){
  const b=document.createElement('button');b.type='button';b.textContent=text;
  b.style.cssText="font:650 14px system-ui;white-space:nowrap;min-height:44px;width:auto;padding:0 14px;color:white;background:#164362;border:0;border-radius:12px;touch-action:none";
  b.onclick=fn;bar.append(b);return b
 }
 const choices=Object.keys(names).map(id=>button(names[id],()=>start(id)));
 const confirm=button("Confirmar",()=>{
  if(!enabled||!placed||!tool||!aim||!allowed(tool))return reset();
  const id=tool;reset();
  const result=act(contactAction(id),{tool:id,source:"bedside-contact"});
  say(result?.ok?names[id]+" · conexión registrada":result?.detail||"Revisá el estado del caso",3000)
 });
 confirm.style.background='#086855';
 const cancel=button("Cancelar",()=>reset());
 function allowed(id){return canConfirmContact(state(),id,true,true)}
 function paint(){
  choices.forEach((b,i)=>{b.hidden=!!tool;b.disabled=!allowed(Object.keys(names)[i]);b.style.opacity=b.disabled?".49":"1"});
  bar.hidden=!tool&&choices.every(b=>b.disabled);handle.hidden=!tool||placed;cancel.hidden=!tool;confirm.hidden=!placed;target.hidden=!tool||placed||!aim;
 }
 function reset(){
  if(ghost)ghost.removeFromParent();
  ghost=null;tool=null;placed=false;drag=aim=point=null;say("");paint()
 }
 function start(id){
  if(!enabled||!allowed(id))return;
  reset();const source=parts(id);if(!source)return;
  ghost=source.clone(true);scene.add(ghost);ghost.visible=true;
  source.getWorldPosition(anchor);source.getWorldQuaternion(quat);ghost.quaternion.copy(quat);
  tool=id;ghost.visible=false;say("Tocá el círculo o arrastrá «Mover» hasta él");paint()
 }
 function place(){if(!aim||!tool)return;placed=true;drag=point=null;ghost.position.copy(anchor);say(names[tool]+" en posición · confirmá para registrar");paint()}
 // The target accepts a single tap. A drag starts on the instrument handle.
 target.onclick=place;
 const handle=button("Mover",null);handle.style.cssText+=";touch-action:none;background:#006e78";
 handle.onpointerdown=e=>{if(!tool||placed||drag!==null)return;drag=e.pointerId;handle.setPointerCapture(drag);move(e)};
 function move(e){if(e.pointerId!==drag)return;const r=layer.getBoundingClientRect();point={x:e.clientX-r.left,y:e.clientY-r.top}}
 handle.onpointermove=move;
 handle.onpointerup=e=>{
  if(e.pointerId!==drag)return;move(e);drag=null;
  if(aim&&withinTarget(point.x-aim.x,point.y-aim.y,aim.r))place();
  else{point=null;say("Fuera de la zona · volvé a intentarlo")}
 };
 handle.onpointercancel=handle.onlostpointercapture=e=>{if(e.pointerId===drag){drag=point=null}};
 function update(show){
  if(!show){if(enabled)reset();enabled=false;layer.hidden=true;return null}
  if(!enabled){enabled=true;layer.hidden=false;reset()}
  if(tool&&!allowed(tool))reset();
  if(until&&performance.now()>until)say("");
  handle.hidden=!tool||placed;
  if(!tool)return null;
  camera.updateMatrixWorld();projected.copy(anchor).project(camera);
  const w=host.clientWidth,h=host.clientHeight,r=Math.min(46,Math.max(24,h*.085));
  const x=(projected.x+1)*w*.5,y=(1-projected.y)*h*.5;
  if(projected.z>1||projected.z< -1||x<r||x>w-r||y<r||y>h-58){reset();say("Centrá al paciente y volvé a elegir el equipo",2200);return null}
  aim={x,y,r};target.hidden=placed;target.style.left=x+"px";target.style.top=y+"px";target.style.width=target.style.height=r*2+"px";
  ghost.visible=true;
  if(!placed){
   const u=point?point.x/w:.7,v=point?point.y/h:.68;
   pos.set(2*u-1,1-2*v,0).unproject(camera).sub(camera.position).normalize();
   ghost.position.copy(camera.position).addScaledVector(pos,Math.min(.47,camera.position.distanceTo(anchor)*.8))
  }
  return cam.copy(ghost.position).applyMatrix4(camera.matrixWorldInverse)
 }
 reset();return {update,reset,sync(){if(enabled){if(tool&&!allowed(tool))reset();else paint()}},dispose(){reset();layer.remove()}}
}
