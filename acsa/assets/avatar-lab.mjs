import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {inspectGLB} from "./clinical-assets.mjs?v=3";
import {characterCapabilities} from "./character-rig.mjs?v=1";
const $=s=>document.querySelector(s);let head=null,loading=false,paused=false,objectURL=null;
const motion=matchMedia("(prefers-reduced-motion: reduce)"),status=s=>$("#avatar-status").textContent=s;
const reference="https://cdn.jsdelivr.net/gh/met4citizen/TalkingHead@1563de184c19b310de4b636664d5835e2c74dbba/avatars/mpfb.glb";
const profiles={apollo:{body:"M",url:"./assets/apollo-articulado.glb"},sophia:{body:"F",url:"./assets/sophia-articulada.glb"}};
function disable(v){for(const b of document.querySelectorAll("[data-mood],[data-view],#pause-avatar"))b.disabled=v}
async function load(){if(loading||head)return;loading=true;$("#load-avatar").disabled=true;status("Verificando recurso y preparando motor 3D…");let candidate=null;
 try{const id=$("#avatar-character").value,file=$("#avatar-file").files[0],profile=profiles[id],limit=24*1024*1024;
 let url=reference;if(profile){if(file){if(file.size>limit)throw Error("GLB demasiado grande");const b=await file.arrayBuffer();const j=inspectGLB(b,limit,x=>new TextDecoder().decode(x));if(!j.skins?.length)throw Error("GLB sin esqueleto");const g=await new GLTFLoader().parseAsync(b,"");const caps=characterCapabilities(g.scene,g.animations);g.scene.traverse(n=>{if(n.isMesh){n.geometry?.dispose();for(const m of Array.isArray(n.material)?n.material:[n.material]){for(const v of Object.values(m||{}))if(v?.isTexture)v.dispose();m?.dispose()}}});if(!caps.articulated||!caps.morphs.includes("jawOpen")||!caps.morphs.includes("viseme_aa"))throw Error("Faltan esqueleto, jawOpen o viseme_aa");objectURL=URL.createObjectURL(file);url=objectURL}else{const r=await fetch(profile.url,{method:"HEAD"});if(!r.ok)throw Error("Modelo personalizado todavía no incorporado. Usá un GLB propio o el personaje de referencia.");url=profile.url}}
 const {TalkingHead}=await import("talkinghead");candidate=new TalkingHead($("#avatar-stage"),{cameraView:"upper",cameraRotateEnable:true,cameraPanEnable:false,cameraZoomEnable:true,avatarMood:"neutral",avatarIdleEyeContact:.7,avatarIdleHeadMove:.3,lipsyncModules:[],ttsEndpoint:null,modelFPS:30});await candidate.showAvatar({url,body:profile?.body||"F",avatarMood:"neutral",avatarMute:true},()=>{});head=candidate;disable(false);paused=motion.matches;if(paused)head.stop();$("#pause-avatar").textContent=paused?"Activar movimiento":"Pausar movimiento";status(profile?"Modelo personalizado cargado para prueba visual; verificá identidad y articulación.":"Modelo de referencia cargado; no representa a los mentores.")
 }catch(e){try{candidate?.stop()}catch{}$("#avatar-stage").replaceChildren();if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null}status("No se pudo cargar: "+String(e?.message||e).slice(0,220));$("#load-avatar").disabled=false}finally{loading=false}}
$("#load-avatar").onclick=load;
$("#avatar-character").onchange=()=>{$("#avatar-file").disabled=$("#avatar-character").value==="reference"};
for(const b of document.querySelectorAll("[data-mood]"))b.onclick=()=>head?.setMood(b.dataset.mood);
for(const b of document.querySelectorAll("[data-view]"))b.onclick=()=>head?.setView(b.dataset.view);
$("#pause-avatar").onclick=()=>{if(!head)return;paused=!paused;paused?head.stop():head.start();$("#pause-avatar").textContent=paused?"Activar movimiento":"Pausar movimiento"};
document.addEventListener("visibilitychange",()=>{if(head){if(document.hidden||paused)head.stop();else head.start()}});window.addEventListener("pagehide",()=>{head?.stop();if(objectURL)URL.revokeObjectURL(objectURL)});
