import {followUp} from "./iris-followup.mjs?v=3";
/* ACSA channel adapter for existing ASARI ARM IRIS. Shared core, voice and original approved visual pack. */
import {db} from "./student-client.mjs?v=1";
import {advisor} from "./iris-acsa-commercial.mjs?v=10";
import {PUBLIC_COURSES,courseContext,courseRoutes,mergeCourses} from "./iris-course-context.mjs?v=1";
let commercialReply=advisor();
const context=courseContext(location.pathname,location.search,location.hash);
const inline=document.querySelector("[data-iris-course-help]");
const E=(tag,t="",cls="")=>{const n=document.createElement(tag);if(t)n.textContent=t;if(cls)n.className=cls;return n};
const source="https://cdn.jsdelivr.net/gh/InstructorMap/Registros-whitelabel@3681df94522bfc0d2ee23215c9b0c4516bc3f35c/assets/iris/white-label/";
const core=globalThis.IRISCore,voiceCore=globalThis.IRISVoice;if(core?.version!=="1.0.0"||voiceCore?.version!=="2.0.0")throw Error("IRIS shared runtime unavailable");
const engine=core.create({education:true,name:"ACSA"});let session=engine.freshSession(),knowledge={courses:PUBLIC_COURSES,plans:{}},voice=null;
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
function image(state){return source+"iris-"+(reduced?"avatar":state)+".webp"}
const launch=E("button","","acsa-iris-launch");launch.type="button";launch.setAttribute("aria-label","Consultar a Iris");const mini=E("img");mini.src=source+"iris-avatar.webp";mini.alt="";launch.append(mini,E("span","IRIS · Consultas"));const dlg=E("dialog","","acsa-iris-dialog");dlg.setAttribute("aria-labelledby","acsa-iris-title");
const header=E("div","","acsa-iris-head"),title=E("strong","IRIS · ACSA");title.id="acsa-iris-title";const close=E("button","Cerrar");close.type="button";header.append(title,close);
const visual=E("div","","acsa-iris-visual"),avatar=E("img");avatar.alt="IRIS, asistente institucional";avatar.src=image("reposo");avatar.onerror=()=>{avatar.onerror=null;avatar.src=source+"iris-avatar.webp"};const label=E("div");label.append(E("strong","Orientación ACSA"),E("small","Cursos, inscripción y cuotas"));visual.append(avatar,label);
const body=E("div","","acsa-iris-body"),reply=E("p","","acsa-iris-reply");reply.setAttribute("aria-live","polite");const options=E("div","","acsa-iris-options"),form=E("form"),input=E("input");input.type="text";input.maxLength=160;input.required=true;input.placeholder="Escribí tu consulta";input.setAttribute("aria-label","Consulta para Iris");const send=E("button","Enviar");send.type="submit";form.append(input,send);
const talk=E("button","Hablar"),msg=E("p","","acsa-iris-note");talk.type="button";talk.setAttribute("aria-pressed","false");msg.setAttribute("role","status");
body.append(visual,reply,options,form,talk,msg,E("p","Orientación general. No ingreses datos personales, claves ni información de pacientes. Solo se comparte lo que envíes en la sección del equipo. Si usás voz, tu navegador puede procesar el audio en línea.","acsa-iris-note"));dlg.append(header,body);document.body.append(launch,dlg);if(inline){launch.hidden=true;inline.hidden=false;}
const updateTeam=followUp({body,dlg,stop:()=>voice?.stop()});
function state(s){avatar.src=image(s)}
const targets={"challenge-route":"/editorial/piloto.html#desafio","store-route":"/editorial/index.html#coleccion","benefits-route":"/beneficios.html","flexible-route":"/flexible.html","rewards-route":"/rewards.html","catalog-route":"/programas.html","campus-route":"/alumno.html","payments-route":"/mis-pagos.html","tariffs-route":"/aranceles.html","gda-route":"/gda-legajo.html","gda-verify-route":"/gda-verificar.html","verify-route":"/verificar-certificado.html","contact-route":"/#contacto"};
function render(result,spoken=false){updateTeam(result);const c=result.course;
 const routes=courseRoutes(c?.id);
 targets["tariffs-route"]=routes.tariffs;
 targets["campus-route"]=routes.campus;
 targets["catalog-route"]=routes.catalog;
 targets.whatsapp="https://wa.me/5492213642475?text="+encodeURIComponent("Hola, vengo de IRIS de ACSA. Quisiera asesoramiento"+(c?" sobre "+c.title:" sobre las formaciones")+".");
 reply.textContent=result.text;dlg.scrollTop=0;options.replaceChildren();for(const [id,label] of result.choices){if(targets[id]){const a=E("a",label);a.href=targets[id];if(id==="whatsapp"){a.target="_blank";a.rel="noopener noreferrer";a.className="acsa-iris-contact";a.onclick=()=>voice.stop()}options.append(a)}else{const b=E("button",label);b.type="button";b.dataset.irisQuestion=id==="team-consult"?"team":"preset";b.onclick=()=>choose(id);options.append(b)}}state(result.intent==="private-input"?"advertencia":result.intent==="farewell"?"despedida":"respondiendo");if(spoken&&voice?.isActive())voice.speak(result.text)}
function choose(id){if(id==="team-consult"){updateTeam.open();return}if(id.startsWith("ask-")){if(!knowledge.courses)return render({intent:"wait",text:"Estoy actualizando el catálogo. Volvé a elegir el curso en unos segundos.",choices:[["education-catalog","Elegir formación"],["whatsapp","Consultar por WhatsApp"]]});return query(knowledge.courses.find(c=>c.id===id.slice(4))?.title||id.slice(4))}session=engine.advanceSession(session,id);render(commercialReply(engine.answer(id,session,knowledge),"",knowledge),true)}
function query(q){const result=engine.turn(q,session,knowledge);session=result.session;render(commercialReply(result,q,knowledge),true)}
voice=voiceCore.create({enabled:true,isActive:()=>dlg.open,onTranscript:query,onState:({active,state:s,message})=>{talk.setAttribute("aria-pressed",String(active));talk.textContent=active?"Detener voz":"Hablar";msg.textContent=message;state(({listening:"escuchando",thinking:"pensando",speaking:"respondiendo",waiting:"escuchando",idle:"reposo"})[s]||"reposo")}});
talk.hidden=!voice.available;talk.onclick=()=>{if(voice.isActive())voice.stop();else voice.start()};form.onsubmit=e=>{e.preventDefault();if(voice.isActive())voice.stop();query(input.value.trim());input.value=""};close.onclick=()=>dlg.close();dlg.addEventListener("close",()=>{voice.stop();input.value="";state("reposo")});document.addEventListener("visibilitychange",()=>{if(document.hidden&&voice.isActive())voice.stop()});
const picker=E("select");picker.setAttribute("aria-label","Elegir formación");picker.hidden=true;body.insertBefore(picker,reply);
picker.onchange=()=>{if(picker.value){query(picker.value);picker.value=""}};
let epoch=0;
dlg.addEventListener("close",()=>{epoch++;reply.textContent="";options.replaceChildren();session=engine.freshSession();commercialReply=advisor()});
function populate(){
 picker.replaceChildren(new Option("Elegí un curso para consultar", ""));
 for(const c of knowledge.courses)picker.add(new Option(c.title,c.title));
 picker.hidden=false;
}
async function openIris(){
 if(dlg.open)return;
 const ticket=++epoch;
 dlg.showModal();state("bienvenida");populate();
 if(context)query(knowledge.courses.find(c=>c.id===context.id)?.title||context.title);
 else render(commercialReply(engine.answer("home",session,knowledge),"",knowledge));
 const loaded=await Promise.allSettled([db.rpc("acsa_catalog_public"),db.rpc("acsa_iris_installments")]);
 if(ticket!==epoch||!dlg.open)return;
 const courses=loaded[0].value?.data,plans=loaded[1].value?.data;
 knowledge={courses:mergeCourses(courses),plans:Object.fromEntries((Array.isArray(plans)?plans:[]).map(p=>[p.course_id,p.installments]))};
 populate();
 if(!Array.isArray(courses))msg.textContent="Usando el catálogo publicado. Confirmá la información vigente con el equipo.";
}
launch.onclick=openIris;
if(inline)inline.onclick=openIris;
