import {db,access,bundle} from "./private-client.mjs?v=18";
const p=new URLSearchParams(location.search),page=location.pathname.split("/").pop();
function script(src){return new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s)})}
function fail(t){document.getElementById("private-gate-status").textContent=t;document.getElementById("private-gate").hidden=false;document.body.classList.remove("acsa-authorized")}
try{const a=await access();let course=p.get("course")||(p.get("track")==="roe"?"roe":"paramedico");if(["simulador.html","centro-simulacion.html","avatar-3d.html"].includes(page))course="paramedico";if(!a.courses.some(x=>x.id===course))throw Error("membership");const b=await bundle(course);document.body.classList.add("acsa-authorized");document.getElementById("private-gate").hidden=true;
if(page==="mentores.html"){window.ACSAStudyData={modules:course==="paramedico"?b.study:[],dispatch:course==="roe"?b.study:[]};window.ACSATutorData={programs:[b.tutor],resources:b.resources.filter(r=>r.hosting==="local").map(r=>({...r,url:"./campus.html?asset="+r.id+"&course="+course}))};for(const src of ["xr-core.js?v=2","voice.js?v=15","mentor-face.js?v=2","tutor-engine.js?v=1","tutor-context.js?v=18","mentores.js?v=13"])await script("./assets/"+src);const {mountKnowledge}=await import("./knowledge.mjs?v=18");mountKnowledge(document.getElementById("mentor-knowledge"))}
else if(page==="centro-simulacion.html"){window.ACSASimCenter={cases:b.simulation,dispatch:[],rhythms:b.rhythms};await script("./assets/sim-center-engine.js?v=1");await script("./assets/sim-center.js?v=18")}
else if(page==="simulador.html"){await script("./assets/voice.js?v=15");await script("./assets/mentor-face.js?v=2");await import("./sim-ui.mjs?v=40")}
else if(page==="avatar-3d.html")await import("./avatar-lab.mjs?v=2");
else if(page==="knowledge.html"){const {mountKnowledge}=await import("./knowledge.mjs?v=18");mountKnowledge(document.getElementById("mentor-knowledge"))}
db.auth.onAuthStateChange(e=>{if(e==="SIGNED_OUT")location.replace("./alumno.html")})
}catch{fail("Acceso reservado. Ingresá con una matrícula activa del curso correspondiente.")}
