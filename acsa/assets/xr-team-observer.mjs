import {db,verifiedUser} from "./student-client.mjs?v=1";
import {privateTarget} from "./private-navigation.mjs?v=8";
import {makeTeamClient,NOTICE} from "./xr-team.mjs?v=1";
import {getPracticeCase} from "./clinical-cases.mjs?v=1";
import {PRIMARY,PATHWAY_ACTIONS} from "./clinical-pathway.mjs?v=1";
const $=id=>document.getElementById(id),show=(id,value)=>{$(id).hidden=!value},say=(id,text)=>{$(id).textContent=text},e=(tag,text)=>{const x=document.createElement(tag);x.textContent=text;return x};
const room=new URLSearchParams(location.search).get("room"),uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,api=makeTeamClient(db);
let joined=false,busy=false,timer,epoch=0,teacher=false,fresh=false;
const labels={evaluar:"Exploración",cabeza:"Cabeza",torax:"Tórax",extremidad:"Extremidad",monitor:"Lectura del monitor",equipo:"Equipo",recursos:"Solicitud de recursos",control:"Control simulado",reevaluar:"Reevaluación",monitor_on:"Conexión de monitor",monitor_off:"Desconexión de monitor",oxygen_on:"Oxígeno virtual",oxygen_off:"Retiro de oxígeno",defib_on:"Autocomprobación del DEA",defib_off:"DEA en reposo",bag_open:"Bolso abierto",bag_close:"Bolso cerrado",...PATHWAY_ACTIONS};
function updateButtons(){for(const b of $("notices").children)b.disabled=!joined||!teacher||!fresh||busy}
function render(r){
 const f=r.frame;teacher=r.teacher===true;show("teacher",teacher);show("invitation",false);show("live",true);
 say("status","Sala privada · "+r.observers+" observador(es)");
 say("title",getPracticeCase(f.case)?.title||(f.case==="docente"?"Escenario docente":"Daniel · Trauma original"));
 say("phase",({ready:"Preparado",running:"En curso",paused:"En pausa",finished:"Finalizado"}[f.phase]||"Sin estado")+" · "+f.second+" s");
 fresh=Date.now()-Date.parse(r.updated_at)<12000;say("stale",fresh?"Actualización recibida":"Sin actualización reciente. No interpretes estos valores como actuales.");
 $("vitals").replaceChildren();if(!f.aed){for(const [label,value] of [["FC",f.vitals.hr],["PA",f.vitals.sbp+"/"+f.vitals.dbp],["SpO₂",f.vitals.spo2+"%"],["FR",f.vitals.rr],["EtCO₂",f.vitals.etco2],["Temp.",f.vitals.temp+" °C"]]){const box=e("div","");box.append(e("small",label),e("strong",String(value)));$("vitals").append(box)}}else $("vitals").append(e("p","Caso de reconocimiento del equipo · telemetría clínica no disponible."));
 say("observations",(f.scene?"Escena confirmada":"Escena sin confirmar")+" · "+(f.bleeding?"Sangrado ficticio activo":"Sin sangrado externo activo"));
 $("primary").replaceChildren(...PRIMARY.map(([id,label])=>e("li",label+" · "+(f.primary.includes(id)?"registrada":"sin registro"))));say("last","Última acción: "+(labels[f.last]||"sin registro"));updateButtons();
}
async function refresh(){if(!joined||busy)return;busy=true;const ticket=epoch;try{const r=await api("read",room);if(ticket===epoch&&joined)render(r)}catch{if(ticket===epoch&&joined){fresh=false;say("stale","No se pudo actualizar. La sala pudo vencer, cerrarse o perder conexión.");say("status","Sin conexión confirmada");updateButtons()}}finally{busy=false;updateButtons()}}
$("join").onclick=async()=>{if(busy||!uuid.test(room||""))return;busy=true;$("join").disabled=true;const ticket=++epoch;try{const r=await api("join",room);if(ticket!==epoch)return;joined=true;render(r);timer=setInterval(refresh,2500)}catch{say("status","No se pudo ingresar. Verificá la inscripción, el enlace y que la sala siga abierta.")}finally{busy=false;$("join").disabled=false;updateButtons()}};
async function leave(){const active=joined;++epoch;joined=false;fresh=false;clearInterval(timer);show("live",false);if(active)try{await api("leave",room)}catch{}show("invitation",true);say("status","Saliste de la observación.")}
$("leave").onclick=leave;
for(const [id,label] of Object.entries({justify:"Pedir fundamento",compare:"Pedir comparación",pause:"Sugerir pausa",handover:"Revisar transferencia"})){const b=e("button",label);b.type="button";b.disabled=true;b.onclick=async()=>{if(!joined||!teacher||!fresh||busy)return;busy=true;updateButtons();const ticket=epoch;try{const r=await api("notice",room,null,id);if(ticket===epoch){render(r);say("notice-status",NOTICE[id]+" · Enviada a la sala.")}}catch{if(ticket===epoch)say("notice-status","No se confirmó el envío. Esperá unos segundos y reintentá.")}finally{busy=false;updateButtons()}};$("notices").append(b)}
db.auth.onAuthStateChange(event=>{if(event==="SIGNED_OUT"){++epoch;joined=false;clearInterval(timer);show("invitation",false);show("live",false);say("status","Sesión cerrada.");show("login",true)}});
$("login").href="./alumno.html?return="+encodeURIComponent(privateTarget("xr-team.html",location.search)||"./xr-team.html");
try{if(!uuid.test(room||""))say("status","Necesitás un enlace válido de una sala.");else if(!await verifiedUser()){say("status","Ingresá a Mi campus con tu cuenta.");show("login",true)}else{show("invitation",true);say("status","Invitación privada · la autorización se verificará al entrar.")}}catch{say("status","No se pudo verificar tu sesión.");show("login",true)}
