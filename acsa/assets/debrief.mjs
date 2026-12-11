// Formative reflection, not a clinical competence score or treatment recommendation.
export function summarizeCase(s){
 const events=Array.isArray(s.events)?s.events:[],dialogue=Array.isArray(s.dialogue)?s.dialogue:[];
 const actions=events.filter(e=>!["inicio","fin","dialogo"].includes(e.action));
 const rationale=actions.filter(e=>typeof e.reason==="string"&&e.reason.trim());
 const has=(...ids)=>actions.some(e=>ids.includes(e.action));
 const first=events.find(e=>e.action==="inicio"),last=events.at(-1);
 const summary={duration:s.t||0,phase:s.phase,actions:actions.length,reasoned:rationale.length,interviews:dialogue.filter(e=>e.who==="patient").length,mentorTurns:dialogue.filter(e=>e.who==="apollo"||e.who==="sophia").length,initial:first?.vitals||null,final:last?.vitals||null,observations:[{label:"Exploración del paciente",recorded:has("evaluar","cabeza","torax","extremidad")},{label:"Lectura del monitor",recorded:has("monitor")},{label:"Interrogatorio",recorded:dialogue.some(e=>e.who==="patient")},{label:"Reevaluación",recorded:has("reevaluar")},{label:"Fundamento de decisiones",recorded:rationale.length>0},{label:"Diálogo con mentores",recorded:dialogue.some(e=>e.who==="apollo"||e.who==="sophia")}],questions:[]};
 if(!actions.length)summary.questions.push("¿Qué información te faltó registrar para explicar el caso?");
 if(rationale.length<actions.length)summary.questions.push("Elegí una decisión sin fundamento registrado y explicá qué observaste y por qué actuaste.");
 if(!has("reevaluar"))summary.questions.push("¿Qué datos compararías antes y después de tus intervenciones?");
 else summary.questions.push("¿Qué cambió entre tus observaciones y qué limitaciones tienen esos datos?");
 summary.questions.push("¿Qué incertidumbre o hipótesis alternativa quedó abierta?");
 return summary;
}
