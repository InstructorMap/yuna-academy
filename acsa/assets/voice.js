(()=>{"use strict";
function parseVoice(raw,mode){
 const normalize=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[.,¡!¿?;:]+/g," ").replace(/\s+/g," ").trim();
 const n=normalize(raw);
 if(n==="confirmar"||n==="confirmo")return {kind:"confirm"};
 if(n==="cancelar"||n==="cancelar comando"||n==="detener voz")return {kind:"cancel"};
 const m=raw.match(/^\s*(?:fundamento|argumento|mi razonamiento|mi respuesta|respuesta)\s*[:,]?\s+(.+)/i);
 if(m&&m[1].trim())return {kind:"dictate",text:m[1].trim()};
 const k=n.replace(/^(?:acsa |comando )+/,"");
 const simCommands={
 "iniciar caso":"start","inicia el caso":"start","reanudar caso":"start","continuar caso":"start","pausar caso":"pause","pausa el caso":"pause","finalizar caso":"finish","reiniciar caso":"reset",
 "abrir escena":"room","abrir ambulancia":"room","cerrar escena":"close","ver cabina":"interior","primera persona":"interior","vista abierta":"cutaway","ver exterior":"exterior","acercar paciente":"patient","acercar monitor":"viewmonitor","restablecer camara":"interior",
 "explorar paciente":"evaluar","evaluar paciente":"evaluar","explorar cabeza":"cabeza","explorar torax":"torax","explorar extremidad":"extremidad","leer monitor":"monitor","leer signos vitales":"monitor","inspeccionar equipo":"equipo","inspeccionar bolso":"equipo","inspeccionar oxigeno":"oxygen","inspeccionar desfibrilador":"defib","solicitar recursos virtuales":"recursos","solicitar recursos":"recursos","reevaluar paciente":"reevaluar","reevaluar":"reevaluar","registrar control simulado":"control","controlar sangrado simulado":"control","velocidad normal":"speed1","velocidad dos":"speed2","velocidad 2":"speed2","velocidad cuatro":"speed4","velocidad 4":"speed4","guardar fundamento":"save","leer mentores":"mentors","leer apollo":"apollo","leer sophia":"sophia","ver bitacora":"log","descargar bitacora":"export","conectar monitor":"monitor_on","conectar sensores":"monitor_on","desconectar monitor":"monitor_off","desconectar sensores":"monitor_off","conectar oxigeno":"oxygen_on","desconectar oxigeno":"oxygen_off","comprobar desfibrilador":"defib_on","autocomprobar desfibrilador":"defib_on","dejar desfibrilador en reposo":"defib_off","abrir bolso":"bag_open","cerrar bolso":"bag_close","hablar con paciente":"patient_dialogue","hablar con apollo":"apollo_dialogue","hablar con sophia":"sophia_dialogue","debate conjunto":"both_dialogue"};
 const mentorCommands={"iniciar debate":"debate","detener debate":"stop","hablar con apollo":"apollo","hablar con sophia":"sophia","enviar respuesta":"send","enviar reflexion":"send","debate conjunto":"both"};
 const cmd=(mode==="sim"&&/[¿?]/.test(raw))?null:(mode==="sim"?simCommands:mentorCommands)[k];
 if(cmd)return {kind:"command",id:cmd};
 if(mode==="sim"){const direct=raw.match(/^\s*(paciente|daniel|apollo|sophia|mentores)\s*[,?:]\s*(.+)/i);if(direct)return {kind:"conversation",target:direct[1].toLowerCase()==="daniel"?"patient":({paciente:"patient",mentores:"both"}[direct[1].toLowerCase()]||direct[1].toLowerCase()),text:direct[2].trim()};if(!/^(?:comando|acsa)\b/.test(n))return {kind:"conversation",text:raw.trim()}}
 if(mode==="mentor"&&!/^(?:comando|acsa)\b/.test(n)&&raw.trim().length>0)return {kind:"dictate",text:raw.trim()};
 return {kind:"unknown"};
}
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
// Shared local-only voice profiles for the original ACSA mentors.
const profiles={apollo:{rate:.94,pitch:.96},sophia:{rate:1,pitch:1.06},patient:{rate:.91,pitch:1}};
const voiceEvent=(who,phase,extra={})=>window.dispatchEvent(new CustomEvent("acsa:mentor-voice",{detail:{who,phase,...extra}}));
function localVoices(){return (window.speechSynthesis?.getVoices()||[]).filter(v=>v.localService===true&&/^es(?:[-_]|$)/i.test(v.lang)).sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name))}
function score(v){return (/natural|premium|enhanced|mejorada|neural/i.test(v.name)?40:0)+(/^es[-_]AR$/i.test(v.lang)?25:/^es[-_](MX|US|419|CO|CL)$/i.test(v.lang)?12:0)+(v.default?2:0)}
function preference(who){try{return localStorage.getItem("acsa.mentor.voice."+who)||""}catch{return ""}}
function setPreference(who,value){if(!profiles[who])return;try{localStorage.setItem("acsa.mentor.voice."+who,value||"")}catch{}}
function chooseVoice(who){const vs=localVoices(),picked=vs.find(v=>v.voiceURI===preference(who));if(picked)return picked;const first=vs.find(v=>v.voiceURI===preference("apollo"))||vs[0];return who==="sophia"?vs.find(v=>v.voiceURI!==first?.voiceURI)||first:first}
let currentSpeech=null;
function cancelSpeech(){const job=currentSpeech;if(job)job.finish("cancelled");window.speechSynthesis?.cancel()}
function speakMentor(message,who="apollo"){return new Promise(resolve=>{const synth=window.speechSynthesis,voice=chooseVoice(who),p=profiles[who];if(!synth||!window.SpeechSynthesisUtterance||!voice||!p){resolve("unavailable");return}cancelSpeech();const u=new SpeechSynthesisUtterance(String(message));u.voice=voice;u.lang=voice.lang;u.rate=p.rate;u.pitch=p.pitch;let done=false,timer=0;const job={finish};currentSpeech=job;
function finish(result){if(done)return;done=true;clearTimeout(timer);if(currentSpeech===job)currentSpeech=null;voiceEvent(who,"end",{result});resolve(result)}
u.onstart=()=>{if(!done)voiceEvent(who,"start",{text:String(message),rate:u.rate})};u.onboundary=e=>{if(!done)voiceEvent(who,"boundary",{charIndex:e.charIndex})};u.onend=()=>finish("spoken");u.onerror=()=>finish("error");timer=setTimeout(()=>{finish("timeout");synth.cancel()},Math.min(45000,Math.max(8000,String(message).length*125)));try{synth.speak(u)}catch{finish("error")}})}

function create({mode,dispatch,dictate,converse,confirmIds=[],onStop}){
 const root=document.querySelector("[data-voice-panel]");if(!root)return null;
 const $=id=>root.querySelector('[data-v="'+id+'"]'),status=t=>$("status").textContent=t;
 let rec=null,active=false,auto=false,busy=false,pending=null,epoch=0,rearm=0,timeout=0,localMode=false;
 const speakBox=$("spoken"),button=$("listen"),stopButton=$("stop"),consent=$("consent");
 function paint(){button.disabled=!Recognition||!consent.checked||active||busy;button.textContent=active?"Escuchando…":"🎙 Hablar";stopButton.disabled=!active&&!busy&&!auto&&!pending;root.dataset.listening=String(active)}
 function stop(){epoch++;auto=false;pending=null;clearTimeout(rearm);clearTimeout(timeout);$("auto").checked=false;const r=rec;rec=null;active=false;busy=false;try{r?.abort()}catch{}cancelSpeech();onStop?.();paint();status("Voz detenida.")}
 function schedule(token){if(auto&&token===epoch&&!document.hidden&&consent.checked){clearTimeout(rearm);rearm=setTimeout(()=>{if(token===epoch)listen()},350)}}
 async function process(raw,source="text"){if(busy||active)return;const value=String(raw).trim().slice(0,1000);if(!value)return;const token=epoch;busy=true;speakBox.textContent=value;paint();
 try{const p=parseVoice(value,mode);let result;const context={source,isCurrent:()=>token===epoch};
 if(p.kind==="cancel"){stop();return}
 if(p.kind==="confirm"){if(!pending){status("No hay una orden pendiente.");return}const id=pending;pending=null;result=await dispatch(id,context)}
 else if(pending){pending=null;status("Orden anterior cancelada. Repetí la nueva orden.");return}
 else if(p.kind==="command"){if(confirmIds.includes(p.id)){pending=p.id;status("Confirmá la orden diciendo o escribiendo «confirmar» o «cancelar».");if(source==="voice")await say("Confirmá la orden o decí cancelar.");return}result=await dispatch(p.id,context)}
 else if(p.kind==="dictate"){result=await dictate(p.text,context)}
 else if(p.kind==="conversation"&&converse){result=await converse(p.text,p.target,context)}
 else{status("Orden no reconocida. No se modificó el caso. Consultá la lista de comandos.");return}
 if(token===epoch&&result)status(result);
 }catch{if(token===epoch)status("No se pudo ejecutar la orden. Usá los controles manuales.")}finally{if(token===epoch){busy=false;paint();schedule(token)}}
 }
 function listen(){if(!Recognition||!consent.checked||active||busy||document.hidden)return;const token=epoch;let final="",failed=false;let r;
 try{r=new Recognition();r.lang="es-AR";r.continuous=false;r.interimResults=true;r.maxAlternatives=1;if("processLocally"in r&&$("local").checked){r.processLocally=true;localMode=true}else localMode=false;rec=r;active=true;paint();status("Escuchando. Hablá cuando aparezca el indicador.");
 r.onresult=e=>{if(token!==epoch||rec!==r)return;let partial="";for(let i=e.resultIndex;i<e.results.length;i++){const v=e.results[i][0].transcript;if(e.results[i].isFinal)final+=v+" ";else partial+=v} speakBox.textContent=(final+partial).trim()};
 r.onerror=e=>{if(token!==epoch||rec!==r)return;failed=true;auto=false;$("auto").checked=false;status("Micrófono: "+({ "not-allowed":"permiso denegado","audio-capture":"no disponible","network":"error de conexión","no-speech":"no se detectó voz","language-not-supported":"idioma local no disponible"}[e.error]||"reconocimiento interrumpido")+". Podés usar el texto.")};
 r.onend=()=>{if(token!==epoch||rec!==r)return;clearTimeout(timeout);rec=null;active=false;paint();if(!failed&&final.trim())process(final,"voice");else{auto=false;$("auto").checked=false;paint();if(!failed)status("No se recibió una frase completa.")}};
 r.start();timeout=setTimeout(()=>{if(rec===r){try{r.stop()}catch{} }},20000);
 }catch{rec=null;active=false;auto=false;$("auto").checked=false;paint();status("No se pudo iniciar el reconocimiento. Usá texto o controles manuales.")}
 }
 function say(message,who="apollo"){return speakMentor(message,who)}
 consent.onchange=()=>{if(!consent.checked)stop();paint()};$("auto").onchange=()=>{auto=$("auto").checked&&consent.checked;if(!auto)$("auto").checked=false;paint()};button.onclick=()=>{auto=$("auto").checked;listen()};stopButton.onclick=stop;
 $("submit").onclick=()=>{const v=$("typed").value.trim();if(v&&!busy&&!active){$("typed").value="";process(v)}};
 $("typed").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("submit").click()}});
 if(!Recognition){status("Reconocimiento no disponible en este navegador. Probá por texto.");$("auto").disabled=true}
 let supportsLocal=false;try{supportsLocal=!!Recognition&&"processLocally"in Recognition.prototype}catch{}$("local").disabled=!supportsLocal;
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});window.addEventListener("pagehide",stop);paint();return {stop,say,process,get busy(){return busy||active}};
}
window.ACSAVoice=Object.freeze({create,parseVoice,localVoices,chooseVoice,setPreference,preference,speakMentor,cancelSpeech});
})();