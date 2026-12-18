import {phrase} from "./case-lines.mjs";
export function dispatchFor(scenario){
 const custom=Boolean(scenario);
 return {
  custom,title:custom?scenario.title:"Caída de un ciclista",
  brief:custom?String(scenario.brief||"Revisá la escena asignada por el docente."):phrase("dispatch"),
  objective:custom?String(scenario.objective||""):"Observá el entorno, conversá con Daniel y fundamentá tus decisiones.",
  update:custom?"Revisá los riesgos y las condiciones de acceso que describe la consigna. Si falta información, dejá asentado qué necesitarías confirmar con tu docente.":phrase("cleared")
 };
}
export function newScene(scenario){
 const info=dispatchFor(scenario);
 let stage="dispatch",risk="",attempts=0,decision=null;
 return {info,get stage(){return stage},get result(){return decision?{...decision}:null},
  decide(choice,observation){
   if(decision)return false;
   if(choice==="advance"&&stage==="dispatch"){attempts++;return false}
   if(choice==="request"&&stage==="dispatch"){
    risk=String(observation||"").trim().slice(0,220);
    if(!risk||(!info.custom&&risk!=="Tránsito junto al paciente")){attempts++;return false}
    stage="review";return true
   }
   if(choice==="wait"&&stage==="review"){attempts++;return false}
   if(choice!=="confirm"||stage!=="review")return false;
   decision={title:info.title,risk,attempts,confirmation:info.custom?"Revisión del alumno según consigna docente":"Desvío y delimitación confirmados por la central",source:info.custom?"docente":"central"};
   stage="complete";return true
  }
 };
}
export function mountBrief({scenario,begin,refresh}){
 const d=document.createElement("dialog");d.className="acsa-arrival";d.setAttribute("aria-labelledby","dispatch-title");
 d.innerHTML='<form><header><span>ACSA  /  Despacho simulado</span><button type="button" data-back>Volver</button></header><h2 id="dispatch-title"></h2><p data-copy></p><button type="button" data-audio>Escuchar despacho</button><p data-output role="status"></p><div data-options></div><p role="alert" data-notice></p><div data-actions></div></form>';
 document.body.append(d);
 const el=name=>d.querySelector("[data-"+name+"]");
 let flow=null,busy=false,playing=false,epoch=0;
 function stop(){epoch++;if(playing)window.ACSAVoice?.cancelSpeech();playing=false;el("audio").textContent="Volver a escuchar"}
 async function read(){
  if(playing){stop();el("output").textContent="Narración detenida.";return}
  const turn=++epoch;playing=true;el("audio").textContent="Detener narración";el("output").textContent="Preparando voz de Sophia…";
  const result=await window.ACSAVoice?.speakMentor(el("copy").textContent,"sophia");
  if(turn!==epoch)return;
  playing=false;el("audio").textContent="Volver a escuchar";el("output").textContent=result==="spoken"?"":"Podés continuar leyendo el despacho.";
 }
 window.addEventListener("acsa:mentor-voice",({detail})=>{
  if(playing&&detail.phase==="start")el("output").textContent=detail.provider==="kokoro"?"Sophia · Voz ACSA":"Voz de respaldo del dispositivo";
 });
 el("audio").onclick=read;
 el("back").onclick=()=>d.close();
 d.addEventListener("close",stop);
 d.querySelector("form").onsubmit=e=>e.preventDefault();
 function action(label,fn,primary=false){
  const b=document.createElement("button");b.type="button";b.className=primary?"dispatch-primary":"";b.textContent=label;b.onclick=fn;el("actions").append(b);
 }
 function stage(){
  const {info}=flow,first=flow.stage==="dispatch";
  d.querySelector("h2").textContent=first?info.title:"Reevaluación de la escena";
  el("copy").textContent=first?info.brief:info.update;
  for(const name of ["options","notice","actions","output"])el(name).replaceChildren();
  if(first){
   const label=document.createElement("label");label.textContent=info.custom?"¿Qué riesgo o dato pendiente identificás?":"¿Qué condición sigue sin resolverse?";
   const input=document.createElement(info.custom?"input":"select");
   if(info.custom){input.maxLength=220;input.placeholder="Escribí tu observación"}else{
    for(const opt of ["","Falta de radio","Tránsito junto al paciente","Acceso ya delimitado"])input.add(new Option(opt||"Elegí una observación",opt));
   }
   label.append(input);el("options").append(label);
   action(info.custom?"Registrar y revisar el acceso":"Pedir apoyo y esperar confirmación",()=>{
    if(!flow.decide("request",input.value)){el("notice").textContent=info.custom?"Registrá una observación para seguir.":"Revisá el dato aportado por el testigo. El tiempo sigue detenido.";return}
    stop();stage()
   },true);
   action("Avanzar ahora",()=>{flow.decide("advance");el("notice").textContent="Todavía falta evaluar el acceso. Volvé a leer el despacho."});
  }else{
   const recap=document.createElement("p");recap.textContent="Tu observación · "+(flow.info.custom?"Registrada": "Tránsito junto al paciente");el("options").append(recap);
   action("Confirmo el acceso e inicio el caso",async()=>{
    if(busy||!flow.decide("confirm"))return;busy=true;stop();d.close();
    try{await begin(flow.result);refresh()}finally{busy=false}
   },true);
   action("Esperar y revisar",()=>{flow.decide("wait");el("notice").textContent="El reloj está detenido. Podés volver a escuchar el informe o regresar al inicio."});
  }
  d.scrollTop=0;read();
 }
 return {open(){if(busy||d.open)return;flow=newScene(scenario);d.showModal();stage()}};
}
