import {beginTask,evidence} from "./crew-practice.mjs";
import {newClinical,recordPathway} from "./clinical-pathway.mjs?v=1";
import {hasProfile,initProfile,advanceProfile} from "./profile-physiology.mjs?v=1";
import {PHYSIOLOGY_ID,initialPhysiology,advancePhysiology} from "./physiology.mjs?v=3";
export function createEngine(scenario=null){
 let s;const reset=()=>{s={tasks:{},attempts:[],assignments:[],t:0,phase:"ready",stress:0,bleeding:true,physiologyModel:PHYSIOLOGY_ID,physiology:initialPhysiology(),clinical:newClinical(),hr:108,sbp:104,dbp:70,spo2:97,rr:24,etco2:35,temp:36.5,equipment:{monitor:false,oxygen:false,defib:false,bag:false},oxygenEffect:0,dialogue:[],events:[],samples:[]};if(scenario){s.scenario=scenario;for(const k of ['hr','sbp','dbp','spo2','rr','etco2','temp'])s[k]=Number(scenario[k]);s.bleeding=!!scenario.bleeding;if(scenario.xr_model==="aed")s.clinical.consciousness="unresponsive";if(hasProfile(scenario.clinical_profile))initProfile(s)}return snap()};
 const snap=()=>JSON.parse(JSON.stringify(s));const vitals=()=>Object.fromEntries(["hr","sbp","dbp","spo2","rr","etco2","temp"].map(k=>[k,k==="temp"?Math.round(s[k]*10)/10:Math.round(s[k])]));
 const log=(action,reason="",detail="")=>s.events.push({t:s.t,action,reason,detail,vitals:vitals()});
 const sample=()=>s.samples.push({t:s.t,...vitals(),stress:s.stress});reset();
 const start=scene=>{if(s.phase==="ready"){if(scene?.confirmation)s.scene={...scene};log("inicio","",s.scene?"Escena · "+s.scene.risk+". "+s.scene.confirmation+". Revisiones adicionales: "+s.scene.attempts+".":"");sample()}if(["ready","paused"].includes(s.phase))s.phase="running";return snap()};
 const pause=()=>{if(s.phase==="running")s.phase="paused";return snap()};
 const finish=()=>{if(["running","paused"].includes(s.phase)){s.phase="finished";
 for(const a of s.attempts)if(a.outcome==="en curso"){
  a.outcome="interrumpida al finalizar el caso";log("crew_interrupted","",a.tool+" · "+a.outcome)
 }
 s.tasks={};log("fin");sample()}return snap()};
 function step(n=1){if(!Number.isInteger(n)||n<1||n>60)throw Error("invalid step");for(let i=0;i<n&&s.phase==="running";i++){s.t++;
 for(const a of s.attempts)if(a.end===s.t&&a.outcome==="en curso"){
  const model=a.evidence.model;
  if(!s.bleeding)a.outcome="sin sangrado activo al completar";
  else if(model==="contained"){s.bleeding=false;a.outcome="sangrado contenido en el modelo"}
  else a.outcome=model==="unresolved"?"persiste el sangrado simulado":"descripción insuficiente para modelar el efecto";
  log("crew_result","",a.tool+" · "+a.outcome);
 }
 if(hasProfile(scenario?.clinical_profile))advanceProfile(s);else {advancePhysiology(s);s.clinical.burden=s.stress;if(scenario?.xr_model!=="aed")s.clinical.consciousness=s.stress>.82?"unresponsive":s.stress>.55?"confused":"alert";}if(s.t%5===0)sample();if(s.t>=600)finish()}return snap()}
 function act(action,reason="",metadata=null){if(s.phase!=="running")return {ok:false,detail:"Iniciá o reanudá el caso."};if(typeof reason!=="string"||reason.length>1000||s.events.length>=200)return {ok:false,detail:"Acción no disponible."};
 if(scenario?.xr_model==="aed"&&["pulse_check","pressure_check","ventilate","ventilate_off","splint_apply","assess_b","assess_c","assess_e"].includes(action))return {ok:false,detail:"Práctica de reconocimiento del equipo, sin telemetría clínica."};
 if(metadata?.source==="voice-plan"&&action==="control"){
  if(!s.bleeding)return {ok:false,detail:"Sin sangrado activo en el escenario."};
  if(!["torniquete","vendaje israelí","compresión","compresión directa"].includes(metadata.tool)||typeof metadata.description!=="string"||!metadata.description.trim()||metadata.description.length>400)return {ok:false,detail:"Falta una descripción válida de la maniobra."};
  const assigned=/^sof|^soph/.test(metadata.actor||"")?"sophia":"apollo";
  if(s.tasks[assigned]?.end>s.t)return {ok:false,detail:"Estoy ocupado con otra tarea. Pedísela al otro compañero."};
  if(s.attempts.some(a=>a.end>s.t))return {ok:false,detail:"Hay una intervención en curso."};
  const task=beginTask(s,action,metadata);
  const a={...task,tool:metadata.tool,description:metadata.description,evidence:evidence(metadata.tool,metadata.description),outcome:"en curso"};
  s.assignments.push(task);s.attempts.push(a);
  log("crew_attempt",a.description,a.who+" · "+a.tool);
  return {ok:true,detail:"Iniciando la maniobra simulada. Voy a informar el resultado."};
 }
 if(action==="scene_note"){
   if(!reason.trim())return {ok:false,detail:"Falta la observación."};
   s.scene={...s.scene,risk:reason.trim().slice(0,220),confirmation:"Observación del alumno sin validar",attempts:s.scene?.attempts||0};
   log(action,"",s.scene.risk);return {ok:true,detail:"Observación registrada."};
 }
 if(["crew_pressure","crew_pulse"].includes(action)){
   if(scenario?.xr_model==="aed")return {ok:false,detail:"Sin telemetría en esta práctica."};
   const v=vitals();
   const actor=/^apol/.test(metadata?.actor||"")?"apollo":"sophia";if(s.tasks[actor]?.end>s.t&&s.tasks[actor].action)return {ok:false,detail:"Estoy realizando la maniobra. Pedile la medición al otro compañero."};s.assignments.push(beginTask(s,action,metadata));
   const detail=action==="crew_pressure"?"Presión simulada "+v.sbp+" sobre "+v.dbp+".":"Frecuencia cardíaca simulada "+v.hr+" por minuto. La palpación radial no está modelada.";
   log(action,reason,detail);return {ok:true,detail};
 }
 const pathway=recordPathway(s,action,vitals(),metadata);if(pathway){if(pathway.ok){log(action,reason.trim(),pathway.detail);sample()}return pathway}
 const details={monitor_on:"Monitor virtual conectado al paciente; los valores siguen siendo sintéticos.",monitor_off:"Monitor virtual desconectado. La telemetría docente permanece disponible.",oxygen_on:"Oxígeno virtual conectado; activa una variación sintética de SpO₂, no validada clínicamente.",oxygen_off:"Sistema de oxígeno virtual desconectado.",defib_on:"Autocomprobación virtual del desfibrilador registrada. No habilita una descarga.",defib_off:"Desfibrilador virtual en reposo.",bag_open:"Bolso virtual abierto; material de entrenamiento disponible.",bag_close:"Bolso virtual cerrado.",cabeza:"Exploración ficticia de cabeza: paciente consciente y responde al llamado.",torax:"Observación ficticia del tórax: movimiento respiratorio visible; contrastá con el monitor.",extremidad:"Exploración ficticia de extremidad: observá el estado del evento de sangrado registrado.",monitor:"Lectura del monitor sintético: interpretá los valores y compará con las tendencias.",equipo:"Inspección de equipo virtual: disponible para la práctica, sin intervención registrada.",evaluar:"Exploración virtual: paciente consciente, pálido; observá el estado actual del evento de sangrado.",control:"Se detiene el incremento de pérdida simulada. El déficit previo persiste; compará las tendencias.",reevaluar:"Nueva observación registrada; compará la tendencia.",recursos:"Solicitud virtual registrada; no se contactó a ningún servicio."};
 const model=scenario?.xr_model;
 if(model==="aed"){
  details.evaluar=details.cabeza=details.torax="El paciente no responde. Caso de reconocimiento y preparación del equipo. Sin telemetría clínica.";
  details.monitor=details.monitor_on="Monitor de prueba. Los valores no corresponden al paciente.";
  if(action==="oxygen_on")return {ok:false,detail:"Función fuera de esta práctica de equipo."};
 }else if(scenario&&!s.bleeding){
  details.evaluar=String(scenario.brief||"Observá el estado del paciente y registrá los hallazgos.").slice(0,280);
  if(model==="neuro")details.cabeza="El paciente refiere dificultad súbita para mover un brazo.";
  if(["air","child","chest"].includes(model))details.torax=String(scenario.brief||"Observá el estado del paciente y registrá los hallazgos.").slice(0,280);
 }
 if(s.clinical.consciousness==="unresponsive"&&model!=="aed"){details.evaluar="Sin respuesta verbal simulada. Registrá los hallazgos observables.";details.cabeza=details.evaluar}
 if(!Object.hasOwn(details,action)||typeof reason!=="string"||reason.length>1000||s.events.length>=200)return {ok:false,detail:"Acción no disponible."};const change={monitor_on:["monitor",true],monitor_off:["monitor",false],oxygen_on:["oxygen",true],oxygen_off:["oxygen",false],defib_on:["defib",true],defib_off:["defib",false],bag_open:["bag",true],bag_close:["bag",false]}[action];if(change){if(s.equipment[change[0]]===change[1])return {ok:false,detail:"El equipo ya está en ese estado."};s.equipment[change[0]]=change[1]}if(action==="control"){if(s.attempts.some(a=>a.end>s.t))return {ok:false,detail:"Hay una maniobra en curso."};if(!s.bleeding)return {ok:false,detail:"El evento ya está controlado."};s.bleeding=false}const tool=action==="control"&&["ar-contact","screen-contact","vr-contact"].includes(metadata?.source)?({tourniquet:"Torniquete",gauze:"Gasas",bandage:"Venda"})[metadata.tool]:null;log(action,reason.trim(),tool?details[action]+" Material virtual: "+tool+". Contacto y confirmación registrados; técnica no evaluada.":action==="extremidad"&&scenario&&!scenario.bleeding?"No se describe sangrado en esta extremidad.":action==="extremidad"?(s.bleeding?"Exploración ficticia: evento de sangrado activo.":"Exploración ficticia: evento de sangrado controlado; reevaluá la tendencia."):details[action]);sample();return {ok:true,detail:s.events[s.events.length-1].detail}}
 function recordDialogue(who,topic,question,answer){if(s.phase!=="running"||!["patient","apollo","sophia"].includes(who)||typeof question!=="string"||typeof answer!=="string"||question.length>1000||answer.length>1600||s.dialogue.length>=100||s.events.length>=200)return false;s.dialogue.push({t:s.t,who,topic,question,answer});log("dialogo","",who.toUpperCase()+": "+question+" — "+answer);return true}
 function annotate(i,reason){if(!Number.isInteger(i)||!s.events[i]||["inicio","fin","dialogo"].includes(s.events[i].action)||typeof reason!=="string"||reason.length>1000||!reason.trim())return false;s.events[i].reason=reason.trim();return true}
 const presentation=()=>({phase:s.phase,t:s.t,rhythm:s.clinical.rhythm});
 return {snapshot:snap,presentation,vitals,start,pause,finish,reset,step,act,annotate,recordDialogue};
};


