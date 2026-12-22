import {KIT} from "./field-kit.mjs?v=1";
import {modeState} from "./xr-health.mjs?v=1";
export function mountFieldControls({getRoom,close,load,getSnapshot,notify,navigate,inspect}){
 const toolbar=document.createElement("div"),status=document.createElement("div");
 toolbar.className="field-modes";toolbar.setAttribute("role","group");toolbar.setAttribute("aria-label","Vista y material");
 const workspace=document.querySelector(".ux-workspace"),stage=workspace.querySelector(".ux-stage");
 const modal=document.createElement("dialog");modal.style.maxHeight="85dvh";modal.style.overflowY="auto";modal.className="acsa-arrival field-modal";document.body.append(modal);
 const b=(label,fn,key)=>{const item=document.createElement("button");item.textContent=label;item.type="button";item.onclick=fn;if(key)item.dataset.field=key;return item};
 let health="idle",vr=!!navigator.xr?.requestSession;const group={};let live={mode:"3d"},webMode=null;
 const field=()=>getRoom()?.field;
 const paint=state=>{
  if(state)live=state;
  const ready=health==="ready"&&!!field(),mode=ready?(webMode||live.mode):"illustration";
  for(const [id,btn] of Object.entries(group)){
   const state=modeState(id,mode,ready,["loading","lost","failed"].includes(health),getSnapshot().phase==="running",!!webMode,vr);
   btn.setAttribute("aria-pressed",String(state.pressed));btn.disabled=state.disabled||!!live.contact;
  }
  group.gear.textContent=live.armed||live.holding?"Cambiar":"Mover";
  let label=document.querySelector(".room-overlay span");
  if(label)label.textContent=({illustration:"Sin 3D","3d":"3D","360":"360°",native:"RA · ARCore",camera:"Cámara · sin anclaje",ar:"RA · WebXR",vr:"VR"})[mode];
  place.hidden=mode!=="native";place.disabled=!live.anchored&&!live.anchorCandidate;place.textContent=live.anchored?"Reubicar":"Colocar a Daniel";
  center.hidden=mode!=="360";
  confirm.hidden=!live.contact;cancel.hidden=!(live.contact||live.armed||live.holding);
  document.querySelectorAll(".ux-scene-quick").forEach(el=>el.hidden=mode!=="3d");
  const fallback="Visor VR no disponible. Podés usar 3D o 360°.";
  guidance.hidden=!(ready&&!vr&&getSnapshot().phase==="running"&&!live.contact&&!live.holding&&!live.armed&&mode==="3d");
  guidance.textContent=guidance.hidden?"":fallback;
  if(!vr)group.vr.title=fallback;else group.vr.removeAttribute("title");
  status.hidden=guidance.hidden&&!(live.contact||live.armed||live.holding||["native","camera","360"].includes(mode)||notice.textContent);
 };
 const notice=document.createElement("span");notice.setAttribute("role","status");
 const tell=text=>{notice.textContent=text;notice.style.borderLeft="4px solid "+(/ocupado|Fuera|cancel|interrumpido/i.test(text)?"#ffac63":/lesión|contacto/i.test(text)?"#ffd46a":"#42dbba");notice.style.paddingLeft="8px";paint()};
 const place=b("Colocar a Daniel",()=>field()?.anchor(),"place"),center=b("Centrar",()=>field()?.center(),"center"),confirm=b("Confirmar contacto",()=>field()?.confirm(),"confirm"),cancel=b("Cancelar",()=>field()?.cancel(),"cancel");
 status.className="field-status";const guidance=document.createElement("span");guidance.dataset.vrFallback="";status.append(notice,guidance,place,center,confirm,cancel);
 function modalStart(title,note){
  const heading=document.createElement("h2");heading.textContent=title;heading.id="field-title";
  const text=document.createElement("p");text.textContent=note;
  modal.setAttribute("aria-labelledby",heading.id);
  modal.replaceChildren(heading,text);modal.showModal()
 }
 function option(title,fn,id){const btn=b(title,()=>{modal.close();fn()},id);modal.append(btn)}
 async function run(kind){
  close();tell("");
  if(!field()){
   await load();
   if(!field()){tell("No se pudo abrir 3D. Podés usar Paciente y Equipo.");return}
   if(kind==="ar"||kind==="vr"){tell("Escena lista. Volvé a tocar la modalidad para ingresar.");return}
  }
  if(kind==="gear"){
   if(live.holding){field().cancel();return}
   modalStart("Mover material","Elegí un objeto y tocá un espacio libre. Los instrumentos de práctica no modifican los signos vitales.");
   if(live.mode==="3d"&&navigate){
    for(const [id,label] of [["interior","Cabina"],["patient","Paciente"],["monitor","Monitor"],["exterior","Exterior"]]){
     option("Vista · "+label,()=>{field().cancel();navigate(id);tell("Vista · "+label)},"view-"+id)
    }
   }
   if(inspect&&live.mode==="3d"){
    for(const [id,label] of [["head","Cabeza"],["chest","Tórax"],["leg","Pierna"]]){
     option("Explorar · "+label,()=>{field().cancel();navigate(id==="leg"?"leg":"patient");inspect(id);tell("Zona seleccionada · "+label)},"zone-"+id)
    }
   }
   for(const [id,label] of Object.entries({bag:"Bolso",radio:"Radio",defib:"Desfibrilador",gauze:"Gasas",bandage:"Venda",tourniquet:"Torniquete",...Object.fromEntries(Object.entries(KIT).map(([k,v])=>[k,v.name]))})){
    option(label,()=>{const r=field().choose(id);if(!r.ok)tell(r.detail)},"take-"+id)
   }
   option("Devolver todo a su lugar",()=>{field().reset();tell("Material en posición inicial.")},"restore");
   option("Cerrar",()=>{});
   const grid=document.createElement("div");
   grid.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(135px,100%),1fr));gap:8px;width:100%";
   for(const button of modal.querySelectorAll("button")){button.style.minHeight="46px";grid.append(button)}
   modal.append(grid);grid.querySelector("button")?.focus();modal.scrollTop=0;return
  }
  if(kind==="vr"&&!navigator.xr?.requestSession){tell("Este dispositivo no ofrece visor VR. Elegí 360° para explorar con el celular.");return}
  if(kind==="ar"){
   const native=window.Capacitor?.isNativePlatform?.()&&window.Capacitor?.getPlatform?.()==="android";
   modalStart("Realidad aumentada","Usa la cámara y procesa las manos en este dispositivo. Elegí una zona despejada. La vista Cámara permite practicar sin anclaje espacial.");
   if(native)option("Colocar a Daniel con ARCore",()=>run("native"),"native");
   if(navigator.xr?.requestSession)option("RA con WebXR",()=>run("web-ar"),"web-ar");
   option("Cámara sin anclaje",()=>run("camera"),"camera");
   option("Cancelar",()=>{});return
  }
  await field().start(kind==="web-ar"?"ar":kind);paint(field()?.state)
 }
 for(const [id,title] of [["3d","3D"],["360","360°"],["ar","RA"],["vr","Visor VR"],["gear","Mover"]]){
  const btn=group[id]=b(title,()=>run(id).catch(()=>tell("La vista no pudo iniciarse. Volvé a 3D o continuá con Paciente.")),id);toolbar.append(btn)
 }
 workspace.insertBefore(toolbar,stage);workspace.insertBefore(status,stage.nextSibling);paint();
 window.addEventListener("acsa:xr-state",e=>{webMode=e.detail.active?e.detail.mode==="immersive-vr"?"vr":"ar":null;paint()});
 if(navigator.xr?.isSessionSupported)navigator.xr.isSessionSupported("immersive-vr").then(ok=>{vr=ok;paint()}).catch(()=>{vr=false;paint()});
 return {tell,paint,availability(next){health=next;if(next!=="ready"){webMode=null;live={mode:"3d"};notice.textContent=""}paint()},sync(){const state=health==="ready"&&field()?.state||{mode:"3d"};if(getSnapshot().phase==="finished"||getSnapshot().phase==="ready"){if(modal.open)modal.close();notice.textContent=""}paint(state)}}
}

