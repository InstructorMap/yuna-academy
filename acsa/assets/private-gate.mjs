import {privateTarget,gateMessage} from "./private-navigation.mjs?v=8";
const p=new URLSearchParams(location.search),page=location.pathname.split("/").pop();
function script(src){return new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s)})}
const gate=document.getElementById("private-gate"),status=document.getElementById("private-gate-status");const target=privateTarget(page,location.search),login=gate.querySelector('a[href="./alumno.html"]');if(login&&target)login.href="./alumno.html?return="+encodeURIComponent(target);const retry=document.createElement("button");retry.type="button";retry.textContent="Reintentar";retry.hidden=true;retry.onclick=()=>location.reload();gate.append(retry);let stage="access";
function fail(t){retry.hidden=false;document.getElementById("private-gate-status").textContent=t;document.getElementById("private-gate").hidden=false;document.body.classList.remove("acsa-authorized")}
try{const {db,access,bundle}=await import("./private-client.mjs?v=19");const a=await access();if(page==="avatar-3d.html"&&!a.admin&&!a.director){fail("El laboratorio de modelos 3D está reservado a administración y dirección académica.");throw Error("role")}let course=p.get("course")||(p.get("track")==="roe"?"roe":"paramedico");if(["simulador.html","centro-simulacion.html","avatar-3d.html"].includes(page))course="paramedico";stage="membership";if(!a.courses.some(x=>x.id===course))throw Error("membership");stage="bundle";status.textContent="Acceso autorizado. Cargando material privado…";const b=await bundle(course);stage="runtime";document.body.classList.add("acsa-authorized");document.getElementById("private-gate").hidden=true;
if(page==="mentores.html"){window.ACSAStudyData={modules:course==="paramedico"?b.study:[],dispatch:course==="roe"?b.study:[]};window.ACSATutorData={programs:[b.tutor],resources:b.resources.filter(r=>r.hosting==="local").map(r=>({...r,url:"./campus.html?asset="+r.id+"&course="+course}))};for(const src of ["xr-core.js?v=2","voice.js?v=25","mentor-face.js?v=3","tutor-engine.js?v=1","tutor-context.js?v=18","mentores.js?v=15"]){await script("./assets/"+src);if(src.startsWith("voice.js"))window.ACSAVoice?.configureCloud?.(db,course)}const {mountKnowledge}=await import("./knowledge.mjs?v=18");mountKnowledge(document.getElementById("mentor-knowledge"))}
else if(page==="centro-simulacion.html"){window.ACSASimCenter={cases:b.simulation,dispatch:[],rhythms:b.rhythms};await script("./assets/sim-center-engine.js?v=1");await script("./assets/sim-center.js?v=18")}
else if(page==="simulador.html"){const id=p.get("scenario"),practice=p.get("practice");if(practice){stage="scenario";if(id)throw Error("scenario");const {getPracticeCase}=await import("./clinical-cases.mjs?v=1");const chosen=getPracticeCase(practice);if(!chosen)throw Error("scenario");window.ACSAXRScenario=chosen;stage="runtime"}else if(id){stage="scenario";if(!/^[0-9a-f-]{36}$/i.test(id))throw Error("scenario");const r=await db.from("acsa_xr_scenarios").select("*").eq("id",id).eq("status","published").single();if(r.error||!r.data)throw Error("scenario");window.ACSAXRScenario=r.data;stage="runtime"}else{const {PRACTICE_CASES}=await import("./clinical-cases.mjs?v=1");const {drawCase}=await import("./crew-turn.mjs");const picked=drawCase(PRACTICE_CASES);window.ACSAXRScenario=PRACTICE_CASES.find(c=>c.id===picked)}await script("./assets/voice.js?v=28");window.ACSAVoice?.configureCloud?.(db,course);await script("./assets/mentor-face.js?v=3");const {makeMetrics,panel}=await import("./xr-metrics.mjs?v=1").catch(()=>({makeMetrics:()=>()=>{},panel:()=>{}}));
const report=makeMetrics(db);
window.addEventListener("acsa:voice-output-error",()=>report("voice"));
window.addEventListener("error",()=>report("runtime"));
window.addEventListener("unhandledrejection",()=>report("runtime"));
try{
 const ui=await import("./sim-ui.mjs?v=79");
 ui.attachDiagnostics(report);
 const root=document.querySelector(".ux-brief-copy");
 if(root){report("interface",performance.now());if(a.admin)panel(db,root)}
 else report("runtime")
}catch(e){report("runtime");throw e}}
else if(page==="avatar-3d.html")await import("./avatar-lab.mjs?v=2");
else if(page==="knowledge.html"){const {mountKnowledge}=await import("./knowledge.mjs?v=18");mountKnowledge(document.getElementById("mentor-knowledge"))}
db.auth.onAuthStateChange(e=>{if(e==="SIGNED_OUT")location.replace("./alumno.html")})
}catch(e){if(e?.message!=="role")fail(gateMessage(stage,e?.message));console.warn("ACSA private gate:",stage)}


