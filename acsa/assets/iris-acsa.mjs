import {followUp} from "./iris-followup.mjs?v=3";
/* ACSA channel adapter for existing ASARI ARM IRIS. Shared core, voice and original approved visual pack. */
import {db} from "./student-client.mjs?v=1";
import {advisor} from "./iris-acsa-commercial.mjs?v=11";
import {PUBLIC_COURSES,courseContext,courseRoutes,mergeCourses} from "./iris-course-context.mjs?v=1";
let commercialReply=advisor();
const context=courseContext(location.pathname,location.search,location.hash);
const inline=document.querySelector("[data-iris-course-help]");
const E=(tag,t="",cls="")=>{const n=document.createElement(tag);if(t)n.textContent=t;if(cls)n.className=cls;return n};
const source="/assets/iris/";
const core=globalThis.IRISCore,voiceCore=globalThis.IRISVoice;if(core?.version!=="1.0.0"||voiceCore?.version!=="2.0.0")throw Error("IRIS shared runtime unavailable");
const engine=core.create({education:true,name:"ACSA"});let session=engine.freshSession(),knowledge={courses:PUBLIC_COURSES,plans:{}},voice=null;
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
function image(state){return source+"iris-"+(reduced?"avatar":state)+".webp"}
const launch=E("button","","acsa-iris-launch");launch.type="button";launch.setAttribute("aria-label","Consultar a Iris");const mini=E("img");mini.src=image("reposo");mini.alt="";launch.append(mini,E("span","IRIS · Consultas"));const dlg=E("dialog","","acsa-iris-dialog");dlg.setAttribute("aria-labelledby","acsa-iris-title");
const header=E("div","","acsa-iris-head"),title=E("strong","IRIS · ACSA");title.id="acsa-iris-title";const close=E("button","Cerrar");close.type="button";header.append(title,close);
const visual=E("div","","acsa-iris-visual"),avatar=E("img");avatar.alt="IRIS, asistente institucional";avatar.src=image("reposo");avatar.onerror=()=>{avatar.onerror=null;avatar.src=source+"iris-avatar.webp"};const label=E("div");label.append(E("strong","Orientación ACSA"),E("small","Cursos, inscripción y cuotas"));visual.append(avatar,label);
const body=E("div","","acsa-iris-body"),reply=E("p","","acsa-iris-reply");reply.setAttribute("aria-live","polite");const options=E("div","","acsa-iris-options"),form=E("form"),input=E("input");input.type="text";input.maxLength=160;input.required=true;input.placeholder="Escribí tu consulta";input.setAttribute("aria-label","Consulta para Iris");const send=E("button","Enviar");send.type="submit";form.append(input,send);
const talk=E("button","Hablar"),msg=E("p","","acsa-iris-note");talk.type="button";talk.setAttribute("aria-pressed","false");msg.setAttribute("role","status");
body.append(visual,reply,options,form,talk,msg,E("p","Orientación general. No ingreses datos personales, claves ni información de pacientes. Solo se comparte lo que envíes en la sección del equipo. Si usás voz, tu navegador puede procesar el audio en línea.","acsa-iris-note"));dlg.append(header,body);document.body.append(launch,dlg);if(inline){launch.hidden=false;inline.hidden=false;}
const updateTeam=followUp({body,dlg,stop:()=>voice?.stop()});
let poseTimer;function state(s){clearTimeout(poseTimer);avatar.src=image(({advertencia:"pensando",despedida:"bienvenida"})[s]||s);if(["bienvenida","respondiendo","despedida","advertencia"].includes(s)&&!voice?.isActive())poseTimer=setTimeout(()=>state("reposo"),2500)}
const targets={"authors-route":"/editorial/autores.html","ropi-route":"https://regisa.com.ar/obras.html","challenge-route":"/editorial/piloto.html#desafio","store-route":"/editorial/index.html#coleccion","benefits-route":"/beneficios.html","flexible-route":"/flexible.html","rewards-route":"/rewards.html","catalog-route":"/programas.html","campus-route":"/alumno.html","payments-route":"/mis-pagos.html","tariffs-route":"/aranceles.html","gda-route":"/gda-legajo.html","gda-verify-route":"/gda-verificar.html","verify-route":"/verificar-certificado.html","contact-route":"/#contacto"};
function render(result,spoken=false){updateTeam(result);const c=result.course;
 result.links?.forEach(([,href],i)=>{targets["press-"+i]=href});
 dlg.pressLink=result.links?.[0];
 const routes=courseRoutes(c?.id);
 targets["tariffs-route"]=routes.tariffs;
 if(c&&!result.links)dlg.pressLink=["Ver aranceles del curso",routes.tariffs];
 dlg.refreshStep?.();
 targets["campus-route"]=routes.campus;
 targets["catalog-route"]=routes.catalog;
 targets.whatsapp="https://wa.me/5492213642475?text="+encodeURIComponent("Hola, vengo de IRIS de ACSA. Quisiera asesoramiento"+(result.links?" sobre Editorial ACSA":c?" sobre "+c.title:" sobre las formaciones")+".");
 reply.textContent=result.text;dlg.scrollTop=0;options.replaceChildren();for(const [id,label] of result.choices){if(targets[id]){const a=E("a",label);a.href=targets[id];if(id==="whatsapp"){a.target="_blank";a.rel="noopener noreferrer";a.className="acsa-iris-contact";a.onclick=()=>voice.stop()}options.append(a)}else{const b=E("button",label);b.type="button";b.dataset.irisQuestion=id==="team-consult"?"team":"preset";b.onclick=()=>choose(id);options.append(b)}}state(result.intent==="private-input"?"advertencia":result.intent==="farewell"?"despedida":"respondiendo");if(spoken&&voice?.isActive())voice.speak(result.text)}
function choose(id){if(id==="team-consult"){updateTeam.open();body.querySelector("details")?.scrollIntoView();return}if(id.startsWith("ask-")){if(!knowledge.courses)return render({intent:"wait",text:"Estoy actualizando el catálogo. Volvé a elegir el curso en unos segundos.",choices:[["education-catalog","Elegir formación"],["whatsapp","Consultar por WhatsApp"]]});return query(knowledge.courses.find(c=>c.id===id.slice(4))?.title||id.slice(4))}session=engine.advanceSession(session,id);render(commercialReply(engine.answer(id,session,knowledge),"",knowledge),true)}
function query(q){if(/c[oó]mo sigo|qu[eé] hago ahora|siguiente paso/i.test(q)){reply.textContent=dlg.irisGuide();if(voice?.isActive())voice.speak(reply.textContent);return}const result=engine.turn(q,session,knowledge);session=result.session;render(commercialReply(result,q,knowledge),true)}
voice=voiceCore.create({enabled:true,isActive:()=>dlg.open,onTranscript:query,onState:({active,state:s,message})=>{talk.setAttribute("aria-pressed",String(active));talk.textContent=active?"Detener voz":"Hablar";msg.textContent=message;state(({listening:"escuchando",thinking:"pensando",speaking:"respondiendo",waiting:"escuchando",idle:"reposo"})[s]||"reposo")}});
talk.hidden=!voice.available;talk.onclick=()=>{if(voice.isActive())voice.stop();else voice.start()};form.onsubmit=e=>{e.preventDefault();if(voice.isActive())voice.stop();query(input.value.trim());input.value=""};close.onclick=()=>dlg.close();dlg.addEventListener("close",()=>{voice.stop();input.value="";state("reposo")});document.addEventListener("visibilitychange",()=>{if(document.hidden&&voice.isActive())voice.stop()});
const picker=E("select");picker.setAttribute("aria-label","Elegir formación");picker.hidden=true;body.insertBefore(picker,reply);
picker.onchange=()=>{if(picker.value){query(picker.value);picker.value=""}};
let epoch=0;
dlg.addEventListener("close",()=>{epoch++;dlg.pressLink=null;reply.textContent="";options.replaceChildren();session=engine.freshSession();commercialReply=advisor()});
function populate(){
 picker.replaceChildren(new Option("Elegí un curso para consultar", ""));
 for(const c of knowledge.courses)picker.add(new Option(c.title,c.title));
 picker.hidden=location.pathname.includes("/editorial/");
}
async function openIris(){
 if(dlg.open)return;
 const ticket=++epoch;
 dlg.showModal();state("bienvenida");populate();
 if(context)query(knowledge.courses.find(c=>c.id===context.id)?.title||context.title);
 else render(commercialReply(engine.answer("home",session,knowledge),"",knowledge));
 state("bienvenida");const loaded=await Promise.allSettled([db.rpc("acsa_catalog_public"),db.rpc("acsa_iris_installments")]);
 if(ticket!==epoch||!dlg.open)return;
 const courses=loaded[0].value?.data,plans=loaded[1].value?.data;
 knowledge={courses:mergeCourses(courses),plans:Object.fromEntries((Array.isArray(plans)?plans:[]).map(p=>[p.course_id,p.installments]))};
 populate();
 if(!Array.isArray(courses))msg.textContent="Usando el catálogo publicado. Confirmá la información vigente con el equipo.";
}
launch.onclick=openIris;
if(inline)inline.onclick=openIris;

function irisStage({dlg,launch,body,head,title,close,face,mini,reply,options,form,mic,status,stop,guide,contact,rest,picker,logo}){
 const style=document.createElement("style");style.textContent="button.irisOrb.irisOrb{position:fixed;z-index:999;right:12px;bottom:calc(var(--dock,70px) + 12px + env(safe-area-inset-bottom));border-radius:50%;background:#03262c;padding:0;width:60px;height:60px;border:2px solid #ebc47b;overflow:hidden;box-shadow:0 4px 15px #0005;cursor:pointer}button.irisOrb.irisOrb img{width:100%;height:100%;object-fit:cover}button.irisOrb.irisOrb:hover{transform:scale(1.05)}.iris-open,.iris-open body{overflow:hidden}dialog.irisStage.irisStage[open]{display:flex;flex-direction:column;position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;box-sizing:border-box;margin:0;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);overflow:auto;background:radial-gradient(ellipse at 50% 29%,#084047,#00191f 65%);color:white;border:none;border-radius:0;font:16px/1.4 system-ui;color-scheme:dark}\ndialog.irisStage.irisStage *{box-sizing:border-box}dialog.irisStage.irisStage [hidden]{display:none!important}dialog.irisStage.irisStage :is(main,header,footer,nav){display:flex;position:static;background:none;border:none;align-items:center;margin:0 auto;padding:0 16px;width:100%;max-width:620px;box-shadow:none;flex:none;height:auto;min-height:0}\ndialog.irisStage.irisStage button,dialog.irisStage.irisStage a{display:inline-flex;justify-content:center;align-items:center;gap:4px;cursor:pointer;min-height:44px;min-width:44px;width:auto;margin:0;padding:6px;border:none;background:none;color:#f6d28c;font:500 16px system-ui;text-decoration:none;box-shadow:none}\ndialog.irisStage.irisStage header{justify-content:space-between;padding-block:6px}dialog.irisStage.irisStage header button{font-size:28px}dialog.irisStage.irisStage b{display:flex;align-items:center;gap:9px;font:bold 25px Georgia}dialog.irisStage.irisStage b img{width:36px;height:36px}\ndialog.irisStage.irisStage main{flex-direction:column;justify-content:safe center;flex:1 0 auto;text-align:center}\ndialog.irisStage.irisStage .irFace{height:min(37dvh,85vw,380px);width:auto;max-width:100%;object-fit:contain;mask-image:radial-gradient(ellipse 65% 68% at 50% 42%,black 54%,transparent 96%);margin-bottom:-2vh}\ndialog.irisStage.irisStage strong{font:bold 32px Georgia;letter-spacing:3px;color:#f7cf81;position:relative}\ndialog.irisStage.irisStage #ir-log{max-height:24dvh;overflow:auto;width:100%;scrollbar-width:thin}dialog.irisStage.irisStage p{color:#cbdadd;font:16px/1.4 system-ui;margin:8px auto;max-width:480px}dialog.irisStage.irisStage p:last-child{color:white;font:clamp(21px,3.1dvh,30px)/1.22 Georgia}dialog.irisStage.irisStage p:last-child:not(:first-child){font:19px/1.4 system-ui}\ndialog.irisStage.irisStage #ir-next{text-decoration:underline;text-underline-offset:4px}dialog.irisStage.irisStage section{display:flex;flex-wrap:wrap;justify-content:center;gap:5px;padding:5px;max-height:26dvh;overflow:auto}dialog.irisStage.irisStage section button{border:1px solid #d7bc8055;border-radius:22px;padding:8px 12px;font-size:14px}dialog.irisStage.irisStage form{display:flex;width:100%;gap:6px;margin:6px auto}dialog.irisStage.irisStage input{min-width:0;flex:1;background:#ffffff10;border:1px solid #ffffff80;border-radius:14px;color:white;font:16px system-ui;padding:12px}\ndialog.irisStage.irisStage footer{flex-direction:column;padding-bottom:8px}dialog.irisStage.irisStage nav{justify-content:space-around;margin:10px auto 2px}dialog.irisStage.irisStage nav>*{color:white;flex-direction:column;min-width:80px;font-size:14px}dialog.irisStage.irisStage .irMic{background:linear-gradient(120deg,#ffe9a8,#d89b41);color:#00222b;border-radius:50%;width:clamp(68px,10dvh,94px);min-width:0;aspect-ratio:1;border:2px solid #ffdd99}.irMic svg{width:52%;height:52%}.irMic[aria-pressed=true]{box-shadow:0 0 0 6px #edbc542f}.irMic:disabled{opacity:.4}\ndialog.irisStage.irisStage small{font:italic 15px system-ui;color:white;text-align:center}#ir-wave{display:flex;gap:5px;align-items:center;height:34px}#ir-wave i{width:4px;border-radius:8px;background:#efc36e;transform:scaleY(.35)}dialog.irisStage.irisStage:is([data-phase=listening],[data-phase=speaking]) #ir-wave i{animation:irisPulse .65s infinite alternate}dialog.irisStage.irisStage[data-phase=speaking] .irFace{animation:irisGlow 1s infinite alternate}@keyframes irisPulse{to{transform:scaleY(1.2)}}@keyframes irisGlow{to{filter:brightness(1.12)}}\ndialog.irisStage.irisStage.expanded .irFace{height:12dvh;margin:0}dialog.irisStage.irisStage.expanded strong{font-size:20px}dialog.irisStage.irisStage.expanded #ir-wave{display:none}\n@media(max-height:620px){dialog.irisStage.irisStage .irFace{height:18dvh}dialog.irisStage.irisStage.expanded .irFace,dialog.irisStage.irisStage.expanded strong,dialog.irisStage.irisStage #ir-wave{display:none}dialog.irisStage.irisStage nav{margin:2px auto}dialog.irisStage.irisStage .irMic{width:54px}}\n@media(prefers-reduced-motion:reduce){dialog.irisStage.irisStage *{animation:none!important}}@media print{dialog.irisStage.irisStage,button.irisOrb.irisOrb{display:none!important}}"+`
 dialog.irisStage.irisStage[open]{max-height:100dvh!important;max-width:100vw!important;width:100vw!important;height:100dvh!important;margin:0!important;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)!important;border:0!important;border-radius:0!important;position:fixed!important;inset:0!important;background:radial-gradient(ellipse at 50% 29%,#084047,#00191f 65%)!important;color:white!important}
 dialog.irisStage:not([open]),.irisStage [hidden],button.irisOrb[hidden],button.irisOrb span{display:none!important}
 body button.irisOrb.irisOrb{padding:0!important;border-radius:50%!important;width:60px!important;height:60px!important;min-width:0!important;display:block;background:#062932!important;border:2px solid #f2c976!important;bottom:calc(80px + env(safe-area-inset-bottom))!important;right:12px!important;z-index:1150}
 button.irisOrb.irisOrb img{width:100%!important;height:100%!important;object-fit:cover!important;border:0!important}
 .irisStage .irFace{width:auto!important;height:min(36dvh,80vw,360px)!important;mask-image:linear-gradient(black 75%,transparent)!important;object-fit:contain!important}
 .irisStage.expanded .irFace{height:11dvh!important}
 .irisStage #ir-log p{margin:6px auto!important;color:white!important;background:transparent!important;border:none!important;padding:0!important;white-space:pre-line}
 .irisStage #ir-log p:not(:first-child){font:17px/1.45 system-ui!important}
 .irisStage #ir-log p:first-child{font:clamp(20px,3dvh,28px)/1.25 Georgia!important}
 .irisStage header b{font-size:clamp(15px,3vw,24px)!important;text-align:center;overflow-wrap:anywhere}
 .irisStage .irDrawer{width:100%;overflow:auto;max-height:35dvh;color:#daf0ee;display:grid;gap:8px;padding:5px}
 .irisStage .irDrawer>div,.irisStage .irDrawer>form{display:flex;flex-wrap:wrap;justify-content:center;gap:6px}
 .irisStage .irDrawer details{background:white;color:#162f46;padding:10px;border-radius:12px;text-align:left}
 .irisStage .irDrawer button,.irisStage .irDrawer a{border:1px solid #b99b65!important;background:#0c3039!important;color:#ffdf9d!important;border-radius:18px!important;font:15px system-ui!important;padding:8px!important}
 .irisStage .irDrawer select{max-width:100%;padding:9px;font:16px system-ui}
 .irisStage footer small{color:white!important;max-width:440px}
 .irisStage .irMic{font-size:0!important;padding:6px!important;display:grid!important;place-items:center}
 .irisStage .irMic svg{width:34px;height:34px}
 .irisStage .irMic[aria-pressed=true]{box-shadow:0 0 0 6px #efc36e40}
 .irisStage #ir-next{color:#ffda8e!important;font-size:15px!important}
 .irisStage .irEntry{display:flex!important;flex-wrap:nowrap!important;width:100%;gap:6px}
 .irisStage .irEntry input{min-width:0!important;flex:1;color:#123!important;background:white!important}
 .irisStage .irEntry[hidden],.irisStage .irMic[hidden],body button.irisOrb.irisOrb[hidden]{display:none!important}
 dialog.irisStage .irDrawer details *{max-width:100%}dialog.irisStage .irDrawer details input{background:white!important;color:#123!important}dialog.irisStage .irDrawer p{color:inherit!important}dialog.irisStage .irDrawer details p{color:#123!important}dialog.irisStage .irDrawer summary{cursor:pointer}dialog.irisStage .irDrawer>div{background:transparent}dialog.irisStage .irDrawer .iris-note,dialog.irisStage .irDrawer .acsa-iris-note{color:#cfdfe4!important}html.iris-open{overflow:hidden!important}
 `;
 style.textContent=style.textContent.replaceAll("dialog.irisStage.irisStage","#"+dlg.id+".irisStage").replaceAll("button.irisOrb.irisOrb","#"+launch.id+".irisOrb");
 document.head.append(style);
 dlg.classList.add("irisStage");launch.classList.add("irisOrb");launch.setAttribute("aria-label","Consultá a IRIS");face.classList.add("irFace");form.classList.add("irEntry");
 const make=(tag,t)=>{const x=document.createElement(tag);if(t)x.textContent=t;return x};
 const h=make("header"),b=make("b"),main=make("main"),foot=make("footer"),read=make("button"),guideBtn=make("button"),drawer=make("div"),log=make("div"),more=make("button"),notice=make("small");
 if(logo)b.append(logo);title.textContent=title.textContent.replace(/^IRIS · /,"");b.append(title);title.style.cssText="font:inherit;letter-spacing:normal;color:white";close.textContent="←";close.setAttribute("aria-label","Volver");read.setAttribute("aria-label","Leer respuesta");h.append(close,b,read);
 log.id="ir-log";log.append(reply);guideBtn.id="ir-next";drawer.className="irDrawer";drawer.hidden=true;form.hidden=true;
 const extra=[...body.children].filter(x=>x!==options&&x!==form&&x!==picker&&x!==status&&x!==mic&&!x.contains(mic)&&!x.classList.contains("iris-visual")&&!x.classList.contains("acsa-iris-visual"));
 body.replaceChildren();if(picker)drawer.append(picker);drawer.append(options,...extra);
 main.append(face,make("strong","IRIS"),log,guideBtn,form,drawer);
 foot.innerHTML='<div id="ir-wave" aria-hidden="true"></div><nav><button id="ir-text">Escribir</button><a target="_blank" rel="noopener noreferrer">WhatsApp</a></nav>';
 const el=id=>foot.querySelector("#ir-"+id),nav=foot.querySelector("nav"),wa=nav.querySelector("a"),micBtn=make("button");
 micBtn.className="irMic";micBtn.hidden=mic.hidden;mic.hidden=true;nav.insertBefore(micBtn,wa);nav.before(notice);foot.append(more);dlg.replaceChildren(h,main,foot);
 const icon=d=>'<svg width="26" height="26" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>';
 read.innerHTML=icon("M3 9H7L12 5V19L7 15H3Z M16 8Q20 12 16 16 M19 5Q26 12 19 19");
 micBtn.innerHTML=icon("M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0Z M5 10v1a7 7 0 0 0 14 0v-1 M12 18v4m-4 0h8");
 el("text").insertAdjacentHTML("afterbegin",icon("M14 4H4v16h16V10 M10 14l1-4 8-8 3 3-8 8Z"));
 wa.insertAdjacentHTML("afterbegin",icon("M4 17a10 10 0 1 1 4 4l-6 1Z M8 7q-2 5 5 9t3-3l-2 1-4-4 1-2Z"));
 el("wave").innerHTML=Array.from({length:21},(_,i)=>'<i style="height:'+(5+Math.round(22*Math.abs(Math.cos(i*1.32))*(1-Math.abs(i-10)/11)))+'px;animation-delay:-'+i*97+'ms"></i>').join("");

 const reduced=matchMedia("(prefers-reduced-motion: reduce)");if(!reduced.matches)mini.src=rest;
 function expand(on){drawer.hidden=!on;more.textContent=on?"Cerrar opciones":"⊞　Ver opciones";more.setAttribute("aria-expanded",String(on));dlg.classList.toggle("expanded",on||!form.hidden)}
 function sync(){const active=mic.getAttribute("aria-pressed")==="true";micBtn.setAttribute("aria-pressed",String(active));micBtn.setAttribute("aria-label",active?"Detener voz":"Hablar con IRIS");notice.textContent=active?status.textContent:micBtn.hidden?"Podés escribir tu consulta":status.textContent.match(/autoriz|no pude|disponible\.|interrump/i)?status.textContent:"Tocá el micrófono para hablar";dlg.dataset.phase=active?(/respondiendo/i.test(status.textContent)?"speaking":"listening"):"idle";const url=contact();wa.hidden=!url;if(url)wa.href=url}
 let reading=false;const quiet=()=>{if(reading)window.speechSynthesis?.cancel();reading=false};
 read.hidden=!window.speechSynthesis;read.onclick=()=>{if(reading){quiet();return}stop();const u=new SpeechSynthesisUtterance(reply.textContent);u.lang="es-AR";reading=true;u.onend=u.onerror=()=>{reading=false;sync()};dlg.dataset.phase="speaking";speechSynthesis.speak(u)};
 micBtn.onclick=()=>{quiet();form.hidden=true;expand(false);mic.click();sync()};
 el("text").onclick=()=>{quiet();stop();form.hidden=!form.hidden;expand(false);if(!form.hidden)form.querySelector("input").focus()};
 more.onclick=()=>expand(drawer.hidden);wa.onclick=()=>{stop();quiet()};
 dlg.refreshStep=refresh;
 const observer=new MutationObserver(sync);observer.observe(status,{subtree:true,childList:true,characterData:true});observer.observe(mic,{attributes:true,attributeFilter:["aria-pressed"]});
 new MutationObserver(()=>{log.scrollTop=0;sync()}).observe(reply,{childList:true,characterData:true,subtree:true});
 drawer.addEventListener("click",e=>{if(e.target.closest("button")&&options.contains(e.target)&&!e.target.closest('[data-iris-question="team"]'))expand(false)});
 dlg.irisGuide=()=>{const [hint,label]=guide();return [hint,label].filter(Boolean).join(" · ")};const again=make("button","Cómo sigo");again.onclick=()=>{stop();reply.textContent=dlg.irisGuide();expand(false)};drawer.prepend(again);function refresh(){const [hint,label,act]=guide();guideBtn.textContent=label;guideBtn.onclick=act;guideBtn.title=hint;return hint}
 new MutationObserver(()=>{if(dlg.open){document.documentElement.classList.add("iris-open");form.hidden=true;expand(false);sync();const hint=refresh();if(hint)reply.textContent=hint;dlg.scrollTop=0}}).observe(dlg,{attributes:true,attributeFilter:["open"]});
 dlg.addEventListener("close",()=>{quiet();document.documentElement.classList.remove("iris-open");form.reset()});
 expand(false);sync();
}
launch.id="acsa-iris-launch";dlg.id="acsa-iris-dialog";
function acsaStep(){
 if(dlg.pressLink)return [reply.textContent,dlg.pressLink[0],()=>{const url=dlg.pressLink[1];dlg.close();location.assign(url)}];
 if(location.pathname.endsWith("/editorial/panel.html"))return ["Acá podés enviar una propuesta gratuita y consultar presupuestos y regalías. Ingresá con tu cuenta ACSA.","Comparar planes","/editorial/autores.html#publicar"];
 if(location.pathname.endsWith("/editorial/autores.html"))return ["¿Querés publicar, corregir un borrador o pedir una revisión técnica? Preguntame por los planes y precios.","Enviar propuesta","/editorial/panel.html#proponer"];
 const path=location.pathname.split("/").pop(),hash=location.hash;
 const steps={
 "alumno.html":["Ingresá al campus para continuar con tu formación.","Ver mis pagos","/mis-pagos.html"],
 "campus.html":["Entrá con tu cuenta para acceder a tus cursadas.","Abrir campus","/alumno.html"],
 "programas.html":["¿Qué querés estudiar? En Ver opciones podés elegir un curso y consultar sus aranceles.","Consultar aranceles","/aranceles.html"],
 "aranceles.html":["Compará las opciones de pago del curso que te interesa.","Ver plan flexible","/flexible.html"],
 "flexible.html":["Revisá los bloques y las condiciones del plan antes de inscribirte.","Consultar aranceles","/aranceles.html"],
 "mis-pagos.html":["Revisá el estado de tu pago en tu cuenta. No compartas datos bancarios acá.","Volver al campus","/alumno.html"],
 "pagos.html":["Revisá curso e importe antes de continuar. Podés consultar el estado en Mis pagos.","Mis pagos","/mis-pagos.html"],
 "instituciones.html":["¿Querés consultar por formación para tu institución?","Contactar al equipo","/#contacto"],
 "evaluaciones.html":["Revisá las instrucciones de tu evaluación. Para estudiar, volvé al material del curso.","Ir al campus","/alumno.html"],
 "verificar-certificado.html":["Usá el verificador de esta página. No compartas códigos privados en el chat.","Volver al verificador",""],
 "biblioteca.html":["Elegí el material que querés consultar desde tu biblioteca.","Ver colección","/editorial/index.html"],
 "gda-legajo.html":["Revisá los requisitos de tu legajo en la plataforma.","Volver al legajo",""],
 "gda-verificar.html":["Usá el verificador para consultar el documento.","Volver al verificador",""]};
 const row=context?["","Ver aranceles del curso",courseRoutes(context.id).tariffs]:location.pathname.includes("/editorial/")?["¿Querés publicar una obra o comprar un libro? Te puedo orientar sobre planes, regalías y la tienda.","Para autores","/editorial/autores.html"]:steps[path]||[hash==="#contacto"?"Elegí un canal para comunicarte con el equipo.":"¿Qué formación querés conocer?","Explorar cursos","/programas.html"];
 return [row[0],row[1],()=>{dlg.close();if(row[2])location.assign(row[2])}]
}
irisStage({dlg,launch,body,head:header,title,close,face:avatar,mini,reply,options,form,mic:talk,status:msg,stop:()=>voice.stop(),guide:acsaStep,contact:()=>targets.whatsapp,rest:image("reposo"),picker});
