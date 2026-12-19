// Deterministic intent routing and local tutoring. No clinical prescribing or automatic actions.
const norm=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[¿?¡!.,:;]/g," ").replace(/\s+/g," ").trim();
export function substantiveQuestion(text){
 const raw=String(text||"").trim();
 const clean=raw.replace(/^[¡¿\s]*(?:(?:hola|buenas|buen d[ií]a)[,.!¿?\s]+)?(?:me escuch[aá]s|me escuchan|me o[ií]s|me oyen|me recib[ií]s|est[aá]s ah[ií]|est[aá]n ah[ií])\b[,.!¿?\s]*/i,"").trim();
 return clean&&clean!==raw&&!/^(?:ah[ií]|bien|ahora|todav[ií]a|o no)[.!?\s]*$/i.test(clean)?clean:raw;
}
export function intentOf(text){const q=norm(substantiveQuestion(text));
 if(/\b(?:me escuchan|me escuchas|me oyen|me ois|me reciben|se escucha|estan ahi|estas ahi)\b/.test(q)||/^(hola|buenas|buen dia|buenas tardes|buenas noches)$/.test(q))return "greeting";
 if(/\b(?:no se (?:que|como|por donde)|no tengo idea|estoy perdido|necesito ayuda|me (?:pueden|podes) ayudar|ayudame|orientame|por donde (?:empiezo|comienzo)|que (?:necesito|tengo que|debo|deberia) hacer)\b/.test(q))return "help";
 if(/\b(?:bibliografia|fuentes|referencias|que dice el protocolo|material de estudio|manual)\b/.test(q))return "sources";
 if(/\b(?:como (?:te sentis|te sientes|estas)|donde te duele|que te duele|que te paso|te cuesta respirar|tenes (?:dolor|mareos|alergias)|cuantos anos tenes|te falta el aire)\b/.test(q))return "patient";
 if(/\b(?:que (?:es|significa)|explicame|me explicas|por que|como funciona|no entiendo|que quiere decir)\b/.test(q))return "explain";
 return "debate";
}
export function tutorRoute(text,explicit,selected,history,allowed,phase,choose){const intent=intentOf(text),target=explicit||selected;let proposed=explicit||((intent==="patient"&&phase==="running")?"patient":(["help","sources","explain"].includes(intent)&&allowed&&target==="patient")?"apollo":target);if(intent==="patient"&&phase==="finished"&&!explicit)proposed="both";
 const route=choose(text,proposed,history,allowed);
 // Greeting is a communication check, not an assessment hint; use the patient if mentors are locked.
 if(intent==="greeting"&&route.blocked)return {intent,who:"patient",target:"patient",blocked:false};
 return {...route,intent};
}
const AREAS=[["explored","exploración",r=>r.explored],["patient_turns","interrogatorio",r=>Number.isInteger(r.patient_turns)?r.patient_turns>0:null],["monitor_read","lectura del monitor",r=>r.monitor_read],["reasoned_count","fundamento de decisiones",r=>Number.isInteger(r.reasoned_count)?r.reasoned_count>0:null],["reassessed","reevaluación",r=>r.reassessed]];
export function learningProfile(rows){const valid=(Array.isArray(rows)?rows:[]).filter(r=>r&&r.case_id==="daniel-trauma-v1").slice(0,20);const areas=AREAS.map(([key,label,read])=>{const values=valid.map(read).filter(v=>typeof v==="boolean");return {key,label,seen:values.length,missing:values.filter(v=>!v).length}});return {cases:valid.length,areas,focus:areas.filter(a=>a.seen>=2&&a.missing>=2&&a.missing/a.seen>=.5).sort((a,b)=>b.missing/b.seen-a.missing/a.seen)[0]?.label||null}}
export function studyReply(intent,topic,c,who,profile){if(intent==="help"){let answer=c.phase==="finished"?"Revisemos el ejercicio terminado. Abrí la bitácora y elegí una decisión para analizar.":c.phase==="paused"?"El ejercicio está en pausa. Podés revisar las herramientas y reanudar cuando estés listo.":c.count===0?"Vamos juntos. Observá la escena y acercate a Daniel desde Paciente. Podés preguntarle qué siente o explorar una zona. Registrá lo que encontrás.":c.lastRead===null?"Podés abrir Monitor y registrar una lectura para comparar lo que observaste con los valores del caso.":c.lastReevaluation===null?"Revisá las observaciones registradas en la bitácora y utilizá Reevaluar para comparar el estado actual.":"Revisá la bitácora, compará tus observaciones y explicá qué cambió.";if(profile?.focus)answer+=" En tus ejercicios guardados aparece con frecuencia "+profile.focus+" sin registro; podemos practicarlo.";return answer}
 if(intent==="explain"){if(topic==="bleed"||topic==="review")return "En este simulador, detener el sangrado externo no elimina el déficit acumulado. Los valores pueden seguir evolucionando. Compará las mediciones anteriores y posteriores; no es un modelo clínico validado.";
 if(topic==="monitor")return "El monitor muestra valores sintéticos del paciente en distintos momentos. Una lectura aislada y una tendencia no son lo mismo: la segunda compara mediciones en el tiempo.";
 if(topic==="resp")return "El caso registra el estado del equipo de oxígeno y las variaciones sintéticas de la respiración. Conectar un equipo no equivale a demostrar que el paciente mejoró.";
 return "Puedo explicar cómo funciona este caso y buscar material de estudio. Para fundamentar una explicación clínica necesito una fuente revisada; decime qué concepto querés aclarar."}
 return null}
