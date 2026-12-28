import {PRIMARY,pathwayEvidence} from "./clinical-pathway.mjs?v=1";
import {PRACTICE_CASES,CASE_CATEGORIES} from "./clinical-cases.mjs?v=1";
export function mountPracticePicker(root,scenario){
 const d=document.createElement("details"),summary=document.createElement("summary");d.className="ux-disclosure clinical-picker";summary.textContent="Biblioteca de práctica · "+PRACTICE_CASES.length+" casos ficticios";d.append(summary);
 const category=document.createElement("select"),cases=document.createElement("select"),open=document.createElement("button"),note=document.createElement("p");
 category.setAttribute("aria-label","Familia clínica");cases.setAttribute("aria-label","Caso de práctica");open.type="button";open.textContent="Abrir caso seleccionado";note.className="ux-note";note.textContent="Casos originales con perfiles sintéticos. Material en revisión académica; no son protocolos clínicos aprobados.";
 const option=(el,id,label)=>{const o=document.createElement("option");o.value=id;o.textContent=label;el.append(o)};
 for(const c of CASE_CATEGORIES)option(category,c.id,c.label);
 if(scenario?.library)category.value=scenario.clinical_profile;
 const fill=()=>{cases.replaceChildren();for(const c of PRACTICE_CASES.filter(c=>c.clinical_profile===category.value))option(cases,c.id,c.title+" · "+({street:"Vía pública",home:"Domicilio",ambulance:"Ambulancia",hospital:"Hospital",helicopter:"Helicóptero"})[c.environment]);if(scenario?.library&&scenario.clinical_profile===category.value)cases.value=scenario.id;open.disabled=!cases.value};
 category.onchange=fill;open.onclick=()=>{if(PRACTICE_CASES.some(c=>c.id===cases.value))location.assign("./simulador.html?practice="+encodeURIComponent(cases.value))};fill();d.append(category,cases,open,note);root.append(d);return d;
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
