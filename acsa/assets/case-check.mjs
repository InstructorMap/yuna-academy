import {phrase} from "./case-lines.mjs?v=2";

const speakers={apollo:"Apollo",sophia:"Sophia",patient:"Daniel"};
const replies={apollo:"helloApollo",sophia:"helloSophia",patient:"helloPatient"};
export function micMessage(error){
 return ({
  "not-allowed":"El permiso de micrófono está desactivado. Habilitalo en los ajustes de la aplicación.",
  "service-not-allowed":"El servicio de dictado está desactivado en el equipo.",
  "language-not-supported":"El equipo no tiene disponible el reconocimiento local en español.",
  "no-speech":"No se recibió una frase completa. Volvé a intentarlo cuando aparezca «Escuchando».",
  "audio-capture":"No se pudo usar el micrófono. Cerrá otras aplicaciones que usen el audio.",
  "busy":"El servicio de dictado está ocupado. Esperá un momento y probá otra vez.",
  "startup-timeout":"El servicio tardó en iniciar. Revisá el permiso y volvé a probar.",
  network:"El servicio de dictado perdió la conexión. Podés seguir por escrito.",
  aborted:"Prueba detenida."
 })[error]||"Este equipo no tiene un servicio de dictado disponible. Podés escribir en el simulador."
}
export function mountCaseCheck({voiceControl,localOnly}){
 const d=document.createElement("dialog");
 d.className="acsa-arrival case-check";d.setAttribute("aria-labelledby","check-heading");
 d.innerHTML='<header><span>ACSA · Simulador</span><button type="button" data-close>Cerrar</button></header>'+
  '<h2 id="check-heading">Voces y micrófono</h2>'+
  '<p>Elegí a quién querés escuchar.</p><div class="check-actors"></div>'+
  '<p data-result role="status">Subí el volumen multimedia si hace falta.</p>'+
  '<h3>Probá una conversación</h3><p data-example></p>'+
  '<div class="check-test"><button class="dispatch-primary" type="button" data-mic>Activar micrófono</button>'+
  '<meter min="0" max="100" value="0" aria-label="Señal del micrófono" hidden></meter></div>'+
  '<p data-stt role="status"></p><p data-heard></p><small data-privacy></small>';
 document.body.append(d);
 const $=sel=>d.querySelector(sel),mic=$("[data-mic]"),meter=$("meter"),output=$("[data-result]"),stt=$("[data-stt]"),heard=$("[data-heard]");
 let current="patient",token=0,controller=null,playing=false,provider="";
 const actors={};
 function select(id){
  current=id;
  for(const [key,button] of Object.entries(actors))button.setAttribute("aria-pressed",String(key===id));
  $("[data-example]").textContent="Cuando aparezca «Escuchando», decí «"+speakers[id]+", ¿me escuchás?»";
 }
 function stop(){
  token++;controller?.abort();controller=null;
  if(playing)window.ACSAVoice?.cancelSpeech();
  playing=false;meter.hidden=true;meter.value=0;mic.textContent="Activar micrófono";
 }
 function clear(){stop();heard.textContent="";stt.textContent="";output.textContent="Elegí una voz para probar el sonido."}
 async function play(id,reply=false){
  stop();select(id);provider="";
  const turn=token;playing=true;output.textContent="Preparando la voz de "+speakers[id]+"…";
  try{
   const result=await window.ACSAVoice?.speakMentor(phrase(reply?replies[id]:id),id);
   if(turn!==token)return;
   output.textContent=result==="spoken"?speakers[id]+" · "+(provider==="kokoro"?"Voz ACSA":"Voz de respaldo")+" reproducida.":result==="cancelled"?"Audio interrumpido.":"No se pudo reproducir la voz. Revisá el volumen y la salida de audio."
  }catch{if(turn===token)output.textContent="No se pudo reproducir la voz. Probá otra vez."}
  finally{if(turn===token)playing=false}
 }
 window.addEventListener("acsa:mentor-voice",({detail})=>{
  if(!d.open||!playing||detail.who!==current||detail.phase!=="start")return;
  provider=detail.provider;output.textContent="Hablando · "+speakers[current]+" · "+(provider==="kokoro"?"ACSA":"Respaldo");
 });
 for(const [id,label] of Object.entries(speakers)){
  const btn=document.createElement("button");btn.type="button";btn.textContent=label;
  btn.dataset.preview=id;actors[id]=btn;btn.onclick=()=>{clear();play(id)};$(".check-actors").append(btn)
 }
 mic.onclick=async()=>{
  if(controller){stop();stt.textContent="Prueba detenida.";return}
  stop();const turn=token;controller=new AbortController();
  output.textContent="";heard.textContent="";stt.textContent="Conectando el micrófono…";mic.textContent="Detener prueba";
  const result=await window.ACSAVoice?.testMicrophone({signal:controller.signal,local:localOnly(),update:value=>{
   if(turn!==token)return;
   if(value.ready)stt.textContent="Escuchando…";
   if(Number.isFinite(value.level)){meter.hidden=false;meter.value=value.level}
   if(value.partial)heard.textContent=value.partial
  }});
  if(turn!==token||!d.open)return;
  controller=null;meter.hidden=true;mic.textContent="Volver a probar";
  if(!result?.text){stt.textContent=micMessage(result?.error);heard.textContent="";return}
  heard.textContent="Se reconoció «"+result.text+"».";
  const p=window.ACSAVoice.parseVoice(result.text,"sim");
  if(p.kind!=="conversation"){
   stt.textContent="El micrófono funciona. En la prueba no se ejecutan órdenes.";return
  }
  const id=Object.hasOwn(speakers,p.target)?p.target:current;
  stt.textContent="Frase recibida. Responde "+speakers[id]+".";await play(id,true)
 };
 $("[data-close]").onclick=()=>{clear();d.close()};
 d.addEventListener("close",clear);
 document.addEventListener("visibilitychange",()=>{if(document.hidden&&d.open)clear()});
 return ()=>{if(d.open)return;voiceControl()?.stop();clear();select("patient");
  $("[data-privacy]").textContent=(localOnly()?"Está activado el dictado local.":"El servicio de voz del equipo puede procesar tu audio en línea.")+" Usá una frase ficticia. Esta prueba no se guarda en la bitácora.";
  d.showModal()
 }
}
