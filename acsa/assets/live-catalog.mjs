// Public projection: only published catalog metadata, never learning assets or student data.
import {db} from "./student-client.mjs?v=1";
const E=(tag,t="",cls="")=>{const e=document.createElement(tag);if(t)e.textContent=t;if(cls)e.className=cls;return e};
const media={paramedico:["emergencias","paramedico.webp"],rcp:["emergencias","rcp.webp"],trauma:["emergencias","trauma.webp"],sva:["emergencias","soporte.webp"],imv:["rescate","incidentes.webp"],tecc:["rescate","trauma.webp"],pru:["rescate","soporte.webp"],roe:["gestion","incidentes.webp"],deportivo:["emergencias","paramedico.webp"],geriatria:["salud","soporte.webp"],obstetricia:["salud","soporte.webp"],pediatria:["salud","soporte.webp"],pap:["mental","hero.webp"],rescate:["rescate","incidentes.webp"],ciencias:["salud","hero.webp"],instructor:["instructores","hero.webp"]};

// One photo per published course; older media is a temporary fallback until the WebP pack is uploaded.
function setCourseImage(img,id,fallback){
 img.addEventListener("error",()=>{img.src="./assets/"+fallback},{once:true});
 img.src=Object.hasOwn(media,id)?"./assets/courses/"+id+".webp":"./assets/"+fallback;
}
function setupAreaCarousel(){
 const root=document.getElementById("areas"),track=root?.querySelector(".area-grid");if(!track)return;
 const map={emergencias:"paramedico",salud:"geriatria",rescate:"rescate",comunitaria:"pru",gestion:"roe",mental:"pap",instructores:"instructor"};
 const cards=[...track.querySelectorAll("button.area")];if(!cards.length)return;
 root.classList.add("acsa-area-carousel");track.setAttribute("aria-label","Áreas académicas");
 for(const b of cards){const course=map[b.dataset.area];if(course){const img=E("img");img.alt="";img.loading="lazy";img.decoding="async";setCourseImage(img,course,media[course][1]);b.prepend(img)}else b.classList.add("area-no-photo")}
 const controls=E("div","","area-controls"),label=E("span","Explorá nuestras áreas académicas","area-heading"),actions=E("div","","area-actions");
 const prev=E("button","‹"),pause=E("button","Pausar"),next=E("button","›");for(const b of [prev,pause,next])b.type="button";prev.setAttribute("aria-label","Área anterior");next.setAttribute("aria-label","Área siguiente");pause.setAttribute("aria-label","Pausar desplazamiento automático");actions.append(prev,pause,next);controls.append(label,actions);track.before(controls);
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");let playing=!reduced.matches,hover=false,visible=false,lastManual=0,timer=null;
 function sync(){pause.textContent=playing?"Pausar":"Reproducir";pause.setAttribute("aria-label",playing?"Pausar desplazamiento automático":"Reproducir desplazamiento automático");pause.setAttribute("aria-pressed",String(!playing))}
 function move(dir){const step=cards[0].getBoundingClientRect().width+parseFloat(getComputedStyle(track).columnGap||"0");const end=track.scrollWidth-track.clientWidth;if(end<=2)return;let target=track.scrollLeft+dir*step;if(dir>0&&track.scrollLeft>=end-3)target=0;if(dir<0&&track.scrollLeft<=3)target=end;track.scrollTo({left:Math.max(0,Math.min(end,target)),behavior:reduced.matches?"instant":"smooth"})}
 prev.onclick=()=>{lastManual=Date.now();move(-1)};next.onclick=()=>{lastManual=Date.now();move(1)};pause.onclick=()=>{playing=!playing;sync()};
 track.addEventListener("pointerenter",()=>hover=true);track.addEventListener("pointerleave",()=>hover=false);track.addEventListener("pointerdown",()=>lastManual=Date.now());track.addEventListener("keydown",()=>lastManual=Date.now());
 const observer=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting===true},{threshold:.15});observer.observe(root);
 reduced.addEventListener?.("change",()=>{playing=!reduced.matches;sync()});sync();
 timer=setInterval(()=>{if(playing&&visible&&!document.hidden&&!hover&&!root.contains(document.activeElement)&&Date.now()-lastManual>7000)move(1)},4500);
 window.addEventListener("pagehide",()=>{clearInterval(timer);observer.disconnect()},{once:true});
}
if(document.getElementById("areas"))setupAreaCarousel();

const publicCoursePages={"paramedico":"./formaciones/paramedico-profesional.html","rcp":"./formaciones/rcp-dea-primeros-auxilios.html","trauma":"./formaciones/trauma-prehospitalario.html","sva":"./formaciones/soporte-vital-avanzado.html","imv":"./formaciones/incidentes-multiples-victimas.html","geriatria":"./formaciones/emergencias-geriatricas.html","obstetricia":"./formaciones/emergencias-obstetricas.html","pediatria":"./formaciones/emergencias-pediatricas-neonatales.html","ciencias":"./formaciones/fundamentos-ciencias-salud.html","instructor":"./formaciones/instructor-emergencias.html","tecc":"./formaciones/medicina-tactica-urbana-tecc.html","deportivo":"./formaciones/paramedico-deportivo.html","pru":"./formaciones/primer-respondiente-urbano.html","pap":"./formaciones/primeros-auxilios-psicologicos.html","roe":"./formaciones/radiooperador-emergencias.html","rescate":"./formaciones/rescate-urbano-vehicular.html"};
const status=document.getElementById("catalog-status");const page=location.pathname.split("/").pop();
function card(c){const [area,image]=media[c.id]||["otras","hero.webp"],a=E("a","","course");a.dataset.course=area;a.href=publicCoursePages[c.id]||"./programas.html#"+encodeURIComponent(c.id);const img=E("img");setCourseImage(img,c.id,image);img.alt="";img.loading="lazy";img.decoding="async";const body=E("div","","body");body.append(E("h3",c.title),E("small",c.hours.toLocaleString("es-AR")+" h · "+c.units+" módulos activos"));a.append(img,E("span","Formación ACSA","type"),body);return a}
function program(c){const d=E("details");d.id=c.id;d.append(E("summary",c.title+" · "+c.hours.toLocaleString("es-AR")+" h · "+c.units+" módulos"));const ol=E("ol");for(const m of c.modules)ol.append(E("li",m.title));const p=E("p","El acceso al material y las evaluaciones requiere una cuenta y autorización académica.","muted"),a=E("a","Consultar arancel e inscribirme","action");a.href="./aranceles.html?course="+encodeURIComponent(c.id);d.append(ol,p,a);return d}
function home(courses){const root=document.querySelector("#catalogo .cards"),empty=document.getElementById("empty");if(!root||!empty)return;const featured=courses.find(c=>c.id==="paramedico");root.replaceChildren(...[...courses].sort((a,b)=>Number(b.id==="paramedico")-Number(a.id==="paramedico")||a.title.localeCompare(b.title,"es")).map(card),empty);root.hidden=false;document.dispatchEvent(new Event("acsa-catalog-updated"));const hero=document.querySelector(".hero");if(hero){if(!featured){hero.hidden=true}else{hero.querySelector("h1").textContent=featured.title;const stats=hero.querySelectorAll(".stats b");if(stats[0])stats[0].textContent=featured.hours.toLocaleString("es-AR")+" horas";if(stats[1])stats[1].textContent=featured.units+" módulos";const a=hero.querySelector(".hero-copy .actions a");if(a)a.href=publicCoursePages.paramedico;hero.hidden=false}}}
function programs(courses){const root=document.getElementById("live-programs");if(!root)return;const selected=page==="paramedico.html"?courses.filter(c=>c.id==="paramedico"):courses;root.replaceChildren(E("h2",selected.length===1?selected[0].title:"Formaciones publicadas"));if(!selected.length)root.append(E("p","No hay formaciones publicadas para esta vista."));for(const c of selected)root.append(program(c));root.hidden=false;
 function selectProgram(){
  let id;
  try{id=decodeURIComponent(location.hash.slice(1))}catch{return}
  const item=Array.from(root.children).find(child=>child.tagName==="DETAILS"&&child.id===id);
  if(!item)return;
  item.open=true;
  item.scrollIntoView({block:"start"});
 }
 window.addEventListener("hashchange",selectProgram);
 selectProgram();
}
try{const {data,error}=await db.rpc("acsa_catalog_public");if(error||!Array.isArray(data)||!data.every(c=>typeof c.id==="string"&&typeof c.title==="string"&&Number.isInteger(c.hours)&&Number.isInteger(c.units)&&Array.isArray(c.modules)))throw Error("catalog");if(document.getElementById("catalogo"))home(data);else programs(data);if(status)status.textContent=data.length+" formaciones publicadas · Catálogo institucional actualizado."}catch{if(status)status.textContent="No se pudo consultar el catálogo vigente. Actualizá la página o consultá a ACSA."}
