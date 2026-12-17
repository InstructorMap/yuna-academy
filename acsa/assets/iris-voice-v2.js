/* ASARI ARM — Iris voice, Kokoro local with device fallback. No paid voice API. */
(function(root){
"use strict";
const voiceModuleUrl=root.document?.currentScript?.src?new URL("./kokoro-client.mjs?v=1",root.document.currentScript.src).href:null;
function selectVoice(voices){
 const list=(voices||[]).filter(v=>/^es(?:[-_]|$)/i.test(v.lang||""));
 const score=v=>{const n=String(v.name||"");let s=0;
 if(/natural|neural|premium|enhanced|mejorada|alta calidad|wavenet/i.test(n))s+=100;
 if(/compact|basic|espeak|robot|standard/i.test(n))s-=25;
 if(/female|mujer|femenin|paulina|m[oó]nica|luciana|helena|laura|sabina|elvira|sof[ií]a|valentina|daniela|camila|paloma/i.test(n))s+=25;
 if(/^es[-_]AR$/i.test(v.lang))s+=20;else if(/^es[-_](419|MX|UY|CL|CO|PE|US)$/i.test(v.lang))s+=12;
 if(v.localService)s+=8;if(v.default)s++;return s;};
 return list.sort((a,b)=>score(b)-score(a))[0]||null;
}
function spokenText(text){return String(text||"").replace(/\bRENMCYCF\b/gi,"Registro Nacional de Criminalística y Ciencias Forenses").replace(/\bREMAEP\b/gi,"Remaep").replace(/\bRELAM\b/gi,"Relam").replace(/\bA([1-4])\b/g,"A $1").replace(/\bDNI\b/g,"de ene i").replace(/\bQR\b/g,"cu erre").replace(/\$\s*([\d.,]+)\s*ARS\b/gi,"$1 pesos argentinos").replace(/\bARS\b/g,"pesos argentinos").replace(/\$\s*([\d.,]+)/g,"$1 pesos").replace(/^[ \t]*[•*–-][ \t]*/gm,"").replace(/\n+/g,". ").replace(/\.\s*\.+/g,".").replace(/\s+/g," ").trim().slice(0,2400);}
function create(options,env=root){
 const Recognition=env.SpeechRecognition||env.webkitSpeechRecognition,synth=env.speechSynthesis,Utterance=env.SpeechSynthesisUtterance;
 const canKokoro=typeof env.Worker==="function"&&typeof env.WebAssembly==="object";
 const available=options.enabled!==false&&!!Recognition&&(canKokoro||!!synth&&typeof Utterance==="function")&&env.isSecureContext===true;
 let active=false,rec=null,utterance=null,kokoroAbort=null,timer=0,watchdog=0,generation=0;
 const clear=()=>{env.clearTimeout(timer);env.clearTimeout(watchdog);timer=watchdog=0;};
 const emit=(state,message)=>options.onState?.({active,state,message});
 const alive=()=>active&&options.isActive()&&!env.document?.hidden;
 function pause(){generation++;kokoroAbort?.abort();kokoroAbort=null;clear();const old=rec;rec=null;if(old)try{old.abort();}catch{}if(utterance){utterance=null;try{synth.cancel();}catch{}}}
 function stop(message="Modo escrito. Podés consultar por texto."){active=false;pause();emit("idle",message);}
 function listen(){
  if(!alive()){stop();return;}pause();const token=generation;let instance;
  try{instance=new Recognition();}catch{stop("No se pudo abrir el micrófono. Continuá por escrito.");return;}
  rec=instance;instance.lang="es-AR";instance.continuous=false;instance.interimResults=false;instance.maxAlternatives=1;
  emit("listening","Te escucho…");
  instance.onresult=e=>{if(token!==generation||rec!==instance||!alive())return;const raw=e.results?.[e.resultIndex||0]?.[0]?.transcript;const text=typeof raw==="string"?raw.trim().slice(0,160):"";if(!text){stop("No se reconoció una consulta. Podés volver a hablar.");return;}pause();emit("thinking","Estoy preparando la respuesta…");try{options.onTranscript(text);}catch{stop("No pude procesar la consulta. Continuá por escrito.");}};
  instance.onerror=e=>{if(token!==generation||rec!==instance)return;stop(e.error==="not-allowed"||e.error==="service-not-allowed"?"El micrófono no está autorizado. Podés seguir por escrito.":"No pude escucharte. Tocá Hablar para intentarlo de nuevo.");};
  instance.onend=()=>{if(token===generation&&rec===instance)stop("No escuché una consulta. Tocá Hablar para retomar.");};
  watchdog=env.setTimeout(()=>{if(token===generation&&rec===instance)stop("Conversación pausada por inactividad. Tocá Hablar para retomar.");},18000);
  try{instance.start();}catch{stop("El navegador no permite iniciar la escucha. Continuá por escrito.");}
 }
 function start(){if(!available||!options.isActive()||env.document?.hidden)return false;active=true;listen();return active;}
 function speak(text){
  if(!alive())return false;pause();const token=generation;const words=spokenText(text);if(!words){stop();return false;}
  if(canKokoro){
   const controller=new AbortController();kokoroAbort=controller;emit("speaking","Preparando la voz Kokoro de Iris…");
   (async()=>{try{const src=voiceModuleUrl||"./assets/kokoro-client.mjs?v=1",mod=await import(src);if(token!==generation||!alive())return;await mod.play(words,"iris",{signal:controller.signal,onStart:()=>{if(token===generation)emit("speaking","IRIS está respondiendo…")}});if(token!==generation||!alive())return;kokoroAbort=null;emit("waiting","Tu turno…");timer=env.setTimeout(()=>{if(token===generation&&alive())listen();},450)}
   catch{if(token===generation&&alive()){kokoroAbort=null;emit("speaking","Kokoro no disponible. Voz del dispositivo de respaldo.");speakDevice(words,token)}}})();return true;
  }
  return speakDevice(words,token);
 }
 function speakDevice(words,token){
  if(!synth||typeof Utterance!=="function"){stop("La voz no está disponible. La respuesta está escrita.");return false;}
  const u=new Utterance(words);utterance=u;const selected=selectVoice(synth.getVoices());if(selected)u.voice=selected;u.lang=selected?.lang||"es-AR";u.rate=.92;u.pitch=1.0;u.volume=1;
  emit("speaking","IRIS está respondiendo…");
  u.onend=()=>{if(token!==generation||utterance!==u)return;utterance=null;clear();if(!alive()){stop();return;}emit("waiting","Tu turno…");timer=env.setTimeout(()=>{if(token===generation&&alive())listen();},450);};
  u.onerror=()=>{if(token!==generation||utterance!==u)return;stop("No pude reproducir la voz. La respuesta está escrita.");};
  watchdog=env.setTimeout(()=>{if(token===generation&&utterance===u)stop("La reproducción se interrumpió. Continuá por escrito.");},Math.min(150000,Math.max(20000,words.length*145)));
  try{synth.speak(u);}catch{stop("La voz no está disponible. Continuá por escrito.");return false;}return true;
 }
 return Object.freeze({available,start,stop,pause,speak,isActive:()=>active});
}
root.IRISVoice=Object.freeze({version:"2.0.0",selectVoice,spokenText,create});
})(globalThis);
