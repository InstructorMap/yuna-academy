// Learning design: evidence of activity, never a competence score or clinical prescription.
export const MODES=Object.freeze({
 guided:{title:"Entrenamiento guiado",description:"Preguntas de reflexión durante el ejercicio. Sin respuestas automáticas sobre qué tratamiento elegir."},
 free:{title:"Simulación libre",description:"Resolvé el caso a tu ritmo. Consultá a los mentores cuando lo necesites."},
 assessment:{title:"Evaluación formativa",description:"Sin ayuda de los mentores durante el caso. Recibí una devolución al finalizar; no certifica competencias."}
});
export function canChangeMode(s){return s.phase==="ready"&&!s.events?.length}
export function mentorAllowed(mode,phase){return mode!=="assessment"||phase==="finished"}
export function learningEvidence(s){const actions=(s.events||[]).filter(e=>!["inicio","fin","dialogo"].includes(e.action)),has=(...ids)=>actions.some(e=>ids.includes(e.action));return [
 {label:"Exploración",recorded:has("evaluar","cabeza","torax","extremidad")},
 {label:"Interrogatorio",recorded:(s.dialogue||[]).some(d=>d.who==="patient")},
 {label:"Lectura del monitor",recorded:has("monitor")},
 {label:"Fundamento de decisiones",recorded:actions.some(e=>e.reason?.trim())},
 {label:"Reevaluación",recorded:has("reevaluar")}
]}
export function guidePrompt(s){if(s.phase!=="running")return null;const actions=(s.events||[]).filter(e=>!["inicio","fin","dialogo"].includes(e.action)),dialogue=s.dialogue||[],last=actions.at(-1);if(!last&&!dialogue.length)return {who:"Apollo",text:"¿Qué observás en la escena y qué información necesitás para construir tu primera hipótesis?"};if(!last)return {who:"Sophia",text:"¿Cómo contrastarías lo que te cuenta Daniel con los hallazgos que observes?"};if(last.action==="reevaluar")return {who:"Sophia",text:"¿Qué cambios observaste y qué incertidumbre sigue abierta?"};if(!last.reason?.trim())return {who:"Apollo",text:"¿Qué hallazgo fundamenta tu última decisión y qué esperás observar después?"};return {who:"Sophia",text:"¿Qué evidencia permitiría sostener o revisar tu hipótesis actual?"}}
