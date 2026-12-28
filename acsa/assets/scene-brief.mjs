import {arrival} from "./crew-turn.mjs";
export function dispatchFor(scenario){
 return {custom:Boolean(scenario),title:"Despacho de central",brief:arrival(scenario),
 objective:"Explorá el entorno. Tocá Hablar una vez para dar órdenes o usá los controles. Para registrar un hallazgo, decí «En la escena observo…»."};
}
export function newScene(scenario){
 const info=dispatchFor(scenario);
 return {info,result:{title:info.title,risk:"Sin observación registrada",attempts:0,confirmation:"Despacho recibido. Acceso sin verificar",source:"central"}};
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
  const {info}=flow;
  d.querySelector("h2").textContent=info.title;
  el("copy").textContent=info.brief;
  el("actions").replaceChildren();
  el("options").textContent=info.objective;
  action("Explorar la escena",async()=>{
    if(busy)return;
    busy=true;stop();d.close();
    try{await begin(flow.result);refresh()}finally{busy=false}
  },true);
  d.scrollTop=0;read();
 }
 return {open(){if(busy||d.open)return;flow=newScene(scenario);d.showModal();stage()}};
}
