(()=>{"use strict";
function naturalSim(raw,n){
 const question=/[¿?]/.test(raw)||/^(?:que|cual|como|cuando|donde|por que|cuanto|debo|deberia|podria|puedo|es necesario|es correcto|conviene)\b/.test(n);
 const blocked=/\b(?:no|nunca|jamas|sin|si|supongamos|hipotesis|ejemplo)\b/.test(n);
 const direct=n.match(/^(?:hola\s+)?(daniel|paciente|apollo|sophia|sofia|mentores|ambos mentores)\s+(.+)$/);
 if(direct)return {kind:"conversation",target:({daniel:"patient",paciente:"patient",sofia:"sophia",mentores:"both","ambos mentores":"both"}[direct[1]]||direct[1]),text:raw.replace(/^(?:hola\s+)?(?:daniel|paciente|apollo|sophia|sof[ií]a|ambos mentores|mentores)[\s,:]+/i,"")};
 if(/\b(?:ustedes dos|los dos|ambos|apollo y sophia|apollo y sofia)\b/.test(n)&&(question||/\b(?:opinan|ayudar|piensan|parece|coinciden|explican)\b/.test(n)))return {kind:"conversation",target:"both",text:raw.trim()};
 if(question||blocked)return null;
 let k=n.replace(/^(?:por favor\s+|quiero\s+|vamos a\s+|necesito\s+|ahora\s+|me gustaria\s+|acsa\s+)+/,"").replace(/\s+por favor$/,"");
 const intents=[
 [/^(?:empezar|empeza|empecemos|inicia|iniciar|comenzar|comenza|comencemos|arrancar|arranca|reanuda|reanudar) (?:el |la |un )?(?:caso|simulacion|escenario|ejercicio)$/,"start"],
 [/^(?:pausa|pausar|detene|detener) (?:el |la )?(?:caso|simulacion|ejercicio)$/,"pause"],
 [/^(?:termina|terminar|finaliza|finalizar) (?:el |la )?(?:caso|simulacion|ejercicio)$/,"finish"],
 [/^(?:reinicia|reiniciar|restablece|restablecer) (?:el |la )?(?:caso|simulacion)$/,"reset"],
 [/^(?:conecta|conectar|coloca|colocar|pone|poner) (?:el |los |un )?(?:monitor|sensores|electrodos)$/,"monitor_on"],
 [/^(?:desconecta|desconectar|retira|retirar|quita|quitar|saca|sacar) (?:el |los )?(?:monitor|sensores|electrodos)$/,"monitor_off"],
 [/^(?:conecta|conectar|coloca|colocar|pone|poner|administra|administrar|da|dar) (?:el |la |un )?(?:oxigeno|mascarilla de oxigeno)(?: al paciente)?$/,"oxygen_on"],
 [/^(?:desconecta|desconectar|retira|retirar|quita|quitar|saca|sacar) (?:el |la )?(?:oxigeno|mascarilla de oxigeno)$/,"oxygen_off"],
 [/^(?:revisa|revisar|comproba|comprobar|verifica|verificar|autocomproba|autocomprobar) (?:el )?desfibrilador$/,"defib_on"],
 [/^(?:abre|abri|abrir) (?:el |la )?(?:bolso|botiquin|maletin)(?: medico)?$/,"bag_open"],
 [/^(?:cerra|cierra|cerrar) (?:el |la )?(?:bolso|botiquin|maletin)(?: medico)?$/,"bag_close"],
 [/^(?:evalua|evaluar|revisa|revisar|explora|explorar|examina|examinar) (?:al |el )?paciente$/,"evaluar"],
 [/^(?:lee|leer|mostra|mostrar|dame|decime|revisa|revisar|toma|tomar|controla|controlar) (?:los |el )?(?:signos vitales|constantes vitales|monitor)$/,"monitor"],
 [/^(?:reevalua|reevaluar|volvamos a evaluar|vuelve a evaluar|volve a evaluar)(?: (?:al |el )?paciente)?$/,"reevaluar"],
 [/^(?:controla|controlar|detene|detener) (?:el |la )?(?:sangrado|hemorragia)(?: simulad[oa])?$/,"control"],
 [/^(?:pedi|pedir|solicita|solicitar|llama|llamar) (?:un |una )?(?:refuerzos|ayuda|apoyo|recursos)(?: virtuales)?$/,"recursos"],
 [/^(?:acerca|acercar|enfoca|enfocar) (?:al |el )?paciente$/,"patient"],
 [/^(?:salir|sali|sal|cerrar|cerra) (?:de |del |la )?(?:vr|ar|realidad virtual|realidad aumentada|modo inmersivo)$/,"exit_xr"]
 ];const found=intents.find(([re])=>re.test(k));return found?{kind:"command",id:found[1]}:null;
}
function parseVoice(raw,mode){
 const normalize=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[.,¡!¿?;:]+/g," ").replace(/\s+/g," ").trim();
 const n=normalize(raw).replace(/\bapolo\b/g,"apollo").replace(/\bsofia\b/g,"sophia");
 if(mode==="sim"){
  const pair=n.match(/^(?:hola )?(?:apollo (?:y )?sophia|sophia (?:y )?apollo|ambos tutores|los dos tutores|tutores)(?: (.*))?$/);
  if(pair)return {kind:"conversation",target:"both",text:pair[1]||"hola"};
  const named=n.match(/^(?:hola )?(daniel|paciente|apollo|sophia|mentores)$/);
  if(named)return {kind:"conversation",target:({daniel:"patient",paciente:"patient",mentores:"both"})[named[1]]||named[1],text:"hola"};
  raw=raw.trim().replace(/^[¡¿]?(?:hola|buenas|buen d[ií]a)[,!\s]+(?=(?:apoll?o|sof[ií]a|sophia|daniel|paciente)\b)/i,"").replace(/\bapolo\b/gi,"Apollo").replace(/\bsof[ií]a\b/gi,"Sophia");
 }
 if(["confirmar","confirmo","si confirmo","si hacelo","si adelante","dale confirmo","correcto hacelo"].includes(n))return {kind:"confirm"};
 if(["cancelar","cancelar comando","detener voz","no lo hagas","no gracias"].includes(n))return {kind:"cancel"};
 const m=raw.match(/^\s*(?:fundamento|argumento|mi razonamiento|mi respuesta|respuesta)\s*[:,]?\s+(.+)/i);
 if(m&&m[1].trim())return {kind:"dictate",text:m[1].trim()};
 const k=n.replace(/^(?:acsa |comando )+/,"").replace(/^hablar con daniel$/,"hablar con paciente");
 if(mode==="sim"){
  const choose=k.match(/^(?:(?:quiero|puedo|necesito) )?hablar con (apollo|sophia|daniel|paciente|ambos|los tutores)$/);
  if(choose)return {kind:"command",id:(({daniel:"patient",paciente:"patient",ambos:"both","los tutores":"both"})[choose[1]]||choose[1])+"_dialogue"};
 }
 const simCommands={
 "iniciar caso":"start","inicia el caso":"start","reanudar caso":"start","continuar caso":"start","pausar caso":"pause","pausa el caso":"pause","finalizar caso":"finish","reiniciar caso":"reset",
 "abrir escena":"room","abrir ambulancia":"room","cerrar escena":"close","ver cabina":"interior","primera persona":"interior","vista abierta":"cutaway","ver exterior":"exterior","acercar paciente":"patient","acercar monitor":"viewmonitor","restablecer camara":"interior",
 "explorar paciente":"evaluar","evaluar paciente":"evaluar","explorar cabeza":"cabeza","explorar torax":"torax","explorar extremidad":"extremidad","leer monitor":"monitor","leer signos vitales":"monitor","inspeccionar equipo":"equipo","inspeccionar bolso":"equipo","inspeccionar oxigeno":"oxygen","inspeccionar desfibrilador":"defib","solicitar recursos virtuales":"recursos","solicitar recursos":"recursos","reevaluar paciente":"reevaluar","reevaluar":"reevaluar","registrar control simulado":"control","controlar sangrado simulado":"control","velocidad normal":"speed1","velocidad dos":"speed2","velocidad 2":"speed2","velocidad cuatro":"speed4","velocidad 4":"speed4","guardar fundamento":"save","leer mentores":"mentors","leer apollo":"apollo","leer sophia":"sophia","ver bitacora":"log","descargar bitacora":"export","conectar monitor":"monitor_on","conectar sensores":"monitor_on","desconectar monitor":"monitor_off","desconectar sensores":"monitor_off","conectar oxigeno":"oxygen_on","desconectar oxigeno":"oxygen_off","comprobar desfibrilador":"defib_on","autocomprobar desfibrilador":"defib_on","dejar desfibrilador en reposo":"defib_off","abrir bolso":"bag_open","cerrar bolso":"bag_close","hablar con paciente":"patient_dialogue","hablar con apollo":"apollo_dialogue","hablar con sophia":"sophia_dialogue","debate conjunto":"both_dialogue"};
 const mentorCommands={"iniciar debate":"debate","detener debate":"stop","hablar con apollo":"apollo","hablar con sophia":"sophia","enviar respuesta":"send","enviar reflexion":"send","debate conjunto":"both"};
 const cmd=(mode==="sim"&&/[¿?]/.test(raw))?null:(mode==="sim"?simCommands:mentorCommands)[k];
 if(cmd)return {kind:"command",id:cmd};
 if(mode==="sim"){
 const last=raw.trim().match(/^(.+?)[,?!\s]+\s*(daniel|apollo|sophia)[?!. ]*$/i);
 if(last&&!/\b(?:a|de|con|por|sobre|para|del|el|al|seg[uú]n)\s*$/i.test(last[1])&&(/[,?!¿]/.test(raw)||/^(?:hola|me escuch|me oi|que |c[oó]mo |d[oó]nde |pod[eé]s |necesito ayuda|ayudame|qu[eé] )/i.test(raw.trim()))&&!/^(?:hola[\s,]+)?(?:daniel|paciente|apollo|sophia|mentores)\b/i.test(raw.trim())){
  const who=last[2].toLowerCase();
  return {kind:"conversation",target:who==="daniel"?"patient":who,text:last[1].trim()};
 }
 const direct=raw.match(/^\s*(paciente|daniel|apollo|sophia|mentores)\s*[,?:]\s*(.+)/i);if(direct)return {kind:"conversation",target:direct[1].toLowerCase()==="daniel"?"patient":({paciente:"patient",mentores:"both"}[direct[1].toLowerCase()]||direct[1].toLowerCase()),text:direct[2].trim()};const natural=naturalSim(raw,n);if(natural)return natural;if(!/^(?:comando|acsa)\b/.test(n))return {kind:"conversation",text:raw.trim()}}
 if(mode==="mentor"&&!/^(?:comando|acsa)\b/.test(n)&&raw.trim().length>0)return {kind:"dictate",text:raw.trim()};
 return {kind:"unknown"};
}
const nativeVoice=(()=>{try{const c=window.Capacitor;return c?.isNativePlatform?.()&&(c.getPlatform?.()||c.platform)==="android"?(c.registerPlugin?.("AcsaNativeVoice")||c.Plugins?.AcsaNativeVoice):null}catch{return null}})();
let requestSequence=0;const requestId=()=>String(Date.now())+"-"+(++requestSequence);
class NativeRecognition{
 constructor(){this.processLocally=false;this.done=false;this.id=requestId()}
 async start(){try{
  const handle=await nativeVoice.addListener("recognition",e=>{if(this.done||e.id!==this.id)return;if(e.phase==="ready")this.onstart?.();else if(e.phase==="partial")this.result(e.text,false);else if(e.phase==="level")this.onlevel?.(e.level)});
  if(this.done){await handle.remove();return}this.handle=handle;
  const r=await nativeVoice.listen({requestId:this.id,local:this.processLocally,lang:this.lang,meter:!!this.onlevel});
  if(this.done)return;if(r?.error)this.onerror?.({error:r.error});else if(r?.text)this.result(r.text,true);
  this.end();
 }catch{if(!this.done){this.onerror?.({error:"service-unavailable"});this.end()}}}
 result(text,final){const item=[{transcript:String(text||"")}];item.isFinal=final;this.onresult?.({resultIndex:0,results:[item]})}
 end(){if(this.done)return;this.done=true;this.handle?.remove().catch(()=>{});this.onend?.()}
 stop(){nativeVoice.stopListening({requestId:this.id}).catch(()=>this.abort())}
 abort(){if(this.done)return;this.end();nativeVoice.cancelListening({requestId:this.id}).catch(()=>{})}
}
const Recognition=nativeVoice?NativeRecognition:window.SpeechRecognition||window.webkitSpeechRecognition;
// Shared local-only voice profiles for the original ACSA mentors.
const profiles={apollo:{rate:.92,pitch:.88},sophia:{rate:1.01,pitch:1.13},patient:{rate:.83,pitch:1.02},system:{rate:1,pitch:.98}};
const voiceEvent=(who,phase,extra={})=>window.dispatchEvent(new CustomEvent("acsa:mentor-voice",{detail:{who,phase,...extra}}));
function localVoices(){return (window.speechSynthesis?.getVoices()||[]).filter(v=>v.localService===true&&/^es(?:[-_]|$)/i.test(v.lang)).sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name))}
function score(v){return (/natural|premium|enhanced|mejorada|neural/i.test(v.name)?40:0)+(/^es[-_]AR$/i.test(v.lang)?25:/^es[-_](MX|US|419|CO|CL)$/i.test(v.lang)?12:0)+(v.default?2:0)}
function preference(who){try{return localStorage.getItem("acsa.mentor.voice."+who)||""}catch{return ""}}
function setPreference(who,value){if(!profiles[who])return;try{localStorage.setItem("acsa.mentor.voice."+who,value||"")}catch{}}
function chooseVoice(who){const vs=localVoices(),picked=vs.find(v=>v.voiceURI===preference(who));if(picked)return picked;const first=vs.find(v=>v.voiceURI===preference("apollo"))||vs[0];const second=vs.find(v=>v.voiceURI===preference("sophia"))||vs.find(v=>v.voiceURI!==first?.voiceURI)||first;return who==="sophia"?second:who==="patient"?vs.find(v=>v.voiceURI!==first?.voiceURI&&v.voiceURI!==second?.voiceURI)||first:first}
let currentSpeech=null,speechEpoch=0;
function cancelSpeech(){speechEpoch++;const job=currentSpeech;if(job){job.cancel?.();job.finish("cancelled");}window.speechSynthesis?.cancel()}
function speakNative(message,who){return new Promise(resolve=>{
 const id=requestId(),p=profiles[who];if(!p){resolve("unavailable");return}cancelSpeech();let done=false,started=false,handle,timer,startTimer;const cancel=()=>nativeVoice.cancelSpeech({requestId:id}).catch(()=>{});const job={finish,cancel};currentSpeech=job;
 function finish(result){if(done)return;done=true;clearTimeout(timer);clearTimeout(startTimer);handle?.remove().catch(()=>{});if(currentSpeech===job)currentSpeech=null;voiceEvent(who,started?"end":"prepare-end",{result});if(result!=="spoken"&&result!=="cancelled")window.dispatchEvent(new CustomEvent("acsa:voice-output-error",{detail:{result}}));resolve(result)}
 voiceEvent(who,"prepare");startTimer=setTimeout(()=>{cancel();finish("timeout")},3000);timer=setTimeout(()=>{cancel();finish("timeout")},Math.min(90000,Math.max(15000,String(message).length*150)));
 (async()=>{try{handle=await nativeVoice.addListener("speech",e=>{if(!done&&e.id===id&&e.phase==="start"&&!started){started=true;clearTimeout(startTimer);voiceEvent(who,"start",{text:String(message),rate:p.rate,provider:"android"})}});if(done){await handle.remove();return}const r=await nativeVoice.speak({requestId:id,who,text:String(message),rate:p.rate,pitch:p.pitch});if(!done)finish(r?.result||"error")}catch{finish("unavailable")}})();
})}
function speakLocal(message,who="apollo"){if(nativeVoice)return speakNative(message,who);return new Promise(resolve=>{const synth=window.speechSynthesis,voice=chooseVoice(who),p=profiles[who];if(!synth||!window.SpeechSynthesisUtterance||!voice||!p){resolve("unavailable");return}cancelSpeech();const u=new SpeechSynthesisUtterance(String(message));u.voice=voice;u.lang=voice.lang;u.rate=p.rate;u.pitch=p.pitch;let done=false,timer=0,started=false,startTimer;const job={finish};currentSpeech=job;
function finish(result){if(done)return;done=true;clearTimeout(timer);clearTimeout(startTimer);if(currentSpeech===job)currentSpeech=null;if(started)voiceEvent(who,"end",{result});else voiceEvent(who,"prepare-end",{result});resolve(result)}
startTimer=setTimeout(()=>{finish("timeout");synth.cancel()},3000);u.onstart=()=>{if(!done){started=true;clearTimeout(startTimer);voiceEvent(who,"start",{text:String(message),rate:u.rate,provider:"local"})}};u.onboundary=e=>{if(!done)voiceEvent(who,"boundary",{charIndex:e.charIndex})};u.onend=()=>finish("spoken");u.onerror=()=>finish("error");timer=setTimeout(()=>{finish("timeout");synth.cancel()},Math.min(45000,Math.max(8000,String(message).length*125)));try{voiceEvent(who,"prepare");synth.speak(u)}catch{finish("error")}})}

// Kokoro in-device, shared profiles. Model resources are downloaded once; no TTS API.
const kokoroSupported=!!window.ACSAKokoroClient||typeof window.Worker==="function"&&typeof window.WebAssembly==="object";
const kokoroUrl=typeof document!=="undefined"&&document.currentScript?.src?new URL("./kokoro-client.mjs?v=5",document.currentScript.src).href:null;
let kokoroModule=null,kokoroStatus=null;
const getKokoro=()=>window.ACSAKokoroClient?Promise.resolve(window.ACSAKokoroClient):(kokoroModule??=(import(kokoroUrl||"./assets/kokoro-client.mjs?v=5").catch(e=>{kokoroModule=null;throw e})));
const kokoroChoices=who=>{const ids=who==="patient"||who==="daniel"?["bm_george70_santa30"]:who==="apollo"?["em_alex"]:["ef_dora"];const names={em_alex:"Alex",bm_george:"George · español latino",bm_george_ar:"George · rioplatense",bm_george85_santa15:"George 85 / Santa 15 · rioplatense",bm_george70_santa30:"George 70 / Santa 30 · rioplatense",ef_dora:"Dora"};return ids.map(voiceURI=>({voiceURI,name:names[voiceURI],lang:"es-419",localService:true}))};
function configureCloud(){
 if(kokoroStatus)return;const root=document.querySelector("[data-voice-panel]");if(!root)return;
 const section=root.querySelector("section")||root,status=document.createElement("small");status.setAttribute("role","status");
 status.textContent=kokoroSupported?"Kokoro local · primera descarga aproximada: 100 MB. Después se reutiliza el modelo; no consume créditos de voz.":"Este dispositivo utiliza su voz local de respaldo.";
 section.append(status);kokoroStatus=status;
}
function setKokoroStatus(text){if(kokoroStatus)kokoroStatus.textContent=text}
function speakKokoro(text,who){return new Promise(resolve=>{
 const controller=new AbortController();let done=false,started=false;
 const deadline=setTimeout(()=>{if(!done&&!started){setKokoroStatus("La voz tardó en iniciar. Intentando con la voz del dispositivo.");finish("fallback")}},4500);
 const job={finish,cancel:()=>controller.abort()};currentSpeech=job;
 function finish(result){if(done)return;done=true;clearTimeout(deadline);controller.abort();if(currentSpeech===job)currentSpeech=null;voiceEvent(who,started?"end":"prepare-end",{result});resolve(result)}
 voiceEvent(who,"prepare");setKokoroStatus("Preparando voz Kokoro…");
 (async()=>{try{
 const m=await getKokoro();if(done)return;
 // Keep shared preparation alive beyond a single turn. Native bundled clips still play first.
 if(!nativeVoice&&document.getElementById("case-dialogue-input")&&m.preload){
  await m.preload();
  if(done)return;
 }
 const pref=preference(who);const selected=kokoroChoices(who).some(x=>x.voiceURI===pref)?pref:undefined;
 await m.play(text,who,{selected,signal:controller.signal,onProgress:phase=>{if(!done)setKokoroStatus(phase==="preparing"?"Preparando modelo Kokoro…":"Generando audio en tu dispositivo…")},onStart:duration=>{if(done)return;started=true;clearTimeout(deadline);setKokoroStatus("Kokoro · voz institucional");voiceEvent(who,"start",{text,provider:"kokoro",rate:1,duration})},onTime:(position,duration)=>{if(!done)voiceEvent(who,"progress",{position,duration})}});
 finish("spoken");
 }catch{if(!done){setKokoroStatus("Kokoro no disponible · voz local de respaldo.");if(started)window.dispatchEvent(new CustomEvent("acsa:voice-output-error",{detail:{result:"interrupted"}}));finish(started?"error":"fallback")}}})();
})}
async function speakMentor(message,who="apollo"){
 const text=String(message||"");cancelSpeech();const token=speechEpoch;if(!text.trim())return "unavailable";
 if(kokoroSupported){const result=await speakKokoro(text,who);if(result!=="fallback"||token!==speechEpoch)return result==="fallback"?"cancelled":result}
 if(token!==speechEpoch)return "cancelled";
 const result=await speakLocal(text,who);
 if(!nativeVoice&&!["spoken","cancelled"].includes(result))window.dispatchEvent(new CustomEvent("acsa:voice-output-error",{detail:{result}}));
 return result;
}

async function warmVoices(){
 if(!kokoroSupported)return false;
 try{const m=await getKokoro();await m.preload?.();return true}catch{return false}
}
// Single utterance, isolated from the case, commands and history.
function testMicrophone({signal,local=false,update=()=>{}}={}){
 return new Promise(resolve=>{
  if(!Recognition){resolve({error:"service-unavailable"});return}
  if(signal?.aborted||document.hidden){resolve({error:"aborted"});return}
  let r,closed=false,timer,final="",interim="";
  const cancel=()=>finish({error:"aborted"});
  const finish=value=>{
   if(closed)return;closed=true;clearTimeout(timer);
   document.removeEventListener?.("visibilitychange",hidden);
   signal?.removeEventListener("abort",cancel);
   try{r?.abort()}catch{}
   resolve(value);
  };
  const hidden=()=>{if(document.hidden)cancel()};
  const expire=()=>finish({error:"no-speech"});
  try{
   r=new Recognition();r.lang="es-AR";r.interimResults=true;r.maxAlternatives=1;r.continuous=false;
   if(local){if(!("processLocally"in r)){finish({error:"language-not-supported"});return}r.processLocally=true}
   r.onlevel=level=>{if(!closed)update({level})};
   r.onstart=()=>{if(!closed){clearTimeout(timer);timer=setTimeout(expire,12000);update({ready:true})}};
   r.onresult=e=>{
    if(closed)return;
    interim="";
    for(let i=e.resultIndex;i<e.results.length;i++){
     const result=e.results[i],part=String(result?.[0]?.transcript||"").trim();
     if(result.isFinal)final+=(final?" ":"")+part;else interim+=part
    }
    if(final)finish({text:final.slice(0,160)});
    else update({partial:interim.slice(0,160)})
   };
   r.onend=()=>finish(final?{text:final.slice(0,160)}:{error:"no-speech"});
   r.onerror=e=>finish({error:e.error||"service-unavailable"});
   signal?.addEventListener("abort",cancel,{once:true});
   document.addEventListener("visibilitychange",hidden);
   timer=setTimeout(()=>finish({error:"startup-timeout"}),20000);
   r.start();
  }catch{finish({error:"service-unavailable"})}
 })
}
function create({mode,crew,dispatch,dictate,converse,onIncomplete=()=>{},propose=async()=>null,getContextKey=()=>"",confirmIds=[],onStop,isImmersive=()=>false,onStatus=()=>{},onState=()=>{}}){
 const root=document.querySelector("[data-voice-panel]");if(!root)return null;
 const controls=new Map(["consent","status","spoken","listen","stop","auto","local","typed","submit"].map(id=>[id,root.querySelector('[data-v="'+id+'"]')]));const $=id=>controls.get(id)||root.querySelector('[data-v="'+id+'"]'),status=t=>{$("status").textContent=t;onStatus(t)};const visible=()=>!document.hidden||isImmersive();
 let rec=null,active=false,ready=false,auto=false,busy=false,pending=null,epoch=0,rearm=0,timeout=0,localMode=false,retries=0,speaker=null,heard="",preparing=false,provider="",lastError="",finishing=false,announcement=null,announcing=false;
 const speakBox=$("spoken"),button=$("listen"),stopButton=$("stop"),consent=$("consent");
 const state=()=>({supported:!!Recognition,preparing,provider,lastError,finishing,consent:consent.checked,active,ready:active&&ready,busy,auto,speaker,heard,pending:pending?{id:pending.id,label:pending.label||pending.id,expires:pending.expires}:null,phase:speaker?"speaking":busy?"thinking":active?(ready?"listening":"connecting"):auto?"waiting":"idle"});
 function paint(){button.disabled=!Recognition||!consent.checked||active||busy||!!speaker||!!currentSpeech;button.textContent=active?(ready?"Escuchando…":"Conectando…"):"🎙 Hablar";stopButton.disabled=!active&&!busy&&!auto&&!pending&&!speaker&&!currentSpeech;root.dataset.listening=String(active);onState(state())}
 function invalidate(keepAuto=false){epoch++;announcement=null;announcing=false;preparing=false;finishing=false;lastError="";auto=keepAuto&&auto&&consent.checked;retries=0;pending=null;heard="";speaker=null;clearTimeout(rearm);clearTimeout(timeout);$("auto").checked=auto;const r=rec;rec=null;active=false;busy=false;try{r?.abort()}catch{}cancelSpeech();onStop?.();paint()}
 function stop(){invalidate(false);status("Voz detenida.")}
 function finishTurn(){
  if(!rec||!active||finishing)return;
  const r=rec;finishing=true;clearTimeout(timeout);paint();
  try{r.stop()}catch{r.onerror?.({error:"no-speech"})}
  if(rec===r)timeout=setTimeout(()=>{if(rec===r)r.onerror?.({error:"no-speech"})},3000);
 }
 function interrupt(){if(!busy&&!speaker&&!currentSpeech)return false;const resume=auto;invalidate(true);status("Respuesta interrumpida. Tu turno.");if(resume)listen();return true}
 function submitText(raw){const value=String(raw||"").trim();if(!value)return Promise.resolve();if(busy||speaker||currentSpeech)invalidate(true);else if(active){const r=rec;rec=null;active=false;clearTimeout(timeout);clearTimeout(rearm);try{r?.abort()}catch{}paint()}return process(value,"text")}
 function drainAnnouncement(token){
  if(!announcement||announcing||active||busy||speaker||currentSpeech||pending||token!==epoch||!visible())return false;
  const job=announcement;announcement=null;if(!job.valid())return false;
  announcing=true;clearTimeout(rearm);
  Promise.resolve(say(job.message,job.who)).then(result=>{
   if(result==="cancelled"||!job.next||token!==epoch||!visible()||!job.valid()||currentSpeech||busy||active||pending)return;
   return say(job.next.message,job.next.who);
  }).catch(()=>{}).finally(()=>{if(token!==epoch)return;announcing=false;schedule(token)});
  return true;
 }
 function announce(message,who,valid=()=>true,next=null){announcement={message,who,valid,next};drainAnnouncement(epoch)}
 function schedule(token){if(token!==epoch||announcing)return;if(drainAnnouncement(token))return;if(auto&&visible()&&consent.checked&&!speaker){clearTimeout(rearm);rearm=setTimeout(()=>{if(token===epoch)listen()},350)}}
 async function process(raw,source="text"){if(busy||active||speaker)return;const value=String(raw).trim().slice(0,1000);if(!value)return;const token=epoch,key=getContextKey();busy=true;finishing=false;lastError="";heard=value;speakBox.textContent=value;paint();
 try{const p=parseVoice(value,mode);let result;const context={source,isCurrent:()=>token===epoch};
 if(!pending&&crew&&await crew.handle(value,context))return;
 if(token!==epoch)return;
 if(p.kind==="cancel"){if(pending&&!/detener voz/i.test(value)){pending=null;status("Solicitud cancelada. No se modificó el caso.");return}stop();return}
 if(p.kind==="confirm"){const job=pending;pending=null;if(!job){status("No hay una orden pendiente.");return}if(Date.now()>job.expires||job.key!==getContextKey()){status("La confirmación venció o cambió el caso. Repetí la solicitud.");return}result=await dispatch(job.id,context)}
 else if(pending){pending=null;status("Orden anterior cancelada; no se ejecutó. Repetí la nueva solicitud.");return}
 else if(p.kind==="command"){if(confirmIds.includes(p.id)){pending={id:p.id,label:({control:"Registrar control simulado del sangrado",finish:"Finalizar el caso",reset:"Reiniciar el caso"}[p.id]||p.id),key,expires:Date.now()+30000};paint();status("¿Confirmás: "+pending.label+"?");if(source==="voice")await say("¿Confirmás: "+pending.label+"?");return}result=await dispatch(p.id,context)}
 else if(p.kind==="dictate"){result=await dictate(p.text,context)}
 else if(p.kind==="conversation"&&converse){const suggestion=mode==="sim"&&!p.target?await propose(p.text):null;if(token!==epoch||key!==getContextKey())return;if(suggestion?.id){pending={id:suggestion.id,label:suggestion.label,key,expires:Date.now()+30000};paint();const msg="Entendí: "+suggestion.label+". ¿Confirmás o cancelás?";status(msg);if(source==="voice")await say(msg);return}result=await converse(p.text,p.target,context)}
 else{status("Orden no reconocida. No se modificó el caso. Consultá la lista de comandos.");return}
 if(token===epoch&&result)status(result);
 }catch{if(token===epoch)status("No se pudo ejecutar la orden. Usá los controles manuales.")}finally{if(token===epoch){busy=false;paint();schedule(token)}}
 }
 function listen(){if(drainAnnouncement(epoch)||announcing)return;if(!Recognition||!consent.checked||active||busy||speaker||currentSpeech||!visible())return;clearTimeout(rearm);const token=epoch;let final="",failed=false;let r;
 const recoverPartial=()=>{
  if(mode!=="sim"||!heard.trim()||final.trim()||pending)return false;
  auto=false;$("auto").checked=false;
  const draft=heard.trim().slice(0,1000);heard="";
  paint();onIncomplete(draft);status("No se recibió la frase completa. Revisá el texto antes de enviarlo.");
  return true
 };
 try{r=new Recognition();r.lang="es-AR";r.continuous=false;r.interimResults=true;r.maxAlternatives=1;if("processLocally"in r&&$("local").checked){r.processLocally=true;localMode=true}else localMode=false;rec=r;active=true;ready=false;heard="";lastError="";finishing=false;paint();status("Conectando micrófono…");
 r.onstart=()=>{if(token!==epoch||rec!==r)return;ready=true;paint();status("Tu turno · escuchando.")};
 r.onresult=e=>{if(token!==epoch||rec!==r)return;let partial="";for(let i=e.resultIndex;i<e.results.length;i++){const v=e.results[i][0].transcript;if(e.results[i].isFinal)final+=v+" ";else partial+=v} heard=(final+partial).trim();speakBox.textContent=heard;paint()};
 r.onerror=e=>{if(token!==epoch||rec!==r)return;failed=true;clearTimeout(timeout);rec=null;active=false;ready=false;finishing=false;lastError=e.error;
 if(["no-speech","network"].includes(e.error)&&recoverPartial()){try{r.abort()}catch{}return}
 const transient=["no-speech","busy"].includes(e.error);if(!transient||!auto||++retries>(crew&&e.error==="no-speech"?10:2)){auto=false;$("auto").checked=false}paint();status("Micrófono: "+({"not-allowed":"habilitá el permiso en Ajustes de la app","busy":"el servicio está ocupado. Volvé a intentar","audio-capture":"no disponible","network":"sin conexión con el servicio de voz","no-speech":"no se detectó voz","language-not-supported":"idioma local no disponible","service-unavailable":"servicio de reconocimiento no disponible"}[e.error]||"reconocimiento interrumpido")+". Podés escribir.");try{r.abort()}catch{}schedule(token)};

 r.onend=()=>{if(token!==epoch||rec!==r)return;clearTimeout(timeout);rec=null;active=false;finishing=false;paint();if(!failed&&final.trim()){retries=0;process(final,"voice")}else{if(!failed&&recoverPartial())return;if(!failed&&++retries>(crew?10:3)){auto=false;$("auto").checked=false}paint();if(auto)status("Volviendo a escuchar…");else if(!failed)status("No se recibió una frase completa.");schedule(token)}};
 r.start();timeout=setTimeout(()=>{if(rec===r){try{r.stop()}catch{}setTimeout(()=>{if(rec===r)r.onerror?.({error:"no-speech"})},4000)}},25000);
 }catch{rec=null;active=false;auto=false;$("auto").checked=false;paint();status("No se pudo iniciar el reconocimiento. Usá texto o controles manuales.")}
 }
 function say(message,who="system"){return speakMentor(message,who)}
 window.addEventListener("acsa:mentor-voice",e=>{const d=e.detail||{};if(d.phase==="prepare"){preparing=true;provider="";if(active){const r=rec;rec=null;active=false;clearTimeout(timeout);try{r?.abort()}catch{}}clearTimeout(rearm);paint()}else if(d.phase==="prepare-end"){preparing=false;paint();if(!busy)schedule(epoch)}else if(d.phase==="start"){preparing=false;provider=d.provider||"";speaker=d.who||"apollo";if(active){const r=rec;rec=null;active=false;clearTimeout(timeout);try{r?.abort()}catch{}}clearTimeout(rearm);paint()}else if(d.phase==="end"){preparing=false;speaker=null;paint();if(!busy)schedule(epoch)}});
 consent.onchange=()=>{if(!consent.checked)stop();paint()};$("auto").onchange=()=>{auto=$("auto").checked&&consent.checked;if(!auto)$("auto").checked=false;paint()};button.onclick=()=>{auto=$("auto").checked;listen()};stopButton.onclick=stop;
 $("submit").onclick=()=>{const v=$("typed").value.trim();if(v){$("typed").value="";submitText(v)}};
 $("typed").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("submit").click()}});
 if(!Recognition){status("Reconocimiento no disponible en este navegador. Probá por texto.");$("auto").disabled=true}
 let supportsLocal=false;try{supportsLocal=!!nativeVoice||!!Recognition&&"processLocally"in Recognition.prototype}catch{}$("local").disabled=!supportsLocal;
 document.addEventListener("visibilitychange",()=>{if(!visible())stop()});window.addEventListener("pagehide",stop);paint();return {stop,interrupt,finishTurn,submitText,say,announce,process,confirm(yes){if(!pending)return;if(active){const r=rec;rec=null;active=false;clearTimeout(timeout);try{r?.abort()}catch{}}if(busy)return;return process(yes?"confirmar":"cancelar")},get state(){return state()},prepareImmersive(){if(!Recognition||!consent.checked){status("Permití el micrófono para hablar.");return false}auto=true;retries=0;$("auto").checked=true;if(!active&&!busy&&!speaker)listen();return true},get busy(){return busy||active||!!speaker||!!currentSpeech},get listening(){return active}};
}
window.ACSAVoice=Object.freeze({create,testMicrophone,warmVoices,parseVoice,localVoices,chooseVoice,setPreference,preference,speakMentor,cancelSpeech,configureCloud,kokoroChoices,kokoroSupported});
})();
