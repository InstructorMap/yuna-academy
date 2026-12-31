// Evidence capture for the simulated encounter, not clinical certification.
// Sequencing is formative: parallel work and prioritizing a threat are legitimate.
export const PRIMARY=Object.freeze([
 ["assess_x","X · Hemorragia externa"],["assess_a","A · Vía aérea"],["assess_b","B · Respiración"],["assess_c","C · Circulación"],["assess_d","D · Neurológico"],["assess_e","E · Exposición"]
]);
export const PATHWAY_ACTIONS=Object.freeze(Object.fromEntries([...PRIMARY,["secondary","Valoración secundaria"],["handover","Transferencia asistencial"],["pulse_check","Registro de oximetría"],["pressure_check","Registro de presión arterial"],["ventilate","Asistencia ventilatoria simulada"],["ventilate_off","Retirar asistencia ventilatoria"],["splint_apply","Apoyo de extremidad simulado"]]));
export const CONTACT_ACTIONS=Object.freeze({pulse_check:"pulse",pressure_check:"cuff",ventilate:"bvm",splint_apply:"splint"});
export const CONTACT_SOURCES=new Set(["ar-contact","screen-contact","vr-contact"]);
export function newClinical(){return {primary:{},procedures:{},secondary:null,handover:null,consciousness:"alert",burden:0,rhythm:"regular"}}
const val=(v,k)=>Number.isFinite(v[k])?Math.round(v[k]):"—";
export function primaryFinding(id,s,v){
 const profile=s.scenario?.clinical_profile;
 switch(id){
  case "assess_x":return s.bleeding?"Evento ficticio: sangrado externo visible en extremidad.":"No se observa un evento activo de sangrado externo en la escena.";
  case "assess_a":return s.clinical.consciousness==="unresponsive"?"Sin respuesta verbal simulada; reevaluá el hallazgo.":profile==="airway"?"Comunicación verbal dificultosa en el caso.":"Se observa respuesta verbal en el caso.";
  case "assess_b":return "Observación respiratoria simulada · FR "+val(v,"rr")+" · SpO₂ "+val(v,"spo2")+"%.";
  case "assess_c":return "Observación circulatoria simulada · FC "+val(v,"hr")+" · PA "+val(v,"sbp")+"/"+val(v,"dbp")+".";
  case "assess_d":return "Respuesta simulada: "+({alert:"alerta",confused:"confusa",unresponsive:"sin respuesta"}[s.clinical.consciousness]||"no definida")+".";
  case "assess_e":return "Exploración general ficticia · temperatura "+v.temp+" °C · "+(s.bleeding?"evento de lesión visible.":"sin sangrado externo activo.");
  default:return null;
 }
}
export function recordPathway(s,action,v,meta){
 if(!Object.hasOwn(PATHWAY_ACTIONS,action))return null;
 const c=s.clinical, finding=primaryFinding(action,s,v);
 if(finding){c.primary[action]={t:s.t,finding};return {ok:true,detail:finding}}
 if(action==="secondary"){const observed=["cabeza","torax","extremidad"].filter(id=>s.events.some(e=>e.action===id));c.secondary={t:s.t,observed};return {ok:true,detail:"Valoración secundaria registrada · "+observed.length+"/3 zonas de exploración documentadas. No equivale a completar una valoración clínica; contrastá SAMPLE y los hallazgos pendientes."}}
 if(action==="handover"){c.handover={t:s.t,case:s.scenario?.title||"Trauma ficticio",vitals:{...v},scene:s.scene?{...s.scene}:null,primary:Object.entries(c.primary).map(([id,x])=>({id,...x})),interventions:s.events.filter(e=>["crew_attempt","crew_result","crew_pressure","crew_pulse","control","oxygen_on","oxygen_off","monitor_on","monitor_off","ventilate","ventilate_off","splint_apply","pulse_check","pressure_check","recursos","reevaluar"].includes(e.action)).map(e=>({t:e.t,action:e.action,detail:e.detail})),historyTopics:[...new Set(s.dialogue.filter(d=>d.who==="patient").map(d=>d.topic))],pending:PRIMARY.filter(([id])=>!c.primary[id]&&(id!=="assess_x"||s.scenario?.bleeding||!s.scenario)).map(([id])=>id)};return {ok:true,detail:"Transferencia ficticia registrada con estado, observaciones y telemetría del caso. No se contactó a ningún servicio."}}
 if(action==="ventilate_off"){if(!c.procedures.ventilate?.active)return {ok:false,detail:"La asistencia ventilatoria no está activa."};c.procedures.ventilate.active=false;return {ok:true,detail:"Asistencia ventilatoria virtual retirada."}}
 if(!CONTACT_SOURCES.has(meta?.source)||CONTACT_ACTIONS[action]!==meta?.tool)return {ok:false,detail:"Colocá el instrumento virtual en su zona y confirmá el contacto. No es una evaluación de técnica clínica."};
 if((action==="ventilate"||action==="splint_apply")&&c.procedures[action]?.active)return {ok:false,detail:"El procedimiento virtual ya está registrado."};
 c.procedures[action]={t:s.t,active:true};
 const details={pulse_check:"Oxímetro virtual · lectura sintética SpO₂ "+v.spo2+"%.",pressure_check:"Tensiómetro virtual · lectura sintética PA "+v.sbp+"/"+v.dbp+".",ventilate:"Bolsa-máscara virtual colocada. Se activa el efecto sintético de asistencia ventilatoria cuando el perfil del caso lo admite.",splint_apply:"Férula virtual colocada. Contacto confirmado; no equivale a inmovilización clínica validada."};
 return {ok:true,detail:details[action]};
}
export function pathwayEvidence(s){
 const recorded=new Set(Object.keys(s.clinical?.primary||{})),topics=new Set((s.dialogue||[]).filter(d=>d.who==="patient").map(d=>d.topic)),sample=[["S","symptoms","injury","general","breathing"],["A","allergies"],["M","medication"],["P","history"],["L","meal"],["E","mechanism","timing","onset"]],opqrst=[["O","onset"],["P","provoking"],["Q","quality"],["R","location","radiation"],["S","severity"],["T","duration","timing"]];
 return {primary:PRIMARY.filter(([id])=>id!=="assess_x"||s.scenario?.bleeding||!s.scenario||recorded.has(id)).map(([id,label])=>({id,label,recorded:recorded.has(id)})),sample:sample.map(([id,...matches])=>({id,recorded:matches.some(x=>topics.has(x))})),opqrst:opqrst.map(([id,...matches])=>({id,recorded:matches.some(x=>topics.has(x))})),secondary:!!s.clinical?.secondary,handover:!!s.clinical?.handover,reevaluation:(s.events||[]).some(e=>e.action==="reevaluar")};
}
