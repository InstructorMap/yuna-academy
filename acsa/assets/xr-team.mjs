import {libraryCaseId} from "./clinical-coach.mjs?v=1";
import {PATHWAY_ACTIONS,pathwayEvidence} from "./clinical-pathway.mjs?v=1";
import {ACTIONS} from "./clinical-context.mjs?v=3";
export const NOTICE=Object.freeze({justify:"Docente: fundamentá la decisión con un hallazgo registrado.",compare:"Docente: compará dos observaciones del caso.",pause:"Docente: considerá pausar el ejercicio para analizarlo.",handover:"Docente: revisá qué información comunicarías al equipo receptor."});
const vKeys=["hr","sbp","dbp","spo2","rr","etco2","temp"];
export function teamFrame(s,v){
 const caseId=s.scenario?libraryCaseId(s.scenario.id)&&s.scenario.library?s.scenario.id:"docente":"daniel-trauma-v1";
 return {case:caseId,phase:s.phase,second:s.t,vitals:Object.fromEntries(vKeys.map(k=>[k,v[k]])),primary:Object.keys(s.clinical?.primary||{}).filter(k=>k.startsWith("assess_")&&Object.hasOwn(PATHWAY_ACTIONS,k)),last:(s.events||[]).findLast(e=>ACTIONS.includes(e.action))?.action||null,scene:!!s.scene?.confirmation,bleeding:!!s.bleeding,aed:s.scenario?.xr_model==="aed"};
}
export function practiceEvidence(s){
 const p=pathwayEvidence(s),actions=(s.events||[]).filter(e=>ACTIONS.includes(e.action));
 return {duration_s:s.t,primary_count:p.primary.filter(x=>x.recorded).length,sample_count:p.sample.filter(x=>x.recorded).length,opqrst_count:p.opqrst.filter(x=>x.recorded).length,secondary:p.secondary,reevaluated:p.reevaluation,handover:p.handover,scene_checked:!!s.scene?.confirmation,action_count:actions.length,reasoned_count:actions.filter(x=>!!x.reason?.trim()).length}
}
export const evidenceLabel=r=>"Valoración primaria "+r.primary_count+" registros · SAMPLE "+r.sample_count+"/6 · OPQRST "+r.opqrst_count+"/6 (si corresponde) · "+r.action_count+" acciones · "+r.reasoned_count+" fundamentadas · "+(r.reevaluated?"reevaluación registrada":"sin reevaluación")+" · "+(r.handover?"transferencia registrada":"sin transferencia");
export function makeTeamClient(db){return async(op,room=null,frame=null,notice=null)=>{const r=await db.rpc("acsa_xr_team",{p_op:op,p_room:room,p_frame:frame,p_notice:notice});if(r.error||!r.data)throw Error("room_unavailable");return r.data}}
const el=(tag,t)=>{const n=document.createElement(tag);if(t)n.textContent=t;return n};
const btn=(label,f)=>{const b=el("button",label);b.type="button";b.onclick=f;return b};
export function mountTeamHost({db,getSnapshot,getVitals,getMode,getGeneration}){
 const root=el("section"),status=el("p","Solo compartí la sala con compañeros autorizados o el docente."),link=el("input"),notice=el("p");
 root.className="ux-note";status.setAttribute("role","status");notice.setAttribute("role","status");link.readOnly=true;link.hidden=true;link.setAttribute("aria-label","Enlace privado para observadores");
 const rpc=makeTeamClient(db);let room=null,generation=null,busy=false,sequence=0,timer,epoch=0,errors=0;
 const create=btn("Crear sala",async()=>{
  if(busy||room||getMode()==="assessment")return;
  if(!confirm("Compartirás únicamente el estado sintético, las acciones registradas y el tiempo. No se comparten voz ni conversaciones. Crear otra sala cierra la anterior. ¿Continuar?"))return;
  busy=true;create.disabled=true;const ticket=++epoch,run=getGeneration();try{
   const r=await rpc("create",null,teamFrame(getSnapshot(),getVitals()));if(ticket!==epoch||run!==getGeneration()||getMode()==="assessment"){await rpc("close",r.room).catch(()=>{});return}
   room=r.room;generation=run;sequence=0;errors=0;const url=new URL("./xr-team.html",location.href);url.searchParams.set("room",room);link.value=url.href;link.hidden=false;copy.hidden=false;close.hidden=false;status.textContent="Sala abierta por 60 minutos · compartí el enlace.";timer=setInterval(publish,2500)
  }catch{status.textContent="No se pudo abrir la sala. La práctica individual sigue disponible."}finally{busy=false;create.disabled=!!room||getMode()==="assessment"}
 });
 const copy=btn("Copiar enlace",async()=>{try{await navigator.clipboard.writeText(link.value);status.textContent="Enlace copiado."}catch{link.focus();link.select();status.textContent="Seleccioná y copiá el enlace."}}),close=btn("Cerrar sala",()=>stop());
 copy.hidden=close.hidden=true;root.append(el("h3","Práctica colaborativa"),el("p","Hasta cuatro observadores en vivo. El alumno mantiene el control del paciente; el docente puede enviar preguntas de reflexión. No disponible durante evaluación."),create,link,copy,close,status,notice);
 async function publish(){
  if(!room||busy)return;if(getMode()==="assessment"||getGeneration()!==generation){await stop();return}
  busy=true;const active=room,ticket=epoch;try{
   const r=await rpc("publish",active,teamFrame(getSnapshot(),getVitals()));if(ticket!==epoch||room!==active||r.throttled)return;
   errors=0;status.textContent=r.observers+" observador(es) · conexión activa";if(r.notice_seq>sequence){sequence=r.notice_seq;notice.textContent=NOTICE[r.notice]||""}
  }catch{if(ticket!==epoch)return;status.textContent="No se confirmó la sincronización; los observadores pueden estar viendo datos desactualizados.";if(++errors>=3){clearInterval(timer);status.textContent="Sala interrumpida. Cerrala y creá otra si tenés conexión."}}finally{busy=false}
 }
 async function stop(){const active=room;++epoch;clearInterval(timer);room=null;link.hidden=copy.hidden=close.hidden=true;link.value="";notice.textContent="";create.disabled=true;
  try{if(active)await rpc("close",active);status.textContent="Sala cerrada."}catch{status.textContent="No se confirmó el cierre. La sala anterior vencerá automáticamente; crear una nueva revocará su acceso."}finally{create.disabled=getMode()==="assessment"}
 }
 window.addEventListener("pagehide",()=>{if(room)void stop()});return {root,sync(){create.disabled=busy||!!room||getMode()==="assessment";if(room&&(getGeneration()!==generation||getMode()==="assessment"))void stop()}}
}
