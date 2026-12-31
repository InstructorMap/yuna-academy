// Fictional lower-limb exercise. Language evidence is not a measure of clinical accuracy.
export function evidence(tool,description){
 const t=description.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const location=/pierna|muslo|pantorrilla|miembro inferior|extremidad inferior/.test(t);
 const conflict=/brazo|cuello|cabeza|torax|flojo|suelto|\bno\b|sin presion/.test(t);
 const applied=(tool==="torniquete"?/ajust|tens|gir|apriet|apret/:
 tool==="vendaje israelí"?/vend|envol|fij|ajust|presion/:/presion|comprim|mantengo|apriet|apret/).test(t);
 const check=/verific|revis|comprue|reeval|observo|confirm/.test(t);
 return {location,applied,check,conflict,model:conflict?"unresolved":location&&applied?"contained":"unknown"};
}
export function beginTask(s,action,meta){
 const who=/^sof|^soph/.test(meta?.actor||"")?"sophia":/^apol/.test(meta?.actor||"")?"apollo":action==="control"?"apollo":"sophia";
 const task={who,action,start:s.t,end:s.t+(action==="control"?12:8)};
 s.tasks[who]=task;
 return task;
}
export function reportLines(s){
 const has=id=>s.events.some(e=>e.action===id);
 const lines=["Escena · "+(has("scene_note")?"observación registrada":"sin descripción"),
 "Valoración primaria · "+Object.keys(s.clinical?.primary||{}).length+" regiones registradas",
 "Comunicación · "+s.dialogue.length+" intercambios",
 "Trabajo en equipo · "+s.assignments.length+" tareas asignadas",
 "Reevaluación tras la última intervención · "+(s.attempts.length?(s.attempts.at(-1).outcome==="en curso"||s.attempts.at(-1).outcome.startsWith("interrumpida")?"sin resultado":s.events.slice(s.events.findLastIndex(e=>e.action==="crew_result")+1).some(e=>e.action==="reevaluar")?"registrada":"pendiente"):"sin intervención verbal")];
 for(const a of s.attempts){
  const e=a.evidence;
  lines.push(a.start+" s · "+a.who+" · "+a.tool+" · "+a.description,
   "Menciones detectadas · "+[e.location?"zona del caso":"zona sin confirmar",e.applied?"maniobra":"maniobra sin identificar",e.check?"verificación":"verificación sin identificar"].join(" / ")+" · "+a.outcome);
 }
 return lines;
}
export function showPracticeReport(root,s){
 let box=root.querySelector("#crew-review");
 if(!box){box=document.createElement("section");box.id="crew-review";root.prepend(box)}
 const h=document.createElement("h3");h.textContent="Devolución de la práctica";
 box.replaceChildren(h);
 for(const line of [...reportLines(s),"Modelo ficticio. La detección de palabras no valida una técnica. Revisión docente necesaria."]){
  const p=document.createElement("p");p.textContent=line;box.append(p);
 }
}
