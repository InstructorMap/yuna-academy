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
 "explorar paciente":"evaluar","evaluar paciente":"evaluar","explorar cabeza":"cabeza","explorar torax":"torax","explorar extremidad":"extremidad","leer monitor":"monitor","leer signos vitales":"monitor","inspeccionar equipo":"equipo","inspeccionar bolso":"equipo","inspeccionar oxigeno":"oxygen","inspeccionar desfibrilador":"defib","solicitar recursos virtuales":"recursos","solicitar recursos":"recursos","reevaluar paciente":"reevaluar","reevaluar":"reevaluar","registrar control simulado":"control","controlar sangrado simulado":"control","velocidad normal":"speed1","velocidad dos":"speed2","velocidad 2":"speed2","velocidad cuatro":"speed4","velocidad 4":"speed4","guardar fundamento":"save","leer mentores":"mentors","leer apollo":"apollo","leer sophia":"sophia","ver bitacora":"log","descargar bitacora":"export"};
 const mentorCommands={"iniciar debate":"debate","detener debate":"stop","hablar con apollo":"apollo","hablar con sophia":"sophia","enviar respuesta":"send","enviar reflexion":"send","debate conjunto":"both"};
 const cmd=(mode==="sim"?simCommands:mentorCommands)[k];
 if(cmd)return {kind:"command",id:cmd};
 if(mode==="mentor"&&!/^(?:comando|acsa)\b/.test(n)&&raw.trim().length>0)return {kind:"dictate",text:raw.trim()};
 return {kind:"unknown"};
}
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
function create({mode,dispatch,dictate,confirmIds=[],onStop}){
 const root=document.querySelector("[data-voice-panel]");if(!root)return null;
 const $=id=>root.querySelector('[data-v="'+id+'"]'),status=t=>$("status").textContent=t;
 let rec=null,active=false,auto=false,busy=false,pending=null,epoch=0,rearm=0,timeout=0,localMode=false;
 const speakBox=$("spoken"),button=$("listen"),stopButton=$("stop"),consent=$("consent");
 function paint(){button.disabled=!Recognition||!consent.checked||active||busy;button.textContent=active?"Escuchando…":"🎙 Hablar";stopButton.disabled=!active&&!busy&&!auto&&!pending;root.dataset.listening=String(active)}
 function stop(){epoch++;auto=false;pending=null;clearTimeout(rearm);clearTimeout(timeout);$("auto").checked=false;const r=rec;rec=null;active=false;busy=false;try{r?.abort()}catch{}window.speechSynthesis?.cancel();onStop?.();paint();status("Voz detenida.")}
 function schedule(token){if(auto&&token===epoch&&!document.hidden&&consent.checked){clearTimeout(rearm);rearm=setTimeout(()=>{if(token===epoch)listen()},350)}}
 async function process(raw){if(busy||active)return;const value=String(raw).trim().slice(0,1000);if(!value)return;const token=epoch;busy=true;speakBox.textContent=value;paint();
 try{const p=parseVoice(value,mode);let result;
 if(p.kind==="cancel"){stop();return}
 if(p.kind==="confirm"){if(!pending){status("No hay una orden pendiente.");return}const id=pending;pending=null;result=await dispatch(id)}
 else if(pending){pending=null;status("Orden anterior cancelada. Repetí la nueva orden.");return}
 else if(p.kind==="command"){if(confirmIds.includes(p.id)){pending=p.id;status("Confirmá la orden diciendo «confirmar» o «cancelar».");await say("Confirmá la orden o decí cancelar.");return}result=await dispatch(p.id)}
 else if(p.kind==="dictate"){result=await dictate(p.text)}
 else{status("Orden no reconocida. No se modificó el caso. Consultá la lista de comandos.");return}
 if(token===epoch&&result)status(result);
 }catch{if(token===epoch)status("No se pudo ejecutar la orden. Usá los controles manuales.")}finally{if(token===epoch){busy=false;paint();schedule(token)}}
 }
 function listen(){if(!Recognition||!consent.checked||active||busy||document.hidden)return;const token=epoch;let final="",failed=false;let r;
 try{r=new Recognition();r.lang="es-AR";r.continuous=false;r.interimResults=true;r.maxAlternatives=1;if("processLocally"in r&&$("local").checked){r.processLocally=true;localMode=true}else localMode=false;rec=r;active=true;paint();status("Escuchando. Hablá cuando aparezca el indicador.");
 r.onresult=e=>{if(token!==epoch||rec!==r)return;let partial="";for(let i=e.resultIndex;i<e.results.length;i++){const v=e.results[i][0].transcript;if(e.results[i].isFinal)final+=v+" ";else partial+=v} speakBox.textContent=(final+partial).trim()};
 r.onerror=e=>{if(token!==epoch||rec!==r)return;failed=true;auto=false;$("auto").checked=false;status("Micrófono: "+({ "not-allowed":"permiso denegado","audio-capture":"no disponible","network":"error de conexión","no-speech":"no se detectó voz","language-not-supported":"idioma local no disponible"}[e.error]||"reconocimiento interrumpido")+". Podés usar el texto.")};
 r.onend=()=>{if(token!==epoch||rec!==r)return;clearTimeout(timeout);rec=null;active=false;paint();if(!failed&&final.trim())process(final);else{auto=false;$("auto").checked=false;paint();if(!failed)status("No se recibió una frase completa.")}};
 r.start();timeout=setTimeout(()=>{if(rec===r){try{r.stop()}catch{} }},20000);
 }catch{rec=null;active=false;auto=false;$("auto").checked=false;paint();status("No se pudo iniciar el reconocimiento. Usá texto o controles manuales.")}
 }
 function say(message,who="apollo"){return new Promise(resolve=>{const synth=window.speechSynthesis;if(!synth||!window.SpeechSynthesisUtterance){resolve();return}const voices=synth.getVoices().filter(v=>v.localService&&/^es(?:[-_]|$)/i.test(v.lang));if(!voices.length){resolve();return}const u=new SpeechSynthesisUtterance(message);u.voice=voices[who==="sophia"&&voices.length>1?1:0];u.lang=u.voice.lang;u.pitch=who==="sophia"?1.12:.9;let done=false;const finish=()=>{if(done)return;done=true;clearTimeout(t);resolve()};const t=setTimeout(()=>{synth.cancel();finish()},22000);u.onend=finish;u.onerror=finish;try{synth.speak(u)}catch{finish()}})}
 consent.onchange=()=>{if(!consent.checked)stop();paint()};$("auto").onchange=()=>{auto=$("auto").checked&&consent.checked;if(!auto)$("auto").checked=false;paint()};button.onclick=()=>{auto=$("auto").checked;listen()};stopButton.onclick=stop;
 $("submit").onclick=()=>{const v=$("typed").value.trim();if(v&&!busy&&!active){$("typed").value="";process(v)}};
 $("typed").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("submit").click()}});
 if(!Recognition){status("Reconocimiento no disponible en este navegador. Probá por texto.");$("auto").disabled=true}
 let supportsLocal=false;try{supportsLocal=!!Recognition&&"processLocally"in Recognition.prototype}catch{}$("local").disabled=!supportsLocal;
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});window.addEventListener("pagehide",stop);paint();return {stop,say,process,get busy(){return busy||active}};
}
window.ACSAVoice=Object.freeze({create,parseVoice});
})();