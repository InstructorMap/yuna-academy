import {caseFact} from "./xr-replies.mjs?v=2";
// ACSA E7: deterministic, fictional scenario dialogue. Not a medical decision system.
import {phrase} from "./case-lines.mjs?v=2";
const norm=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function patientReply(question,s,v){
 if(s.phase!=="running")return single(question,s,v);
 if(s.scenario?.xr_model==="aed"||s.clinical?.consciousness==="unresponsive")return {topic:"silent",text:"El paciente no responde."};
 const pieces=norm(question).split(/(?:\s+y\s+|[?,;]+\s*)[¿ ]*(?=(?:como|donde|cuando|cuanto|que|desde|tenes|te|alergias|medicacion|antecedentes|podes|sentis|respiras|del|de|en una escala)\b)/).filter(Boolean).slice(0,4);
 const replies=pieces.map(part=>single(part,s,v));
 const scale=/\b(?:intensidad|cuanto (?:te )?duele|(?:del? )?(?:cero|uno|0|1) (?:al?|hasta) (?:diez|10))\b/.test(norm(question));
 const known=replies.filter(x=>x.topic!=="unspecified");
 if(scale){
  if(!/duele|dolor|donde/.test(norm(question))&&known.length===1&&known[0].topic==="general")known.length=0;
  known.push({topic:"injury",text:"No sabría darte un número."});
 }
 if(!known.length)return single(question,s,v);
 return {topic:known[0].topic,text:[...new Set(known.map(x=>x.text))].join(" ")};
}
function single(question,s,v){
 const q=norm(question),stress=Number(s.stress)||0;
 if(s.phase!=="running")return {topic:"inactive",text:"El paciente del caso solo responde mientras la simulación está en curso."};
 if(s.scenario?.library){
  if(s.clinical?.consciousness==="unresponsive")return {topic:"silent",text:"El paciente no responde verbalmente."};
  const h=s.scenario.patient_history||{};
  if(/estoy (?:aca|aqui) (?:para ayudarte|con vos)|te voy a (?:ayudar|acompanar)|quedate tranquilo/.test(q))return {topic:"comfort",text:stress>.55?"Gracias... me cuesta concentrarme.":"Gracias, estoy preocupado, pero te escucho."};
  if(/^(?:[¿ ]*)?(?:y ahora|como sigue|como te sentis ahora|que cambio|sigue igual)[?.! ]*$/.test(q))return {topic:"symptoms",text:s.clinical?.consciousness==="confused"?"Me cuesta concentrarme.":(s.bleeding?"Sigo viendo sangre.":h.symptoms||"Todavía tengo malestar.")+" "+(stress>.55?"Me siento más agotado.":"No sé decirte si cambió mucho.")};
  if(/sangr|hemorrag/.test(q))return {topic:"injury",text:s.bleeding?"Veo que sigue sangrando.":s.scenario.bleeding?"Ya no veo el sangrado externo.":"No veo sangre."};
  if(/sintoma|que sentis|que te pasa|que te duele|como te sentis|como estas|dolor|falta de aire|dificultad.*respir|respir.*dificultad/.test(q)&&!/(donde|desde cuando|cuanto|intensidad|irradia|empeora|mejora|tipo|como es.*dolor)/.test(q))return {topic:"symptoms",text:(h.symptoms||"Tengo malestar.")+(stress>.55?" Me cuesta concentrarme cada vez más.":"")};
  for(const [key,re] of [["onset",/cuando.*empezo|inicio.*molestia|desde cuando/],["duration",/cuanto.*dura|constante|intermitente/],["severity",/cuanto.*duele|intensidad|escala/],["quality",/tipo.*dolor|como es.*dolor/],["provoking",/empeora|mejora|provoca|alivia/],["radiation",/irradia|corre.*dolor|se extiende/]])if(re.test(q))return {topic:key,text:h[key]||"No tengo ese dato confirmado."};
 }
 const fact=caseFact(q,s);if(fact)return fact;
 if(s.scenario&&/sangr|ocurr|pierna|dolor|duele|lastim|herida|donde|que paso|que te paso|accidente|mecanismo|bicicleta/.test(q))return {topic:"unknown-history",text:"No tengo ese dato en este escenario."};
 if(/^(?:hola|buen dia|buenas|buenas tardes|buenas noches)[ .!?¡¿]*$/.test(q))return {topic:"greeting",text:s.scenario?"Hola. Te escucho.":"Hola. Estoy nervioso y me duele la pierna."};
 if(!s.scenario&&/nombre|como te llamas|identidad/.test(q))return {topic:"identity",text:phrase("identity")};
 if(!s.scenario&&/desde cuando|hace cuanto|cuando (?:empezo|comenzo|fue)/.test(q))return {topic:"mechanism",text:phrase("timing")};
 if(!s.scenario&&/donde (?:te )?duele|en que (?:lugar|parte)|donde (?:sentis|tenes) (?:el )?dolor/.test(q)&&s.bleeding)return {topic:"injury",text:phrase("location")};
 if(!s.scenario&&/testigo|alguien (?:mas|cerca|vio)|quien (?:llamo|pidio ayuda)/.test(q))return {topic:"witness",text:phrase("witness")};
 if(!s.scenario&&/estoy (?:aca|aqui) (?:para ayudarte|con vos)|te voy a (?:ayudar|acompanar)|quedate tranquilo/.test(q))return {topic:"comfort",text:phrase("reassurance")};
 if(!s.scenario&&/que (?:te )?paso|accidente|ocurr|mecanismo|cuando te|ca[ií]ste|bicicleta|como te (?:hiciste|lastimaste)/.test(q))return {topic:"mechanism",text:phrase("mechanism")};
 if(!s.scenario&&/podes escuchar|me ois|me escucha|me oye/.test(q))return {topic:"awareness",text:phrase(stress>.55?"hearing3":"helloPatient")};
 if(!s.scenario&&/dolor|duele|lastim|pierna|herida|sangr/.test(q))return {topic:"injury",text:phrase(s.bleeding?"injury":"pain")};
 if(/nombre|como te llamas|identidad/.test(q))return {topic:"identity",text:"Me llamo Daniel."};
 if(/alerg|medic|antecedent|enfermed|comi|beb|ultima comida|edad|anos tenes|vive|domicilio/.test(q))return {topic:"unknown-history",text:"No tengo ese dato registrado en este escenario. Anotalo como información pendiente."};
 if(/respir|aire|ahog|falta de aire/.test(q))return {topic:"breathing",text:stress>.55?"Me cuesta más respirar y estoy muy cansado.":stress>.2?"Estoy respirando rápido y me siento agitado.":"Estoy agitado, pero puedo hablar."};
 if(/mare|desmay|debil|siento|sentis|sentir|como estas|como te va/.test(q))return {topic:"general",text:stress>.55?"Estoy muy débil y mareado, me cuesta concentrarme.":stress>.2?"Estoy mareado y preocupado.":s.scenario?"Estoy consciente y nervioso.":"Estoy consciente, nervioso y me duele la pierna."};
 if(/dolor|duele|lastim|pierna|herida|sangr/.test(q))return {topic:"injury",text:s.bleeding?"Me duele la pierna y veo que sigue sangrando.":"Me sigue doliendo la pierna; parece que el sangrado externo ya no continúa."};
 if(/paso|accidente|ocurr|mecanismo|cuando/.test(q))return {topic:"mechanism",text:"Me lastimé la pierna. El mecanismo exacto y el momento previo al caso no están definidos."};
 if(/conciencia|escucha|responde|orienta/.test(q))return {topic:"awareness",text:stress>.55?"Te escucho, pero me cuesta concentrarme.":"Sí, te escucho."};
 if(s.scenario?.library)return {topic:"unspecified",text:s.clinical?.consciousness==="confused"?"Me cuesta concentrarme... no puedo precisar esa información.":"No tengo ese dato confirmado. "+(s.scenario.patient_history?.symptoms||"Sigo sintiendo malestar.")};
 return {topic:"unspecified",text:"No sé responderte eso. ¿Me podés preguntar de otra manera?"};
}
export function mentorReply(question,s,v,who,history=[]){
 const q=norm(question),eq=s.equipment||{},last=[...(s.events||[])].reverse().find(e=>!["inicio","fin","dialogo"].includes(e.action));
 const topics=[
 [/oxigen|satur|respir|ventil|torax/,"resp","El sistema de oxígeno virtual está "+(eq.oxygen?"conectado":"desconectado")+". La saturación sintética actual es "+v.spo2+"%.","¿Qué observaciones respiratorias respaldan tu interpretación?","¿Qué limitaciones tiene este valor aislado y cómo comprobarías la tendencia?"],
 [/sangr|hemorrag|herida|shock|perfus/,"bleed","El evento de sangrado externo está "+(s.bleeding?"activo":"controlado")+".","¿Qué hallazgo justifica tu prioridad frente a otros problemas?","¿Qué cambio esperarías observar y qué hallazgo te haría reconsiderar?"],
 [/desfibr|descarga|ritmo/,"defib","El desfibrilador virtual está "+(eq.defib?"autocomprobado":"en reposo")+". Este caso no simula descargas.","¿Qué información del escenario necesitarías para justificar cualquier decisión sobre ese equipo?","¿Qué diferencias hay entre inspeccionar un equipo y registrar una intervención?"],
 [/monitor|presion|frecuencia|signos|vital|taquic/,"monitor","La telemetría sintética muestra FC "+v.hr+", PA "+v.sbp+"/"+v.dbp+" y FR "+v.rr+".","¿Qué relación encontrás entre esos datos y el estado del paciente?","¿Qué tendencia o dato faltante podría modificar tu hipótesis?"],
 [/reevalu|verific|respuesta|evoluc/,"review",last?"La última acción registrada fue: "+last.detail:"Todavía no hay una intervención registrada.","¿Qué resultado esperabas y cómo lo compararías con el registro anterior?","¿Qué harías si los datos nuevos contradicen tu expectativa?"],
 [/diagnost|hipotes|alternativ|evidenc/,"hypothesis","El caso es ficticio y no tiene diagnóstico automático.","¿Qué hipótesis explicaría los hallazgos que ya registraste?","¿Qué hallazgo sería incompatible con esa hipótesis?"]
 ];
 const t=topics.find(x=>x[0].test(q))||[null,"general",last?"Última acción del caso: "+last.detail:"El caso todavía no registra intervenciones.","¿Qué prioridad elegiste y en qué observación se apoya?","¿Qué información falta para distinguir entre las alternativas?"];
 const repeated=history.filter(h=>h.who===who&&h.topic===t[1]).length;
 const ask=repeated%2?who==="apollo"?"Concretá un criterio observable que podría cambiar tu decisión.":"Compará tu argumento anterior con lo que observás ahora: ¿qué cambió?":t[who==="apollo"?3:4];
 return {topic:t[1],text:t[2]+" "+ask};
}


