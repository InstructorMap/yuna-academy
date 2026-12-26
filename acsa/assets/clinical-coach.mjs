// D3: deterministic case-aware reflection shared by XR and Neural Lab.
// The model never executes an intervention or substitutes clinical judgment.
import {PRIMARY,PATHWAY_ACTIONS,pathwayEvidence} from "./clinical-pathway.mjs?v=1";
export const LEARNING_REVISION="xr-d3-v1";
const normalize=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function libraryCaseId(id){return typeof id==="string"&&/^(hemorrhage|airway|respiratory|cardiac|neuro|shock|metabolic|toxic|thermal|trauma)-[1-5]$/.test(id)}
// Only unambiguous, single requests. Contact procedures are deliberately excluded.
const direct=[
 [/(?:valora|valorar|evalua|evaluar|revisa|revisar|registra|registrar) (?:la |el )?(?:hemorragia externa|sangrado externo|x)/,"assess_x"],
 [/(?:valora|valorar|evalua|evaluar|revisa|revisar|registra|registrar) (?:la |el )?(?:via aerea|a)/,"assess_a"],
 [/(?:valora|valorar|evalua|evaluar|revisa|revisar|registra|registrar) (?:la |el )?(?:respiracion|ventilacion|b)/,"assess_b"],
 [/(?:valora|valorar|evalua|evaluar|revisa|revisar|registra|registrar) (?:la |el )?(?:circulacion|perfusion|c)/,"assess_c"],
 [/(?:valora|valorar|evalua|evaluar|revisa|revisar|registra|registrar) (?:el |la )?(?:estado neurologico|conciencia|d)/,"assess_d"],
 [/(?:valora|valorar|evalua|evaluar|revisa|revisar|registra|registrar) (?:la |el )?(?:exposicion|e)/,"assess_e"],
 [/(?:registra|registrar|realiza|realizar) (?:la )?valoracion secundaria/,"secondary"],
 [/(?:registra|registrar|prepara|preparar) (?:la )?transferencia(?: asistencial)?/,"handover"]
];
export function pathwayProposal(raw){
 if(/[¿?]/.test(raw))return null;
 const q=normalize(raw).replace(/[.!]$/,"").replace(/^(?:(?:por favor|ahora|quiero|necesito|vamos a)\s+)+/,"").replace(/\s+por favor$/,"");
 const pair=direct.find(([pattern])=>new RegExp("^(?:"+pattern.source+")$").test(q));
 return pair?{id:pair[1],label:PATHWAY_ACTIONS[pair[1]]}:null
}
export function pathwayCoach(question,s,who,{help=false}={}){
 if(!s?.scenario?.library||!["apollo","sophia"].includes(who)||!["running","finished"].includes(s.phase))return null;
 const q=normalize(question),p=pathwayEvidence(s),missing=p.primary.filter(x=>!x.recorded),whoA=who==="apollo";
 const sample=p.sample.filter(x=>!x.recorded),pain=p.opqrst.filter(x=>!x.recorded);
 const ask=whoA?"¿Qué hallazgo del caso fundamentaría tu próxima prioridad?":"¿Qué información podría cambiar tu interpretación?";
 if(/\b(sample|interrogatorio|antecedentes|historia)\b/.test(q))return {topic:"history",text:"SAMPLE: "+(6-sample.length)+"/6 temas conversados."+(sample.length?" Quedan sin registro: "+sample.map(x=>x.id).join(", ")+".":" Contrastá la información obtenida.")+" "+ask};
 if(/\b(opqrst|caracterizacion del dolor)\b/.test(q))return {topic:"pain",text:"OPQRST: "+(6-pain.length)+"/6 temas registrados, cuando corresponda. "+ask};
 if(/\b(transferencia|entrega|traspaso|relevo)\b/.test(q))return {topic:"handover",text:"Transferencia ficticia "+(p.handover?"registrada.":"aún sin registro.")+" "+(whoA?"¿Qué observaciones y cambios comunicarías al equipo receptor?":"¿Qué dato no confirmado distinguirías de los hallazgos registrados?")};
 if(help||/x\s*abcde|abcde|valoracion primaria|prioridad|que falta registrar/.test(q)){
  const observed=PRIMARY.filter(([id])=>s.clinical?.primary?.[id]).length;
  const state=s.clinical?.consciousness==="unresponsive"?" La respuesta verbal simulada está ausente.":s.clinical?.consciousness==="confused"?" Daniel muestra respuesta confusa en el caso.":"";
  return {topic:"pathway",text:"Valoración primaria: "+observed+" registros."+state+(missing.length?" Pendientes de registro: "+missing.map(x=>x.label).join(", ")+".":" Compará los hallazgos con la evolución.")+" "+ask};
 }
 return null
}
