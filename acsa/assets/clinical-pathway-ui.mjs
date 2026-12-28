import {PRIMARY,pathwayEvidence} from "./clinical-pathway.mjs?v=1";
import {PRACTICE_CASES} from "./clinical-cases.mjs?v=1";
import {drawCase} from "./crew-turn.mjs";
export function mountPracticePicker(root,scenario){
 if(scenario&&!scenario.library)return;
 const button=document.createElement("button");
 button.type="button";button.textContent="Recibir otro despacho al azar";
 button.onclick=()=>{
   const id=drawCase(PRACTICE_CASES,scenario?.id);
   if(!id)return;
   const url=new URL(location.href);
   url.searchParams.set("practice",id);
   location.assign(url);
 };
 const note=document.createElement("p");note.className="ux-note";
 note.textContent="Casos ficticios en revisión académica.";
 root.append(button,note);return button;
}
export function mountClinicalPathway({getSnapshot,act,getMode}){
 const root=document.createElement("section"),title=document.createElement("h2"),grid=document.createElement("div"),status=document.createElement("p"),additional=document.createElement("div"),buttons=new Map();
 root.className="clinical-pathway";title.textContent="Valoración primaria";grid.className="clinical-primary";additional.className="clinical-primary clinical-secondary";status.setAttribute("role","status");status.className="ux-note";
 function add(parent,id,label){const b=document.createElement("button");b.type="button";b.dataset.clinicalAction=id;b.textContent=label;b.onclick=()=>act(id);parent.append(b);buttons.set(id,b)}
 for(const [id,label] of PRIMARY)add(grid,id,label);
 add(additional,"secondary","Valoración secundaria");add(additional,"reevaluar","Reevaluación");add(additional,"handover","Transferencia");add(additional,"ventilate_off","Retirar asistencia ventilatoria");
 root.append(title,grid,additional,status);
 function sync(s=getSnapshot()){
  const evidence=pathwayEvidence(s),training=s.scenario?.xr_model==="aed";root.hidden=training;
  const guided=getMode()!=="assessment",active=s.phase==="running";
  for(const [id,b] of buttons){b.disabled=!active||(id==="ventilate_off"&&!s.clinical?.procedures?.ventilate?.active);if(id==="ventilate_off")b.hidden=!s.clinical?.procedures?.ventilate?.active;const done=s.clinical?.primary?.[id]||id==="secondary"&&evidence.secondary||id==="handover"&&evidence.handover||id==="reevaluar"&&evidence.reevaluation;b.dataset.recorded=String(guided&&!!done)}
  status.hidden=!guided;status.textContent=guided?evidence.primary.filter(x=>x.recorded).length+"/"+evidence.primary.length+" regiones registradas · SAMPLE "+evidence.sample.filter(x=>x.recorded).length+"/6 temas conversados · OPQRST (si corresponde) "+evidence.opqrst.filter(x=>x.recorded).length+"/6 · Compará la evolución antes de transferir.":"";
 }
 sync();return {root,sync}
}
