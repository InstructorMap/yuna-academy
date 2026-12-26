import {KIT} from "./field-kit.mjs?v=2";
import {pinchInput,validMatrix,boundedDrop} from "./hand-input.mjs";
import {projectDepthPoint} from "./spatial-integration.mjs?v=1";
import {CLINICAL_TOOLS,contactZone,contactAction,canConfirmContact,eligibleContact} from "./clinical-interaction.mjs?v=2";
import {createVisionEngine,HAND_EDGES} from "./vision-engine.mjs?v=1";
const names={...Object.fromEntries(Object.entries(KIT).map(([id,t])=>[id,t.name])),bag:"Bolso",radio:"Radio",defib:"Desfibrilador",gauze:"Gasas",bandage:"Venda",tourniquet:"Torniquete"};
const isSupply=id=>Object.hasOwn(CLINICAL_TOOLS,id)||Object.hasOwn(KIT,id);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function createFieldRoom({T,host,renderer,camera,controls,scene,arRoot,enter,leave,markers,portable,pickers,props,
 snapshotTool,moveTool,restoreMoved,highlight,onSelect,onXRAction,getState,view,station,xr,immersive,stopXR,change,notice}){
 const canvas=renderer.domElement,ray=new T.Raycaster(),v3=()=>new T.Vector3(),plane=new T.Plane(),bg=scene.background,fog=scene.fog;
 let mode="3d",session=0,listener=null,plugin=null,anchored=false,tracked=false,lastFrame=0,anchorCandidate=false;
 let pending=null,stationIndex=0;
 let active=null,armed=null,contact=null,ptr=null,orientation=null,base=null,yaw=0,pitch=0,dragLook=null,angle=0,firstPose=null;
 let rectKey="",stream=null,video,vision,raf=0,lastVision=0,opening=false,cabinState=null;
 let message="",watchdog=0,disposed=false,latestHand=0,stableSince=0,stale=false;
 const offsets={...Object.fromEntries(Object.entries(KIT).map(([id,t])=>[id,t.position[1]])),bag:.17,radio:.12,defib:0,gauze:.045,bandage:.06,tourniquet:.06};
 const handCanvas=document.createElement("canvas"),pen=handCanvas.getContext("2d");
 handCanvas.className="case-skeleton";host.append(handCanvas);
 const aim=document.createElement("div");aim.className="case-aim";aim.hidden=true;host.append(aim);
 const signal=s=>{if(s!==message){message=s;notice(s)}};
 const resetNotice=()=>{message="";notice("")};
 const spatial=()=>mode==="native"||mode==="camera";
 const running=()=>getState()?.phase==="running"&&!xr()&&(!spatial()||tracked&&anchored&&arRoot.visible);
 const state=()=>({mode,anchored,tracked,anchorCandidate,armed,contact,holding:active?.id||null,station:stationIndex,vision:!!vision?.ready});
 const report=()=>change(state());
 const pos=o=>o.getWorldPosition(v3());
 const point=e=>{const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}};
 const project=p=>{
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  ray.setFromCamera(new T.Vector2(p.x*2-1,1-2*p.y),camera);
 };
 function pick(p){
  project(p);
  const target=ray.intersectObjects(pickers.filter(o=>o.parent.visible),false)[0]?.object;
  if(target)return target.userData.zone;
  let nearest=null,distance=25;
  for(const [id,mesh] of Object.entries(markers)){
   if(!mesh.parent.visible||!pickers.includes(mesh))continue;
   const q=pos(mesh).project(camera);if(q.z< -1||q.z>1)continue;
   const d=Math.hypot(((q.x+1)/2-p.x)*canvas.clientWidth,((1-q.y)/2-p.y)*canvas.clientHeight);
   if(d<distance){distance=d;nearest=id}
  }
  return nearest
 }
 function displayHands(hands){
  if(!hands?.length){pen.clearRect(0,0,handCanvas.width,handCanvas.height);return}
  const w=canvas.clientWidth,h=canvas.clientHeight;
  handCanvas.width=w;handCanvas.height=h;pen.lineWidth=2.4;pen.lineCap="round";
  for(const {points:p,ratio} of hands){
   if(p?.length!==42)continue;
   pen.strokeStyle=ratio<.29?"#ffe2a5":"#54ead8";pen.beginPath();
   for(const [a,b] of HAND_EDGES){pen.moveTo(p[a*2]*w,p[a*2+1]*h);pen.lineTo(p[b*2]*w,p[b*2+1]*h)}
   pen.stroke();pen.beginPath();pen.arc((p[8]+p[16])*w/2,(p[9]+p[17])*h/2,10,0,Math.PI*2);pen.stroke()
  }
 }
 function metric(p){
  if(mode!=="native"||!p.depth)return null;
  const m=projectDepthPoint(p,p.depth,camera.projectionMatrix.elements,camera.matrixWorld.elements);
  return m?new T.Vector3(m.x,m.y,m.z):null
 }
 function placeSupply(id){
  const o=props[id];if(!o||o.visible)return;
  const parent=spatial()?arRoot:scene;parent.add(o);o.visible=true;
  if(spatial())o.position.set(...(KIT[id]||CLINICAL_TOOLS[id]).position);
  else if(KIT[id])o.position.set(.58,.96,KIT[id].position[2]);
  else o.position.set(-.18,.96,.16+Object.keys(props).indexOf(id)*.19);
  if(!pickers.includes(markers[id]))pickers.push(markers[id]);
 }
 function hideSupplies(){
  for(const [id,o] of Object.entries(props)){
   if(o.parent!==arRoot)arRoot.add(o);
   o.visible=false;
   const i=pickers.indexOf(markers[id]);if(i>=0)pickers.splice(i,1)
  }
 }
 function revertPending(){
  if(pending){for(const item of pending)item.o.position.copy(item.local);scene.updateMatrixWorld(true)}
  pending=null;contact=null
 }
 function resetInput(){
  revertPending();
  if(active){for(const item of active.items)item.o.position.copy(item.local)}
  active=null;armed=null;ptr=null;dragLook=null;contact=null;
  controls.enabled=mode==="3d"&&!xr();highlight(null);report()
 }
 function resetEquipment(){hands.reset();resetInput();restoreMoved();hideSupplies()}
 // The ambulance and the floor have distinct coordinate systems. Keep a reversible
 // snapshot of settled positions, never an in-flight drag or an outstanding action.
 function storeCabin(){
  if(cabinState||spatial())return;
  hands.reset();resetInput();
  cabinState=Object.keys(portable).filter(id=>!isSupply(id)||props[id].visible).map(id=>({
   id,position:pos(portable[id][0])
  }));
  resetEquipment()
 }
 function resumeCabin(){
  const saved=cabinState;cabinState=null;
  if(!saved||!["running","paused"].includes(getState()?.phase))return;
  for(const {id,position} of saved){
   if(isSupply(id))placeSupply(id);
   const items=snapshotTool(id),offset=position.clone().sub(items[0].world);
   if(offset.lengthSq()>1e-10)moveTool(items,offset)
  }
  scene.updateMatrixWorld(true)
 }
 function choose(id){
  if(!running()||!Object.hasOwn(names,id))return {ok:false,detail:spatial()?"Colocá a Daniel y reanudá el caso.":"Iniciá o reanudá el caso para mover material."};
  resetInput();resetNotice();if(isSupply(id))placeSupply(id);
  armed=id;highlight(id);report();
  const zone=contactZone(id),label=({head:"cabeza",chest:"tórax",hand:"mano",arm:"brazo",leg:"extremidad"})[zone];
  const detail=names[id]+" en mano. "+(label?"Zona virtual de contacto: "+label+". ":"")+"Tocá el destino para soltar o arrastrá el objeto.";
  signal(detail);return {ok:true,detail}
 }
 function grab(id,p,source){
  if(!running()||active||contact||!Object.hasOwn(names,id))return false;
  if(isSupply(id)&&!props[id].visible)return false;
  project(p);const origin=pos(portable[id][0]),center=pos(markers[id]);
  plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(v3()),center);
  const start=ray.ray.intersectPlane(plane,v3());if(!start)return false;
  const measured=metric(p);
  const items=snapshotTool(id).map(item=>({...item,local:item.o.position.clone()}));
  active={id,source,start,origin,center,items,p,explicit:armed===id,moved:false,measured:measured&&measured.distanceTo(center)<.25?measured:null};
  contact=null;armed=null;controls.enabled=false;highlight(id);report();return true
 }
 function drag(p){
  if(!active)return;
  if(!running()){resetInput();return}
  const {origin,center,start,items,id,explicit,measured}=active;
  const reject=reason=>{active.invalid=true;signal(names[id]+" · "+reason+" · Soltá para cancelar.")};
  if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>1||p.y>1)return reject("Fuera de la pantalla");
  project(p);const current=ray.ray.intersectPlane(plane,v3());if(!current)return reject("Sin superficie");
  const hand=metric(p);
  let delta=explicit?current.clone().sub(center):current.clone().sub(start);
  if(measured){
   if(!hand||hand.distanceTo(measured)>=1.6){resetInput();signal("Se perdió la profundidad de la mano. Volvé a tomar el objeto.");return}
   delta=hand.clone().sub(measured)
  }
  const zone=contactZone(id),target=zone&&markers[zone],over=target&&ray.intersectObject(target,false)[0];
  if(over&&!measured)delta=pos(target).sub(origin);
  let dest=origin.clone().add(delta);
  if(spatial()&&!over&&explicit&&!measured){
   const floor=new T.Plane(new T.Vector3(0,1,0),-arRoot.position.y-offsets[id]);
   const hit=ray.ray.intersectPlane(floor,v3());if(hit)dest=hit;
  }
  const local=spatial()?arRoot.worldToLocal(dest.clone()):dest.clone();
  if(spatial())local.y=clamp(local.y,offsets[id],1.8);
  if(!boundedDrop(local,spatial()))return reject("Fuera de la escena");
  const placed=spatial()?arRoot.localToWorld(local):local;
  // A portable case cannot be dropped inside the patient's body or another case.
  const collision=(!isSupply(id)||KIT[id])&&(["head","chest","leg","arm","hand"].some(k=>markers[k]&&k!==zone&&!(target&&pos(target).distanceTo(placed)<.22)&&pos(markers[k]).distanceTo(placed)<.27)||
   ["bag","radio","defib",...Object.keys(KIT)].some(k=>k!==id&&portable[k]?.[0]?.visible!==false&&portable[k]&&pos(portable[k][0]).distanceTo(placed)<.18));
  if(collision)return reject("Espacio ocupado");
  active.invalid=false;active.moved=true;moveTool(items,placed.sub(origin));scene.updateMatrixWorld(true);
  signal(names[id]+(isSupply(id)&&canConfirmContact(getState(),id,touching(id),running())?" · Contacto con zona virtual. Soltá para revisar.":" · Destino libre. Soltá para colocar."))
 }
 function drop(p){
  if(!active)return;
  const {id,moved,explicit,items}=active;
  if(!running()||active.invalid){resetInput();signal("Movimiento cancelado. Elegí un espacio libre dentro de la escena.");return}
  active=null;controls.enabled=mode==="3d";ptr=null;
  if(!moved&&!explicit&&!isSupply(id)){onSelect(id);report();return}
  if(isSupply(id)&&canConfirmContact(getState(),id,touching(id),running())){
   pending=items;contact=id;signal(names[id]+" en contacto con la zona virtual. ¿Registrás la acción simulada?")
  }else signal(names[id]+(KIT[id]?" en posición. Práctica de manipulación sin efecto clínico.":" colocado."));
  report()
 }
 function touching(id){const z=markers[contactZone(id)];return !!(z&&props[id]&&eligibleContact(id,pos(props[id]),pos(z)))}
 function confirm(){
  const id=contact;if(!id)return;
  if(!id||!canConfirmContact(getState(),id,touching(id),running())){resetInput();signal("Contacto vencido. Volvé a colocar el material.");return}
  const backup=pending;pending=null;contact=null;report();
  let r;
  try{r=onXRAction(contactAction(id),{tool:id,source:spatial()?"ar-contact":"screen-contact"})}catch{r={ok:false,detail:"No se pudo registrar el contacto."}}
  if(!r?.ok){pending=backup;resetInput()}
  signal(r?.detail||"No se confirmó el contacto.");
 }
 const hands=pinchInput(p=>{
  if(ptr!==null||contact||!running())return;
  const id=armed||pick(p);
  if(id&&Object.hasOwn(names,id)){if(grab(id,p,"hand"))signal(names[id]+" · Mové la pinza y abrí los dedos para soltar.")}
  else if(id){highlight(id);onSelect(id)}
 },p=>{if(active?.source==="hand")drag(p)},p=>{if(active?.source==="hand"){if(active.explicit||active.moved)drag(p);drop(p)}},()=>{
  if(active?.source==="hand"){resetInput();signal("Mano fuera de vista. Se canceló el agarre.")}
 });
 function observe(list,sample){
  displayHands(list);
  if(!running()){hands.reset();return}
  hands.track(list,sample);latestHand=performance.now()
 }
 function pointerDown(e){
  if(contact){signal("Confirmá o cancelá el contacto antes de mover otro objeto.");return}
  if(xr()||!e.isPrimary||ptr!==null||active||(!running()&&mode!=="360"))return;
  const p=point(e),id=armed||pick(p);
  if(id&&Object.hasOwn(names,id)&&grab(id,p,"touch")){
   ptr=e.pointerId;
   if(active.explicit)drag(p)
  }else if(mode==="360"||spatial()){
   dragLook={p,id,yaw,pitch,moved:false};ptr=e.pointerId;
  }else return;
  e.stopImmediatePropagation();e.preventDefault();try{canvas.setPointerCapture?.(e.pointerId)}catch{abortPointer(e)}
 }
 function pointerMove(e){
  if(e.pointerId!==ptr)return;e.stopImmediatePropagation();
  const p=point(e);
  if(active){if(active.explicit||Math.hypot(active.p.x-p.x,active.p.y-p.y)>.016)drag(p)}
  else if(dragLook){
   const dx=p.x-dragLook.p.x,dy=p.y-dragLook.p.y;
   if(Math.hypot(dx,dy)>.022)dragLook.moved=true;
   if(mode==="360"){yaw=dragLook.yaw-dx*2.7;pitch=clamp(dragLook.pitch+dy*1.9,-1.25,1.25)}
  }
 }
 function pointerUp(e){
  if(e.pointerId!==ptr)return;e.stopImmediatePropagation();
  const look=dragLook;ptr=null;dragLook=null;
  if(active){
   const p=point(e);
   if(active.explicit||active.moved||Math.hypot(active.p.x-p.x,active.p.y-p.y)>.016)drag(p);
   drop(p)
  }else if(look?.id&&!look.moved&&running())onSelect(look.id)
 }
 function abortPointer(e){if(e.pointerId===ptr){resetInput();signal("Agarre interrumpido. Se restauró la posición anterior.")}}
 const interrupt=()=>{if(active||contact||armed||dragLook){hands.reset();resetInput();signal("Interacción interrumpida. Se restauró la posición anterior.")}};
 const escape=e=>{if(e.key==="Escape"&&!document.querySelector("dialog[open]"))interrupt()};
 window.addEventListener("blur",interrupt);window.addEventListener("keydown",escape);
 const listeners={pointerdown:pointerDown,pointermove:pointerMove,pointerup:pointerUp,pointercancel:abortPointer,lostpointercapture:abortPointer};
 for(const [event,cb] of Object.entries(listeners))canvas.addEventListener(event,cb,true);
 function orient(e){
  if(![e.alpha,e.beta,e.gamma].every(Number.isFinite)||mode!=="360")return;
  const r=Math.PI/180,q=new T.Quaternion().setFromEuler(new T.Euler(e.beta*r,e.alpha*r,-e.gamma*r,"YXZ"));
  q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2));
  q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-(screen.orientation?.angle||0)*r));
  if(!base){base=q.clone().invert();signal("Girá el celular o arrastrá la vista.")}
  orientation=base.clone().multiply(q)
 }
 function positionStation(index=stationIndex){
  const pose=station?.(index);base=null;orientation=null;
  if(!pose){pitch=-.43;yaw=.25;camera.position.set(.69,1.54,1.35);return}
  stationIndex=pose.index;camera.zoom=1;camera.updateProjectionMatrix();camera.position.set(...pose.position);pitch=pose.pitch;yaw=pose.yaw;
  camera.quaternion.setFromEuler(new T.Euler(pitch,yaw,0,"YXZ"));camera.updateMatrixWorld(true)
 }
 function center(){positionStation()}
 function stepStation(delta){if(mode!=="360"||active||armed||contact||ptr!==null||!Number.isFinite(delta))return false;positionStation(stationIndex+Math.sign(delta));report();signal(["Vista general","Lateral","Cabecera","Lado opuesto"][stationIndex]+" · Puesto "+(stationIndex+1)+" de "+(station?.(stationIndex)?.count||4)+" · Mirá alrededor o seleccioná un objeto.");return true}
 function viewport(){
  const {top,left,width,height}=host.getBoundingClientRect();return {left,top,width,height,viewport:innerWidth}
 }
 function layout(){
  if(!plugin||mode!=="native")return;
  const r=viewport(),key=JSON.stringify(r);
  if(key!==rectKey){rectKey=key;plugin.viewport(r).catch(()=>{})}
 }
 function nativeFrame(d){
  if(mode!=="native")return;
  if(d.error){exit();signal(String(d.error).startsWith("camera_")?"Falló el video de RA. Volviste a 3D. Podés elegir RA y Cámara sin anclaje.":"Seguimiento interrumpido. Seguís en 3D.");return}
  lastFrame=performance.now();clearTimeout(watchdog);
  const was=tracked,placed=anchored,can=anchorCandidate;
  tracked=!!(d.tracked&&validMatrix(d.view)&&validMatrix(d.projection));
  anchored=!!d.anchored;anchorCandidate=!!d.surface&&tracked;
  if(tracked){
   camera.matrixWorldInverse.fromArray(d.view);camera.matrixWorld.copy(camera.matrixWorldInverse).invert();
   camera.matrixWorld.decompose(camera.position,camera.quaternion,camera.scale);
   camera.projectionMatrix.fromArray(d.projection);
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
   camera.updateMatrixWorld(true)
  }
  if(!tracked||!anchored||!validMatrix(d.anchor)){
   stableSince=0;arRoot.visible=false;hands.reset();displayHands([]);
   if(active||contact||armed)resetInput();
   if(anchored&&!validMatrix(d.anchor))tracked=false;
   signal(!tracked?"Sin seguimiento. Volvé a enfocar el piso.":anchorCandidate?"Superficie detectada. Tocá Colocar a Daniel.":"Apuntá al piso e iluminá la zona.");
   if(!anchored)firstPose=null;
  }else{
   if(!stableSince)stableSince=lastFrame;
   const m=new T.Matrix4().fromArray(d.anchor),p=v3().setFromMatrixPosition(m);
   if(firstPose&&p.distanceTo(firstPose)>.35){stale=true}
   if(stale){arRoot.visible=false;tracked=false;resetInput();hands.reset();signal("El anclaje se desplazó. Tocá Reubicar.");report();return}
   if(!firstPose){
    firstPose=p.clone();
    const f=camera.getWorldDirection(v3());angle=Math.atan2(-f.x,-f.z)+Math.PI/2
   }
   arRoot.position.copy(p);arRoot.rotation.set(0,angle,0);
   const previous=arRoot.visible;arRoot.visible=lastFrame-stableSince>=230;
   if(arRoot.visible&&!previous)signal("Daniel anclado. Arrastrá un objeto o apuntá y cerrá la pinza.");
   if(arRoot.visible&&d.sample!==undefined)observe(d.hands||[],d.sample);
   else if(!d.sample){hands.reset();displayHands([])}
  }
  aim.hidden=anchored;aim.classList.toggle("ready",anchorCandidate);
  if(placed!==anchored||was!==tracked||can!==anchorCandidate)report();
 }
 function anchor(){
  if(!plugin||mode!=="native")return;
  if(anchored){resetEquipment();arRoot.visible=false;firstPose=null;stableSince=0;stale=false}
  plugin.place({reset:anchored}).catch(()=>signal("No se pudo colocar al paciente. Reintentá."))
 }
 function exit(reset=false){
  session++;opening=false;clearTimeout(watchdog);window.removeEventListener("deviceorientation",orient);hands.reset();resetNotice();
  if(reset||spatial())resetEquipment();else resetInput();
  cancelAnimationFrame(raf);vision?.stop();vision=null;stream?.getTracks().forEach(t=>t.stop());stream=null;
  if(video){video.srcObject=null;video.remove();video=null}
  listener?.remove().catch(()=>{});listener=null;plugin?.stopClinical().catch(()=>{});plugin=null;
  displayHands([]);document.documentElement.classList.remove("case-native","case-camera","case-360");aim.hidden=true;
  if(spatial()){leave();scene.background=bg;scene.fog=fog}
  mode="3d";firstPose=null;anchored=tracked=stale=anchorCandidate=false;rectKey="";lastFrame=0;stableSince=0;
  if(reset)cabinState=null;else resumeCabin();
  controls.enabled=true;camera.scale.set(1,1,1);camera.up.set(0,1,0);view("interior");report()
 }
 function arStart(kind){
  storeCabin();mode=kind;controls.enabled=false;scene.background=null;scene.fog=null;renderer.setClearColor(0x000000,0);
  enter();arRoot.visible=false;document.documentElement.classList.add(kind==="native"?"case-native":"case-camera");report()
 }
 async function cameraView(token){
  if(!navigator.mediaDevices?.getUserMedia)throw Error("La cámara no está disponible.");
  opening=true;signal("Esperando el permiso de cámara…");const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:960}}});
  if(token!==session||document.hidden||getState()?.phase==="finished"){media.getTracks().forEach(t=>t.stop());if(token===session)exit();return}
  opening=false;
  stream=media;
  for(const track of media.getVideoTracks())track.addEventListener("ended",()=>{if(token===session){exit();signal("Se interrumpió la cámara. Seguís en 3D.")}},{once:true});
  arStart("camera");video=document.createElement("video");video.muted=true;video.playsInline=true;video.className="case-feed";host.prepend(video);video.srcObject=media;
  await video.play();if(token!==session)return;
  tracked=anchored=true;arRoot.visible=true;
  arRoot.position.set(0,0,0);arRoot.rotation.set(0,Math.PI/2,0);
  camera.position.set(0,1.8,1.82);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
  report();signal("Cámara sin anclaje ni escala real. Podés mover los objetos con el dedo.");
  const engine=vision=createVisionEngine();
  try{
   await engine.start();if(token!==session)return;
   signal("Cámara sin escala. Usá la pinza como puntero o arrastrá con el dedo.");
   const frame=t=>{
    if(token!==session)return;
    if(video?.readyState>=2&&t-lastVision>110){
     lastVision=t;
     try{
      const w=video.videoWidth,h=video.videoHeight,r=canvas.clientWidth/canvas.clientHeight;
      const obs=engine.infer(video,t,w,h),sx=Math.max(1,w/h/r),sy=Math.max(1,r/(w/h));
      if(obs)observe(obs.hands.map(o=>({side:o.handedness,points:o.landmarks.flatMap(p=>[(p.x-.5)*sx+.5,(p.y-.5)*sy+.5]),ratio:o.pinchRatio})),t)
     }catch{hands.reset();displayHands([])}
    }
    raf=requestAnimationFrame(frame)
   };raf=requestAnimationFrame(frame)
  }catch{if(token===session)signal("Cámara sin anclaje. Manos no disponibles. Usá el control táctil.")}
 }
 async function start(kind){
  if(disposed)return;
  if(xr()){await stopXR();if(kind!=="3d")signal("Sesión cerrada. Volvé a elegir la modalidad.");return}
  exit();const token=session;
  if(kind==="3d"){signal("Vista 3D. Tocá a Daniel o arrastrá el equipo.");return}
  if(kind==="vr"||kind==="ar"){
   storeCabin();
   const ok=await immersive(kind==="vr"?"immersive-vr":"immersive-ar");
   if(!ok)resumeCabin();
   if(!ok)signal(kind==="vr"?"Visor VR no disponible. Elegí 360° para usar el celular.":"RA web no disponible. Elegí Cámara para usar el fondo real sin anclaje.");return
  }
  if(kind==="360"){
   mode=kind;controls.enabled=false;stationIndex=0;center();
   document.documentElement.classList.add("case-360");report();signal("Puesto 1 de 4 · Arrastrá para mirar alrededor.");
   try{const D=window.DeviceOrientationEvent;
    if(typeof D?.requestPermission==="function"&&await D.requestPermission()!=="granted")return;
    if(token===session)window.addEventListener("deviceorientation",orient)
   }catch{}return
  }
  try{
   if(kind==="camera"){await cameraView(token);return}
   const cap=window.Capacitor;
   const bridge=cap?.Plugins?.AcsaNativeXR||cap?.registerPlugin?.("AcsaNativeXR");
   if(!bridge)throw Error("Este equipo no expone ARCore.");
   plugin=bridge;
   const subscription=await bridge.addListener("clinicalFrame",d=>{if(token===session)nativeFrame(d)});
   if(token!==session){await subscription.remove();return}
   listener=subscription;arStart("native");aim.hidden=false;signal("Iniciando cámara y seguimiento…");
   await bridge.startClinical(viewport());
   if(token!==session){if(plugin!==bridge)await bridge.stopClinical();return}
   if(!lastFrame)watchdog=setTimeout(()=>{if(token===session){exit();signal("La cámara no envió imágenes. Probá Cámara o 3D.")}},10000);
  }catch(e){if(token===session){exit();signal((String(e?.message||"No se pudo abrir la cámara.").slice(0,115))+" Podés seguir en 3D.")}}
 }
 function tick(t){
  if(xr())return;
  if(mode==="native"){
   layout();
   if(lastFrame&&performance.now()-lastFrame>900&&tracked){
    tracked=false;stableSince=0;arRoot.visible=false;hands.reset();resetInput();displayHands([]);signal("Seguimiento suspendido. Volvé a enfocar el piso.")
   }
  }
  if(latestHand&&performance.now()-latestHand>380){latestHand=0;hands.reset();displayHands([])}
  if(mode==="360"){
   const q=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,"YXZ"));
   if(orientation)q.multiply(orientation);
   camera.quaternion.slerp(q,.4);camera.updateMatrixWorld(true)
  }
 }
 function suspend(){if(spatial()||mode==="360"||plugin||opening)exit();else if(!xr()){resetInput();resetNotice()}}
 const hidden=()=>{if(document.hidden)suspend()};
 document.addEventListener("visibilitychange",hidden);
 function sync(s){
  if(xr())return;
  if(s.phase==="finished"||s.phase==="ready"){if(mode!=="3d"||plugin||opening)exit(true);else if(active||armed||contact||Object.values(props).some(p=>p.visible)){resetEquipment();resetNotice()}}
  else if(s.phase!=="running"&&(active||armed||contact)){resetInput();resetNotice()}
  if(contact&&!canConfirmContact(s,contact,touching(contact),running())){resetInput();signal("El estado cambió. Contacto cancelado.")}
 }
 function dispose(){
  disposed=true;window.removeEventListener("blur",interrupt);window.removeEventListener("keydown",escape);document.removeEventListener("visibilitychange",hidden);
  if(!xr())exit(true);handCanvas.remove();aim.remove();
  for(const [event,cb] of Object.entries(listeners))canvas.removeEventListener(event,cb,true);
 }
 return {start,tick,choose,center,stepStation,anchor,confirm,sync,dispose,suspend,storeCabin,resumeCabin,reset:()=>{resetEquipment();resetNotice()},cancel:()=>{resetInput();signal("Movimiento cancelado.")},
  get active(){return mode!=="3d"},get camera(){return spatial()},get holdClock(){return !!(opening||spatial()&&(!tracked||!arRoot.visible))},get state(){return state()}}
}

