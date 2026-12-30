import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";
const db=createClient("https://mlqnagmbbtmcounefmvz.supabase.co","sb_publishable_1PZCiOgKGRJfOPAxBRrWWA_5gWzRhWq",{auth:{storageKey:"regisa-auth-v2",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"pkce"}});
const $=id=>document.getElementById(id), node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const targets={first_responder:"Primer respondiente",prehospital_basic:"Atención prehospitalaria básica",paramedic:"Paramédico Profesional · certificación institucional",advanced:"Atención prehospitalaria avanzada",management:"Coordinación e instrucción"};
const states={draft:"Borrador",submitted:"Enviado",under_review:"En revisión",needs_documents:"Requiere documentación",admitted:"Admisible para evaluación",rejected:"No admisible"};
const formats={training:"Certificado de formación",transcript:"Analítico / contenidos",experience:"Antecedentes de experiencia",other:"Documentación adicional"};
const statuses={valid:"Registro vigente",revoked:"Registro revocado",expired:"Certificación vencida",suspended:"Registro suspendido"};
const staffPage=document.body.dataset.staff==="true";if(staffPage){document.body.classList.add("staff-view");document.querySelector("#cuenta h2").textContent="Administración REGISA";$("account-description").textContent="Acceso reservado al equipo autorizado.";}
let user=null, staff=false, admin=false, recovery=false, busy=false, generation=0;
const base=new URL("../",import.meta.url);base.search="";base.hash="";
const authReturn=new URL(base);if(staffPage){authReturn.searchParams.set("view","admin");authReturn.hash="cuenta"}
const showStatus=(message)=>{$("account-status").textContent=message};
const formatDate=d=>d?new Date(d).toLocaleDateString("es-AR"):"—";
const requireOk=r=>{if(r.error)throw r.error;return r.data};
const failure=(e)=>showStatus(errorMessage(e));
function button(text,handler,secondary=false){const b=node("button",text,"button"+(secondary?" secondary":""));b.type="button";b.addEventListener("click",()=>run(b,handler));return b}
async function run(b,task){if(b.disabled)return;b.disabled=true;try{await task()}catch(e){failure(e)}finally{b.disabled=false}}
function applyTheme(theme){document.documentElement.dataset.theme=theme;$("theme").setAttribute("aria-label",theme==="dark"?"Activar tema claro":"Activar tema oscuro");try{localStorage.setItem("regisa-independent-theme",theme)}catch{}}
let theme="light";try{theme=localStorage.getItem("regisa-independent-theme")|| (matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")}catch{}applyTheme(theme==="dark"?"dark":"light");
$("theme").onclick=()=>applyTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");
function verificationUrl(code){const u=new URL(base);u.searchParams.set("code",code);u.hash="verificar";return u.href}
function codeFrom(input){let s=input.trim();if(uuid.test(s))return s.toLowerCase();try{const c=new URL(s).searchParams.get("code");if(uuid.test(c||""))return c.toLowerCase()}catch{}return null}
async function qr(container,code){const url=verificationUrl(code);const link=node("a","Abrir enlace de verificación");link.href=url;link.rel="noopener";container.append(link);try{const m=await import("https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm");const q=(m.default||m)(0,"M");q.addData(url);q.make();const image=node("img");image.alt="Código QR de verificación";image.src=q.createDataURL(4,4);container.append(image);const download=node("a","Guardar QR","button secondary");download.href=image.src;download.download="REGISA-"+code+".gif";container.append(download)}catch{container.append(node("p","El generador QR no está disponible. Usá el enlace de verificación.","fine"))}}
async function verify(raw){const result=$("verify-result");result.hidden=false;result.replaceChildren();const code=codeFrom(raw);if(!code){result.className="result invalid";result.textContent="Ingresá un código válido (UUID) o el enlace de verificación de la credencial.";return}
result.className="result";result.textContent="Consultando registro…";try{const d=requireOk(await db.rpc("regisa_verify_own",{p_code:code}));result.replaceChildren();if(!d?.found){result.className="result invalid";result.append(node("h3","Código no encontrado"),node("p","No existe un documento registrado con ese código."));return}
result.className="result"+(d.status==="valid"?"":" invalid");result.append(node("h3",statuses[d.status]||"Estado no disponible"),node("p",d.title||"Certificación institucional"),node("p","Tipo: "+(d.kind==="competency"?"Certificación de competencias":"Constancia de formación")),node("p","Entidad emisora: "+d.issuer),node("p","Emisión: "+formatDate(d.issued_at)));
if(d.hours)result.append(node("p",d.hours+" horas"));if(d.expires_at)result.append(node("p","Vencimiento: "+formatDate(d.expires_at)));result.append(node("p","Verifica el registro, no constituye habilitación profesional.","fine"));if(d.status==="valid")await qr(result,code)
}catch{result.className="result invalid";result.textContent="La consulta no está disponible en este momento. No se pudo comprobar la credencial."}}
$("verify-form").onsubmit=e=>{e.preventDefault();run(e.submitter||$("verify-form").querySelector("button"),()=>verify($("code").value))};
const initialCode=new URL(location.href).searchParams.get("code");if(initialCode&&!staffPage){$("code").value=initialCode;verify(initialCode)}
function clearAuth(){if($("suggest-form")&&user){$("suggest-form").reset();$("suggest").hidden=true;$("suggest-status").textContent=""}if($("wallet")){document.querySelector("#cuenta h2").textContent="Mi cuenta";$("application-form").reset();$("lead-form").reset()}user=null;staff=false;admin=false;$("user-panel").hidden=true;if(staffPage){$("admin-panel").hidden=true;document.dispatchEvent(new Event("desk-reset"))}$("application-list").replaceChildren();$("credential-list").replaceChildren();$("admin-list")?.replaceChildren();$("commercial-catalog")?.replaceChildren();$("lead-list")?.replaceChildren();$("request-list")?.replaceChildren();$("user-id").textContent="";$("auth-panel").hidden=false}
async function refreshAuth(){const version=++generation;if(recovery)return;const r=await db.auth.getUser();if(version!==generation)return;const u=r.data?.user;if(r.error||!u||u.is_anonymous||!u.email_confirmed_at){clearAuth();return}user=u;$("auth-panel").hidden=true;$("user-panel").hidden=false;$("user-id").textContent=u.email||"Cuenta verificada";const own=staffPage?requireOk(await db.from("regisa_staff").select("role,active") .eq("user_id",u.id).maybeSingle()):null;if(version!==generation)return;staff=!!own?.active;admin=staff&&own?.role==="admin";if(staffPage){$("admin-panel").hidden=!staff;$("commercial-admin").hidden=!admin;}$("applicant-area").hidden=staffPage;if(staffPage&&!staff){showStatus("Acceso reservado al personal REGISA.");return}if(staff){document.dispatchEvent(new CustomEvent("desk-ready",{detail:{admin}}));await reloadAdmin();}else {await reload();if($("suggest-login")&&!$("suggest-login").hidden){$("suggest-login").hidden=true;$("suggest-status").textContent="Revisá tu propuesta y tocá Enviar propuesta.";location.hash="disciplinas";$("suggest").scrollIntoView()}}}
db.auth.onAuthStateChange(event=>{if(event==="PASSWORD_RECOVERY"){recovery=true;$("recovery-form").hidden=false;$("auth-panel").hidden=true;$("user-panel").hidden=true;return}if(event==="SIGNED_OUT"){++generation;recovery=false;clearAuth();return}if(event==="SIGNED_IN"||event==="INITIAL_SESSION"||event==="USER_UPDATED")setTimeout(()=>refreshAuth().catch(failure),0)});
$("auth-form").onsubmit=e=>{e.preventDefault();const b=e.submitter||e.currentTarget.querySelector('button[value=login]');run(b,async()=>{showStatus("Procesando…");const email=$("email").value.trim(),password=$("password").value;if(b.value==="signup"){if(!release.intake_open)throw Error("release_closed");if(password.length<12){showStatus("Elegí una contraseña de al menos 12 caracteres.");return}const r=requireOk(await db.auth.signUp({email,password,options:{emailRedirectTo:authReturn.href}}));showStatus(r.session?"Cuenta creada.":"Revisá tu correo para confirmar el acceso y luego ingresá.");if(r.session)await refreshAuth()}else{requireOk(await db.auth.signInWithPassword({email,password}));showStatus("Sesión iniciada.");await refreshAuth()}$("password").value=""})};
$("reset").onclick=()=>run($("reset"),async()=>{const e=$("email");if(!e.reportValidity()||!e.value)return;requireOk(await db.auth.resetPasswordForEmail(e.value.trim(),{redirectTo:authReturn.href}));showStatus("Si la cuenta existe, recibirás un correo para recuperar el acceso.")});
$("recovery-form").onsubmit=e=>{e.preventDefault();run(e.submitter,async()=>{requireOk(await db.auth.updateUser({password:$("new-password").value}));recovery=false;$("recovery-form").hidden=true;$("new-password").value="";showStatus("Contraseña actualizada.");await refreshAuth()})};
$("logout").onclick=()=>run($("logout"),async()=>{requireOk(await db.auth.signOut({scope:"local"}));clearAuth();showStatus("Sesión cerrada.")});
function chooseDocs(list){const s=node("select");for(const [v,t] of Object.entries(list)){const option=node("option",t);option.value=v;s.append(option)}return s}
function recordHeader(a){const card=node("article",undefined,"record");card.append(node("h4",targets[a.target]||a.target),node("span",states[a.status]||a.status,"state"),node("p",a.institution+" · "+a.country),node("p","Expediente: "+a.id,"fine"));if(a.review_note)card.append(node("p","Observación: "+a.review_note));return card}
async function openDoc(path){const w=window.open("about:blank","_blank");try{const d=requireOk(await db.storage.from("regisa-evidence").createSignedUrl(path,60));if(w){w.opener=null;w.location.href=d.signedUrl}else{const a=node("a","Abrir archivo (válido por 60 segundos)","button");a.href=d.signedUrl;a.target="_blank";a.rel="noopener";$("account-status").replaceChildren(a)}}catch(e){w?.close();throw e}}
function docsView(card,docs){const ul=node("ul");for(const d of docs){const li=node("li");li.append(node("span",(formats[d.kind]||d.kind)+": "+d.title+" "),button("Abrir",()=>openDoc(d.object_path),true));ul.append(li)}if(docs.length)card.append(ul);else card.append(node("p","Todavía no hay documentación adjunta.","fine"))}
function dossier(a,card){
 const folder=node("details",undefined,"folder"),head=node("summary");
 folder.dataset.caseId=a.id;folder.dataset.status=a.status;
 folder.open=Array.from($("application-list").children).some(x=>x.open&&x.dataset.caseId===a.id);
 const phase=a.status==="admitted"?2:["submitted","under_review","rejected"].includes(a.status)?1:0;
 const progress=node("span",undefined,"progress");
 ["Solicitud","Revisión","Evaluación"].forEach((label,i)=>{
  const step=node("span",label,i<phase?"done":i===phase?"current":"");progress.append(step);
 });
 head.append(node("span",states[a.status]||a.status,"tag"),node("strong",targets[a.target]||a.target),progress,node("span","Ver expediente  →","gilt"));
 folder.append(head,card);
 folder.ontoggle=()=>{head.lastElementChild.textContent=folder.open?"Cerrar expediente  ↑":"Ver expediente  →"};
 return folder;
}
function renderApp(a,docs){const card=recordHeader(a);docsView(card,docs);if(["draft","needs_documents"].includes(a.status)){const field=node("input");field.type="file";field.accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";field.setAttribute("aria-label","Elegir documentación");const type=chooseDocs(formats);type.setAttribute("aria-label","Tipo de documentación");card.append(node("label","Adjuntar documentación (PDF/JPG/PNG, máx. 10 MB)"),type,field,button("Subir archivo",async()=>{const file=field.files[0];if(!file||file.size>10485760||!["application/pdf","image/jpeg","image/png"].includes(file.type)){showStatus("Seleccioná un PDF, JPG o PNG de hasta 10 MB.");return}const extension={"application/pdf":"pdf","image/jpeg":"jpg","image/png":"png"}[file.type];const path=user.id+"/"+a.id+"/"+crypto.randomUUID()+"."+extension;requireOk(await db.storage.from("regisa-evidence").upload(path,file,{contentType:file.type,upsert:false}));const ins=await db.from("regisa_documents").insert({application_id:a.id,object_path:path,title:file.name.slice(0,150),kind:type.value});if(ins.error){await db.storage.from("regisa-evidence").remove([path]);throw ins.error}showStatus("Documento guardado.");await reload()}));
const send=button("Enviar a revisión",async()=>{const upd=requireOk(await db.from("regisa_applications").update({status:"submitted",review_note:null}).eq("id",a.id).select("id").single());if(!upd)throw Error("No updated");showStatus("Expediente enviado a revisión. No equivale a certificación.");await reload()});send.disabled=!docs.length;card.append(send)}if(a.status==="admitted")decorateApplicant(card,a).catch(e=>card.append(node("p",errorMessage(e),"fine")));return dossier(a,card)}
$("application-form").onsubmit=e=>{e.preventDefault();const form=e.currentTarget;run(e.submitter||form.querySelector("button"),async()=>{if(!user)throw Error("login");if(!release.intake_open)throw Error("release_closed");const f=new FormData(form);if(!catalogRows.some(p=>p.kind==="specialty"&&p.intake_open&&p.target===f.get("target")))throw Error("profile_not_open");requireOk(await db.from("regisa_applications").insert({full_name:f.get("full_name").trim(),country:f.get("country").trim(),institution:f.get("institution").trim(),target:f.get("target"),experience:f.get("experience").trim(),consent:f.get("consent")==="on",notice_version:"regisa-2026-12-27-v1"}));form.reset();$("new-app").open=false;showStatus("Borrador creado. Adjuntá la formación acreditada antes de enviarlo.");await reload();if($("wallet")){location.hash="cuenta";const latest=$("application-list").querySelector("details");if(latest)latest.open=true}})};
async function reload(){if(!user)return;const id=user.id, gen=generation;const [apps,docs,creds]=await Promise.all([db.from("regisa_applications").select("*").eq("user_id",id).order("created_at",{ascending:false}),db.from("regisa_documents").select("*").eq("user_id",id).order("created_at"),db.from("regisa_credentials").select("code,title,kind,issued_at,expires_at,revoked_at,holder_name,application_id").eq("user_id",id)]);if(gen!==generation||user?.id!==id)return;const a=requireOk(apps),d=requireOk(docs),c=requireOk(creds);if($("wallet"))document.querySelector("#cuenta h2").textContent=a[0]?.full_name?"Hola, "+a[0].full_name.trim().split(/\s+/)[0]:"Mi cuenta";$("application-list").replaceChildren(...(a.length?a.map(item=>renderApp(item,d.filter(x=>x.application_id===item.id))):[node("p","No hay solicitudes todavía.","fine")]));const list=c.map(v=>({...v,label:v.kind==="competency"?"Certificación REGISA":"Constancia REGISA"}));$("credential-list").replaceChildren(...(list.length?list.map(v=>{const box=node("article",undefined,"record");box.append(node("h4",v.title),node("p",v.label+" · "+formatDate(v.issued_at)),node("p",v.code,"fine"),button("Verificar y mostrar QR",async()=>{$("code").value=v.code;location.hash="verificar";await verify(v.code)}));if(v.kind==="competency")box.append(button("Ver credencial digital",()=>showCredential(v)));return box}):[node("p","Todavía no hay certificaciones emitidas.","fine")]))}
let inboxRequest=0;
async function reloadAdmin(){if(!staff||!user)return;const req=++inboxRequest;const id=user.id,gen=generation;let query=db.from("regisa_applications").select("*").neq("status","draft").order("created_at",{ascending:false}).limit(100);if($("filter").value)query=query.eq("status",$("filter").value);const apps=requireOk(await query),docs=apps.length?requireOk(await db.from("regisa_documents").select("*").in("application_id",apps.map(a=>a.id))):[];if(req!==inboxRequest||gen!==generation||user?.id!==id)return;$("admin-list").replaceChildren(...(apps.length?apps.map(a=>{const card=recordHeader(a);card.dataset.lookup=[a.full_name,a.institution,a.id,targets[a.target]].join(" ");card.prepend(node("p",a.full_name+" · "+a.country));if(a.experience)card.append(node("p",a.experience));docsView(card,docs.filter(d=>d.application_id===a.id));if(a.user_id!==id&&!["rejected"].includes(a.status)){const decision=chooseDocs({under_review:"En revisión",needs_documents:"Solicitar documentación",admitted:"Admisible para evaluación",rejected:"No admisible"});const note=node("textarea");note.placeholder="Motivo de la decisión (obligatorio)";note.maxLength=2000;note.setAttribute("aria-label","Motivo de decisión");card.append(decision,note,button("Registrar dictamen",async()=>{if(note.value.trim().length<3){showStatus("Ingresá el motivo de la decisión.");return}requireOk(await db.from("regisa_applications").update({status:decision.value,review_note:note.value.trim()}).eq("id",a.id).select("id").single());showStatus("Dictamen registrado en auditoría.");await reloadAdmin()}))}if(a.status==="admitted"&&a.user_id!==id)decorateReviewer(card,a).catch(e=>card.append(node("p",errorMessage(e),"fine")));return card}):[]));document.dispatchEvent(new Event("desk-inbox"));
 await Promise.all(Array.from(document.querySelectorAll("[data-state]"),async b=>{
  const result=await db.from("regisa_applications").select("id",{count:"exact",head:true}).eq("status",b.dataset.state);
  if(req===inboxRequest&&gen===generation&&user?.id===id)b.querySelector("b").textContent=result.error?"—":String(result.count??"—");
 }))}
if(staffPage){$("filter").onchange=()=>reloadAdmin().catch(failure);$("refresh-admin").onclick=()=>run($("refresh-admin"),reloadAdmin);}

// D2: commercial and assessment workflow. Never infer payment from browser return.
function refundNotice(cents){
 const max=Math.floor(cents/5);
 const ars=c=>new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS"}).format(c/100);
 return "Arrepentimiento legal en contrataciones a distancia (10 días corridos), suspensión por REGISA o cobro duplicado: reintegro íntegro. En cancelaciones voluntarias previas al inicio, fuera del arrepentimiento legal, solo se podrán descontar gastos justificados de hasta el 20 % ("+ars(max)+"). En ese caso, el reintegro mínimo será de "+ars(cents-max)+".";
}
const pesos=c=>new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0}).format(c/100);
const rpcCommercial=async(action,data={})=>requireOk(await db.rpc("regisa_commercial",{p_action:action,p_data:data}));
function errorMessage(e){const msg=e?.message||String(e||"");const map={invalid_options:"Escribí cuatro alternativas diferentes.",retry_unavailable:"Revisá el intento y su autorización.",attempt_not_open:"Este intento ya no está disponible. Actualizá el expediente.",invalid_rubric:"Completá los cuatro criterios y el acta de práctica.",release_closed:"La apertura de REGISA está en preparación.",profile_not_open:"El perfil aún no está abierto para solicitudes.",program_not_open:"Este perfil todavía no está habilitado para cobrar y rendir.",insufficient_approved_bank:"Faltan preguntas aprobadas de la base de esta disciplina y de la especialidad.",payment_required:"El pago todavía no fue confirmado por el proveedor.",bank_unavailable:"El banco requiere revisión académica.",exam_not_passed:"Se requiere aprobar el examen teórico.",practical_not_passed:"Se requiere una evaluación práctica aprobada.",already_certified:"Ya existe una certificación para este expediente o una vigente para esta especialidad.",reference_required:"Registrá la referencia académica de la pregunta.",invalid_answers:"Completá todas las respuestas.",credential_must_be_revoked_first:"La credencial debe revisarse y revocarse antes de cambiar el expediente.",lead_limit:"Ya enviaste solicitudes hoy. Intentá más tarde.",approval_required:"Registrá un fundamento de al menos 10 caracteres."};return Object.entries(map).find(([k])=>msg.includes(k))?.[1]||"No se pudo completar la operación. Revisá la conexión, el estado del expediente y los permisos."}

let catalogRows=[], release={intake_open:false,commercial_open:false};
async function loadDisciplineCatalog(){
 const controls=requireOk(await db.from("regisa_release_controls").select("intake_open,commercial_open").eq("id",1));
 if(!controls[0])throw Error("release_unavailable");
 const rows=requireOk(await db.from("regisa_profile_catalog").select("target,discipline,title,kind,core_target,intake_open").order("discipline").order("title"));
 release=controls[0];
 const intake=release.intake_open===true;
 const count=intake?rows.filter(p=>p.kind==="specialty"&&p.intake_open).length:0;
 $("signup").disabled=!intake;
 $("lead-submit").disabled=!intake;
 $("lead-form").hidden=!intake;
 if($("lead-hint"))$("lead-hint").textContent=intake?"Presentá la propuesta sin datos de alumnos.":"Recepción de propuestas cerrada. Podés consultar la guía para institutos.";
 $("institution-cta").hidden=!intake;
 $("apply-cta").hidden=!count;
 if($("prepare-cta"))$("prepare-cta").hidden=!!count;
 $("catalog-notice").textContent=count?"Perfiles que reciben documentación: "+count+".":"No se reciben nuevas solicitudes de certificación. Podés verificar credenciales y preparar tus antecedentes.";
 $("release-status").textContent=(count?"Admisión documental abierta para los perfiles indicados.":"Admisión documental cerrada.")+(release.commercial_open?" Consultando aranceles…":" Cobros deshabilitados.");
 catalogRows=rows;for(const p of rows)if(p.kind==="specialty")targets[p.target]=p.title;
 const groups=new Map();for(const p of rows.filter(x=>x.kind==="specialty")){if(!groups.has(p.discipline))groups.set(p.discipline,[]);groups.get(p.discipline).push(p)}
 const root=$("discipline-catalog");const fragment=document.createDocumentFragment();const pages={"Administración y gestión":"/disciplina-administracion.html","Criminalística y ciencias forenses":"/disciplina-criminalistica.html","Deportes y actividad física":"/disciplina-deportes.html","Educación y formación":"/disciplina-educacion.html","Oficios y especialidades técnicas":"/disciplina-oficios.html","Salud y emergencias":"/disciplina-salud-emergencias.html","Seguridad y protección civil":"/disciplina-proteccion-civil.html","Tecnología e informática":"/disciplina-tecnologia.html"};
 const tileMap={"Administración y gestión":0,"Criminalística y ciencias forenses":1,"Deportes y actividad física":2,"Educación y formación":3,"Oficios y especialidades técnicas":4,"Salud y emergencias":5,"Seguridad y protección civil":6,"Tecnología e informática":7};
 for(const [name,profiles] of groups){const open=profiles.some(p=>release.intake_open&&p.intake_open);const item=node("article",undefined,"area"+(open?" available":""));const art=node("div",undefined,"area-art tile-"+(tileMap[name]??0));art.setAttribute("aria-hidden","true");const body=node("div",undefined,"area-body");body.append(node("h3",name));const ul=node("ul");for(const p of profiles)ul.append(node("li",p.title+(intake?(p.intake_open?" · Recibe solicitudes":" · En preparación"):"")));body.append(ul);if(release.intake_open){body.append(node("span",open?"Recepción documental":"En planificación","status"));}if(open){const a=node("a","Consultar proceso →");a.href="#certificarme";body.append(a)}if(Object.hasOwn(pages,name)){const link=node("a",profiles.length>1?"Ver perfiles →":"Ver perfil →");link.href=pages[name];body.append(link)}item.append(art,body);fragment.append(item)}if(groups.size)root.replaceChildren(fragment);
 const sel=$("target");sel.replaceChildren();const placeholder=node("option","Seleccioná un perfil");placeholder.value="";placeholder.disabled=true;placeholder.selected=true;sel.append(placeholder);for(const [name,list] of groups){const group=node("optgroup");group.label=name;for(const p of list.filter(x=>release.intake_open&&x.intake_open)){const opt=node("option",p.title);opt.value=p.target;group.append(opt)}if(group.children.length)sel.append(group)}sel.disabled=sel.options.length<=1;$("create-draft").disabled=sel.disabled;
}
let catalogReady=false;
let catalogPromise=loadDisciplineCatalog().then(()=>{catalogReady=true}).catch(()=>{
 release={intake_open:false,commercial_open:false};
 for(const id of ["signup","lead-submit","create-draft","target"])$(id).disabled=true;
 for(const id of ["apply-cta","institution-cta","lead-form"])$(id).hidden=true;
 if($("prepare-cta"))$("prepare-cta").hidden=false;
 if($("lead-hint"))$("lead-hint").textContent="No se pudo verificar la apertura.";
 $("release-status").textContent="Disponibilidad sin confirmar. Volvé a cargar la página antes de enviar documentos o pagar.";
 $("catalog-notice").textContent="No pudimos confirmar la disponibilidad. Volvé a cargar la página antes de iniciar una solicitud."});

function directory(rows){
 const aliases={therapeutic_companion:"AT acompañante terapeutica",home_caregiver:"cuidadora domiciliaria cuidados domiciliarios",emergency_radio:"radio operador operadora de emergencias despacho radioperadora",sports_paramedic:"paramedica deportiva deporte deportes",tactical_medicine:"tccc tecc medicina tactica",emergency_technician:"TEM tecnico emergencias medicas",nursing_assistant:"enfermero enfermera auxiliar enfermeria",cpr_instructor:"instructora reanimacion cardiopulmonar desfibrilador",sports_trainer:"entrenadora deportiva",paramedic:"paramedica profesional",prehospital_basic:"aph basica",advanced:"aph avanzada"};
 const guides={therapeutic_companion:"registro-acompanante-terapeutico",home_caregiver:"registro-cuidador-domiciliario",paramedic:"matricula-paramedico-tem",emergency_technician:"matricula-paramedico-tem",cpr_instructor:"instructores-rcp",first_aid_instructor:"instructor-primeros-auxilios",pharmacy_assistant:"auxiliar-farmacia-matricula",forensic_expert:"inscripcion-perito-judicial",safety_technician:"tecnico-seguridad-higiene",sports_trainer:"credencial-entrenador-deportivo"};
 const root=$("program-catalog"),areas=new Map(),prices=new Map(rows.map(r=>[r.target,r]));
 for(const p of catalogRows.filter(p=>p.kind==="specialty")){
  if(!areas.has(p.discipline))areas.set(p.discipline,[]);
  areas.get(p.discipline).push(p);
 }
 if(!areas.size){root.textContent="No se pudo confirmar el listado. Volvé a cargar la página.";return}
 const list=[],select=$("suggest-area"),original=select.value;select.replaceChildren(node("option","Otra área"));
 for(const [area,items] of areas){
  const section=node("details",undefined,"registry-area"),summary=node("summary");
  section.dataset.area=area;
  select.append(node("option",area));
  summary.append(node("span",area),node("small",items.length===1?"1 perfil":items.length+" perfiles","area-number"));section.append(summary);
  for(const p of items.sort((a,b)=>a.title.localeCompare(b.title,"es"))){
   const price=prices.get(p.target),active=p.intake_open&&release.intake_open;
   const row=node("details",undefined,"profile-row"),head=node("summary");
   row.dataset.search=p.title+" "+(aliases[p.target]||"");
   head.append(node("span",p.title.replace(/ · certificación institucional/i,"")),node("small",active?(price?.enabled&&release.commercial_open?"Evaluación disponible":"Admisión gratuita"):"Admisión cerrada",active?"admitting":"pending"));
   row.append(head);
   if(active){
    if(price&&!price.enabled)row.append(node("p","Podés presentar antecedentes sin costo. Todavía no hay fecha de evaluación ni se aceptan pagos."));
    if(price&&release.commercial_open)row.append(node("p","Evaluación: "+pesos(price.price_cents)+" · Renovación: "+pesos(price.renewal_cents)));
    else row.append(node("p","Recepción documental. Arancel no disponible."));
    row.append(node("p","La certificación privada requiere admisión, evaluación y dictamen. No reemplaza la matrícula profesional."));
    const terms=node("a","Requisitos y proceso");terms.href="#certificarme";row.append(terms);
    const apply=node("a","Solicitar este perfil →","button");apply.href="#nueva";apply.dataset.profile=p.target;row.append(apply);
   }else{
    row.append(node("p","Este perfil aún no recibe expedientes ni pagos."));
    const interest=node("button","Me interesa este perfil","button secondary");interest.type="button";interest.dataset.interest=p.title;interest.dataset.area=area;row.append(interest);
   }
   if(Object.hasOwn(guides,p.target)){const a=node("a","Consultar guía de la actividad");a.href="/"+guides[p.target]+".html";row.append(a)}
   section.append(row);
  }
  list.push(section);
 }
 select.value=original;if(!select.value)select.selectedIndex=0;
 root.replaceChildren(...list);
}
if($("suggest-form")){
 $("suggest-form").onsubmit=e=>{
  e.preventDefault();
  const profession=$("occupation").value.trim(),area=$("suggest-area").value,status=$("suggest-status");
  if(profession.length<2){status.textContent="Escribí al menos dos caracteres.";return}
  if(!user){status.textContent="Ingresá para enviar la propuesta. Después volvé a Perfiles y confirmá el envío."; $("suggest-login").hidden=false;return}
  const actor=user.id;
  run($("send-occupation"),async()=>{
   const r=await db.from("regisa_profile_requests").insert({profession,area});
   if(user?.id!==actor)return;
   status.textContent=r.error?(r.error.code==="23505"?"Ya habías propuesto esta actividad en el área elegida.":"No se pudo enviar. Revisá la actividad e intentá nuevamente."):"Propuesta recibida para revisión. No se generó un expediente ni un cobro.";
   if(!r.error)$("suggest-form").reset();
  })
 };
}
async function refreshPublicCatalog(){await catalogPromise;if(!release.commercial_open){if($("suggest-form"))return directory([]);$("program-catalog").replaceChildren(node("p",catalogReady?"Consultá la disponibilidad en cada disciplina.":"No se pudo consultar el catálogo. Volvé a cargar la página."));return}const rows=requireOk(await db.from("regisa_programs").select("target,title,price_cents,renewal_cents,enabled").order("price_cents"));$("release-status").textContent=$("release-status").textContent.replace("Consultando aranceles…",rows.some(p=>p.enabled)?"Aranceles publicados por programa.":"Sin programas habilitados para cobro.");if($("suggest-form"))return directory(rows);$("program-catalog").replaceChildren(...(rows.some(p=>p.enabled)?rows.filter(p=>p.enabled).map(p=>{const item=node("article",undefined,"program");item.append(node("h3",p.title),node("strong",pesos(p.price_cents)),node("p","Renovación elegible: "+pesos(p.renewal_cents),"fine"),node("p","Incluye evaluación y credencial si se aprueban las instancias requeridas.","fine"));return item}):[node("p","Sin cobros disponibles. Los perfiles con recepción documental permiten iniciar un expediente sin pagar.","fine")]))}
refreshPublicCatalog().catch(()=>{$("release-status").textContent=$("release-status").textContent.replace("Consultando aranceles…","No se pudieron confirmar los aranceles.");if($("suggest-form"))directory([]);else $("program-catalog").textContent="Catálogo no disponible temporalmente."});
async function commercialState(id){const [o,t,p,c]=await Promise.all([db.from("regisa_orders").select("id,status,amount_cents,expires_at,payment_id").eq("application_id",id).order("created_at",{ascending:false}),db.from("regisa_attempts").select("status,score,deadline,retry_no,retry_authorized_at,order_id").eq("application_id",id).order("started_at",{ascending:false}),db.from("regisa_practical").select("result,evidence,criteria").eq("application_id",id).maybeSingle(),db.from("regisa_credentials").select("code,revoked_at,expires_at").eq("application_id",id).eq("kind","competency").maybeSingle()]);return {orders:requireOk(o),attempts:requireOk(t),practical:requireOk(p),credential:requireOk(c)}}
async function decorateApplicant(card,a){
 const s=await commercialState(a.id);if(!user||!card.isConnected)return;
 const box=node("section",undefined,"commercial-box");box.append(node("h4","Evaluación y certificación"));
 const order=s.orders.find(o=>o.status==="paid")||s.orders.find(o=>o.status==="review")||s.orders.find(o=>["creating","checkout"].includes(o.status)&&new Date(o.expires_at)>new Date());
 const attempt=s.attempts.find(t=>t.order_id===order?.id);
 const tag=card.closest(".folder")?.querySelector(".tag");
 if(tag)tag.textContent=s.credential?(s.credential.revoked_at?"Credencial revocada":"Credencial emitida"):order?.status==="paid"?(attempt?.status==="passed"?"Teoría aprobada":"Pago confirmado"):order?.status==="review"?"Pago en revisión":"Admisible para evaluación";
 if(s.credential){box.append(node("p","Certificación emitida. Consultá Mis certificaciones."));card.append(box);return}
 if(order?.status==="review"){box.append(node("p","Pago en revisión. La evaluación queda bloqueada hasta resolverlo."));card.append(box);return}
 if(order?.status==="paid"){
  box.append(node("p","Pago confirmado · "+pesos(order.amount_cents),"state"));
  if(attempt&&attempt.status==="passed"){box.append(node("p","Examen teórico aprobado: "+attempt.score+"%."),node("p",s.practical?.result==="passed"?"Evaluación práctica aprobada. Pendiente de emisión autorizada.":s.practical?.result==="failed"?"Evaluación práctica no aprobada. Consultá al equipo.":"Pendiente de rendir la evaluación práctica. El equipo coordinará fecha y condiciones."))}
  else if(attempt?.retry_authorized_at&&attempt.retry_no===0)box.append(node("p","Tenés un recuperatorio autorizado en esta orden. El tiempo comienza al iniciar."),button("Iniciar recuperatorio",()=>beginExam(box,a)));
  else if(attempt&&["failed","expired"].includes(attempt.status)){box.append(node("p",attempt.status==="failed"?"Resultado no aprobado ("+attempt.score+"%).":"Se agotó el plazo del examen."),node("p","Solicitá la revisión de tu resultado. El recuperatorio requiere autorización y solo se admite una vez por orden.","fine"))}
  else box.append(button(attempt?"Continuar examen":"Rendir examen teórico",()=>beginExam(box,a)));
 }else if(order){const terms=node("a","Consultar cancelaciones y reintegros");terms.href="./reglamento.html#cancelaciones";terms.target="_blank";terms.rel="noopener";box.append(node("p","Arancel de evaluación: "+pesos(order.amount_cents)),node("p",refundNotice(order.amount_cents)),terms,node("p","Pagar no garantiza aprobar. El pago se confirma únicamente con Mercado Pago.","fine"),button("Continuar a Mercado Pago · "+pesos(order.amount_cents),async()=>{const r=requireOk(await db.functions.invoke("regisa-checkout",{body:{action:"checkout",order_id:order.id,amount_cents:order.amount_cents,confirmation:"CONTINUAR A MERCADO PAGO",return_portal:"independent"}}));const href=new URL(r.checkout_url);if(href.protocol!=="https:"||!["www.mercadopago.com.ar","mercadopago.com.ar","www.mercadopago.com","mercadopago.com"].includes(href.hostname))throw Error("url");location.assign(href.href)}),button("Actualizar estado de pago",reload,true))}
 else {const program=requireOk(await db.from("regisa_programs").select("target,enabled").eq("target",a.target).eq("enabled",true).maybeSingle());if(program)box.append(button("Consultar arancel y preparar pago",async()=>{await rpcCommercial("order",{application_id:a.id});await reload()}));else box.append(node("p","Admisión sin cargo. Aún no hay fecha de evaluación ni pago disponible.","fine"))}
 card.append(box)
}
async function beginExam(box,a){
 const r=await rpcCommercial("start",{application_id:a.id});
 if(r.attempt.status!=="in_progress"){await reload();return}
 const exam=node("form",undefined,"exam");exam.append(node("h3","Examen teórico"),node("p","Entrega hasta "+new Date(r.attempt.deadline).toLocaleString("es-AR")+". Una vez enviado, no podrá editarse."));
 const key="regisa-attempt-"+r.attempt.id;let saved={};try{saved=JSON.parse(sessionStorage.getItem(key)||"{}")}catch{}
 for(const q of r.questions){const group=node("fieldset",undefined,"exam-question");group.append(node("legend",q.position+". "+q.prompt));q.options.forEach((option,i)=>{const label=node("label",undefined,"check");const input=node("input");input.type="radio";input.name="q"+q.position;input.value=String(i);input.required=true;input.checked=saved[q.position]===i;input.onchange=()=>{saved[q.position]=i;try{sessionStorage.setItem(key,JSON.stringify(saved))}catch{}};label.append(input,node("span",option));group.append(label)});exam.append(group)}
 const submit=node("button","Entregar examen","button");submit.type="submit";exam.append(submit);
 exam.onsubmit=e=>{e.preventDefault();run(submit,async()=>{if(!confirm("¿Confirmás la entrega definitiva del examen?"))return;const fd=new FormData(exam);const answers=r.questions.map(q=>Number(fd.get("q"+q.position)));const result=await rpcCommercial("submit",{application_id:a.id,attempt_id:r.attempt.id,answers});try{sessionStorage.removeItem(key)}catch{}showStatus(result.status==="expired"?"Se agotó el tiempo.":"Resultado registrado: "+result.score+"%.");await reload()})};
 box.replaceChildren(exam);
}
const observedTasks={
 
 "rg_administrativo_de_facturacion_medica": "Concilia prestaciones con autorizaciones.",
 "rg_analista_de_gestion_de_calidad": "Documenta una desviación y su control correctivo.",
 "rg_asistente_contable": "Concilia un extracto con el libro banco.",
 "rg_asistente_de_comercio_exterior": "Coteja factura y lista de empaque.",
 "rg_asistente_de_compras_y_abastecimiento": "Compara ofertas y justifica la compra.",
 "rg_asistente_de_recursos_humanos": "Revisa un legajo ficticio preservando privacidad.",
 "rg_auxiliar_administrativo": "Registra y deriva un trámite.",
 "rg_coordinador_de_logistica": "Reprograma entregas ante una demora.",
 "rg_coordinador_de_proyectos": "Actualiza dependencias de un cronograma.",
 "rg_encargado_de_deposito_e_inventarios": "Concilia inventario físico y sistema.",
 "administrative_management": "Organiza un circuito de autorizaciones.",
 "rg_gestor_de_cobranzas": "Reconcilia pagos y registra un acuerdo.",
 "rg_gestor_documental_y_de_archivo": "Clasifica y recupera documentos restringidos.",
 "rg_liquidador_de_sueldos_y_jornales": "Calcula una liquidación de prueba.",
 "rg_recepcionista": "Resuelve un conflicto de turnos.",
 "rg_secretariado_ejecutivo": "Redacta un acta con responsables y plazos.",
 "rg_auxiliar_de_laboratorio_forense": "Verifica rotulado de muestras simuladas.",
 "forensic_assistant": "Documenta una transferencia de custodia.",
 "technical_forensics": "Distingue observación e hipótesis en una escena.",
 "rg_especialista_en_reconstruccion_de_hechos": "Reconstruye una secuencia y sus incertidumbres.",
 "rg_fotografo_forense": "Entrega una serie fotográfica con escala e índice.",
 "rg_perito_en_accidentologia_vial": "Contrasta croquis y fotografías viales.",
 "rg_perito_en_balistica_forense": "Describe indicios balísticos de práctica sin atribuciones infundadas.",
 "rg_perito_en_caligrafia": "Compara rasgos gráficos de muestras didácticas.",
 "forensic_expert": "Integra indicios en un informe fundamentado.",
 "rg_perito_en_documentologia": "Identifica inconsistencias documentales.",
 "rg_perito_en_identificacion_de_huellas_dactilares": "Evalúa calidad de una impresión dactilar.",
 "rg_perito_en_informatica_forense": "Registra procedencia e integridad de una copia de práctica.",
 "rg_perito_en_investigacion_de_incendios": "Contrasta hipótesis con registros de un incendio simulado.",
 "rg_perito_en_papiloscopia": "Clasifica impresiones palmares de muestra.",
 "rg_tecnico_en_analisis_forense_de_audio_y_video": "Documenta marcas temporales de una grabación.",
 "rg_tecnico_en_levantamiento_y_registro_de_indicios": "Registra ubicación y entrega de indicios ficticios.",
 "physical_activity": "Distribuye grupos y cargas por nivel.",
 "rg_coordinador_de_recreacion_deportiva": "Organiza una actividad inclusiva.",
 "rg_entrenador_de_atletismo": "Planifica una progresión de carrera.",
 "rg_entrenador_de_basquet": "Corrige errores en un ejercicio de pases.",
 "rg_entrenador_de_futbol": "Coordina una práctica de posesión.",
 "rg_entrenador_de_voley": "Demuestra una progresión de recepción.",
 "sports_trainer": "Ajusta una sesión al rendimiento observado.",
 "rg_entrenador_personal": "Adapta un plan a restricciones individuales.",
 "rg_instructor_de_baile_y_ritmos": "Enseña una secuencia con variantes rítmicas.",
 "rg_instructor_de_ciclismo_indoor": "Verifica ajustes de bicicleta y guía cambios de ritmo.",
 "rg_instructor_de_entrenamiento_funcional": "Adapta un circuito por nivel.",
 "rg_instructor_de_musculacion": "Corrige la postura en un ejercicio sin carga.",
 "rg_instructor_de_natacion": "Planifica supervisión de un grupo en piscina simulada.",
 "rg_instructor_de_pilates": "Demuestra variantes de un ejercicio de suelo.",
 "rg_instructor_de_yoga": "Guía una secuencia adaptada de posturas.",
 "rg_preparador_fisico": "Justifica la distribución de carga semanal.",
 "rg_administrador_de_campus_virtual": "Configura un aula y valida permisos.",
 "rg_asistente_de_nivel_inicial": "Organiza una rutina de sala simulada.",
 "rg_auxiliar_docente": "Adapta material a una consigna docente.",
 "rg_capacitador_laboral": "Evalúa una tarea con lista de cotejo.",
 "rg_coordinador_academico": "Resuelve cruces de horarios.",
 "rg_disenador_instruccional": "Alinea objetivos y evaluación.",
 "rg_facilitador_de_talleres": "Facilita una dinámica grupal.",
 "training_instruction": "Presenta una microclase y verifica el aprendizaje.",
 "rg_instructor_de_evacuacion_y_emergencias": "Conduce un simulacro con recuento.",
 "rg_instructor_de_formacion_profesional": "Demuestra y evalúa una tarea de taller.",
 "first_aid_instructor": "Organiza una estación de primeros auxilios.",
 "cpr_instructor": "Evalúa una práctica con maniquí y DEA de entrenamiento.",
 "rg_instructor_de_simulacion_clinica": "Conduce la devolución de una simulación.",
 "rg_instructor_de_soporte_vital_basico": "Evalúa coordinación en un ejercicio de SVB.",
 "rg_preceptor": "Registra inasistencias ficticias y su seguimiento.",
 "rg_tutor_virtual": "Responde una consulta y documenta el seguimiento virtual.",
 "rg_albanil": "Verifica nivel en una maqueta.",
 "rg_carpintero": "Controla medidas de una pieza según plano.",
 "rg_cerrajero": "Verifica autorización y funcionamiento de un cierre en banco.",
 "technical_trades": "Documenta una orden de trabajo.",
 "rg_electricista_domiciliario": "Interpreta un circuito desenergizado.",
 "rg_electricista_industrial": "Identifica protecciones en un plano industrial.",
 "rg_gasista": "Detecta desvíos en una maqueta sin suministro.",
 "rg_instalador_de_paneles_solares": "Revisa un esquema solar desenergizado.",
 "rg_mecanico_automotor": "Documenta un diagnóstico automotor.",
 "rg_mecanico_de_motos": "Inspecciona una moto detenida.",
 "rg_pintor_de_obra": "Evalúa una superficie y propone una terminación.",
 "rg_plomero_e_instalador_sanitario": "Identifica una pérdida simulada.",
 "rg_soldador": "Inspecciona una probeta terminada.",
 "rg_tecnico_en_mantenimiento_industrial": "Planifica una intervención con bloqueo simulado.",
 "rg_tecnico_en_refrigeracion_y_aire_acondicionado": "Contrasta mediciones con parámetros del fabricante.",
 "rg_tornero_y_operador_cnc": "Simula un mecanizado y comprueba tolerancias.",
 "therapeutic_companion": "Documenta observaciones para el equipo terapéutico.",
 "nursing_assistant": "Simula un pase de cuidados al responsable.",
 "pharmacy_assistant": "Deriva un desvío de stock al farmacéutico.",
 "rg_camillero_hospitalario": "Coordina un traslado con maniquí.",
 "rg_conductor_de_ambulancia": "Verifica el móvil antes de salir.",
 "home_caregiver": "Identifica riesgos domiciliarios y comunica cambios.",
 "tactical_medicine": "Identifica límites de intervención en una simulación.",
 "sports_paramedic": "Coordina una derivación en un evento deportivo simulado.",
 "emergency_radio": "Registra un aviso y confirma ubicación y recursos.",
 "rg_socorrista_en_eventos": "Organiza el relevo en un evento simulado.",
 "emergency_technician": "Comunica un pase estructurado de un caso simulado.",
 "rg_bombero_voluntario": "Verifica equipamiento y reporta novedades al mando.",
 "rg_brigadista_forestal": "Identifica riesgos en un mapa de ejercicio.",
 "rg_brigadista_industrial": "Interpreta una alarma y coordina el aviso.",
 "civil_protection": "Prioriza recursos ante una contingencia simulada.",
 "rg_coordinador_de_evacuacion": "Organiza recorridos y recuento.",
 "rg_guardaparque": "Documenta un incidente de visitantes.",
 "rg_guardavidas": "Identifica riesgos acuáticos en simulación.",
 "rg_guardia_ambiental": "Registra una incidencia ambiental.",
 "rg_operador_de_defensa_civil": "Clasifica reportes de un temporal.",
 "rg_operador_de_monitoreo_y_videovigilancia": "Registra una alerta preservando privacidad.",
 "risk_prevention": "Justifica prioridades en una matriz de riesgos.",
 "rg_rescatista_en_altura": "Identifica motivos para suspender un rescate simulado.",
 "rg_rescatista_en_espacios_confinados": "Detecta condiciones que impiden el ingreso en un ejercicio.",
 "rg_rescatista_urbano": "Clasifica peligros en una maqueta urbana.",
 "safety_technician": "Propone controles para un puesto de trabajo.",
 "rg_vigilador_de_seguridad_privada": "Documenta un control de acceso simulado.",
 "rg_administrador_de_bases_de_datos": "Restaura una copia de prueba y valida consistencia.",
 "rg_administrador_de_redes": "Diagnostica conectividad en laboratorio.",
 "rg_administrador_de_sistemas": "Verifica permisos y recuperación del servicio.",
 "rg_analista_de_ciberseguridad": "Clasifica y escala una alerta defensiva.",
 "rg_analista_de_datos": "Depura datos ficticios y explica un indicador.",
 "rg_analista_de_pruebas_de_software": "Reproduce un defecto y diseña una prueba de regresión.",
 "digital_tools": "Organiza archivos y restringe acceso.",
 "rg_desarrollador_de_aplicaciones_moviles": "Demuestra manejo de desconexión en una app.",
 "rg_desarrollador_web": "Valida un formulario accesible.",
 "rg_disenador_de_interfaces_y_experiencia_de_usuario": "Prueba un flujo y documenta una mejora.",
 "rg_especialista_en_computacion_en_la_nube": "Estima consumo y verifica permisos de un servicio.",
 "rg_operador_de_mesa_de_ayuda_y_soporte_tecnico": "Clasifica un ticket y verifica su resolución.",
 "rg_programador_de_software": "Implementa una función y prueba casos límite.",
 "rg_tecnico_en_fibra_optica": "Interpreta mediciones de pérdida óptica.",
 "rg_tecnico_en_reparacion_de_celulares": "Documenta diagnóstico y protección de datos de un equipo móvil.",
 "rg_tecnico_en_reparacion_de_computadoras": "Diagnostica una falla de arranque en una PC."
,
 first_responder:"Comunica ubicación, riesgos y necesidad de ayuda en un aviso simulado.",
 prehospital_basic:"Prepara el traslado simulado y entrega la información al equipo receptor.",
 paramedic:"Justifica prioridades y comunica cambios durante la reevaluación del caso simulado.",
 advanced:"Coordina la respuesta del equipo ante deterioro simulado y verifica las intervenciones.",
 management:"Distribuye funciones, verifica la comprensión y conduce la devolución del ejercicio."
};
function rubric(target){
 return ["Verifica identidad, entorno y seguridad antes de actuar.","Respeta el protocolo aprobado y los límites de su función.",observedTasks[target],"Comunica y registra el resultado y los pendientes."];
}
async function decorateReviewer(card,a){
 const s=await commercialState(a.id);if(!user||!staff||!card.isConnected)return;
 const box=node("section",undefined,"commercial-box");box.append(node("h4","Evaluación y emisión"));
 const order=s.orders.find(o=>o.status==="paid")||s.orders[0],attempt=s.attempts.find(t=>t.order_id===order?.id);
 box.append(node("p","Orden: "+(order?.status||"sin orden")+" · "+(order?pesos(order.amount_cents):"—")));
 if(attempt)box.append(node("p","Examen: "+attempt.status+(attempt.score!=null?" · "+attempt.score+"%":"")));
 if(s.practical)box.append(node("p","Práctica: "+s.practical.result+" · "+s.practical.evidence));
 if(s.credential){box.append(node("p",s.credential.revoked_at?"Credencial revocada":"Credencial emitida · "+s.credential.code));if(admin&&!s.credential.revoked_at){const note=node("textarea");note.placeholder="Fundamento de revocación";box.append(note,button("Revocar credencial",async()=>{if(!confirm("¿Revocar esta credencial? El estado será visible en la consulta pública."))return;await rpcCommercial("revoke",{application_id:a.id,note:note.value});await reloadAdmin()},true))}}
 else if(order?.status==="paid"&&["failed","expired"].includes(attempt?.status)&&attempt.retry_no===0){
  if(attempt.retry_authorized_at)box.append(node("p","Recuperatorio autorizado."));
  else if(admin){
   const reason=node("textarea");reason.maxLength=1500;reason.placeholder="Fundamento de la autorización";
   box.append(reason,button("Autorizar recuperatorio",async()=>{
    if(reason.value.trim().length<10)return showStatus("Escribí al menos 10 caracteres de fundamento.");
    if(!confirm("¿Autorizar el único recuperatorio de esta orden sin otro cobro?"))return;
    await rpcCommercial("authorize_retry",{application_id:a.id,note:reason.value.trim()});await reloadAdmin();
   }));
  }
 }
 else if(order?.status==="paid"&&attempt?.status==="passed"&&Object.hasOwn(observedTasks,a.target)){
  box.append(node("h4","Práctica supervisada · R1"),node("p","Evaluá los cuatro criterios. Un incumplimiento impide aprobar."));
  box.append(node("p","Usá un caso simulado y el protocolo de la especialidad. Registrá el producto o la conducta que observaste, las omisiones y la justificación de cada criterio.","fine"));
  const fields=rubric(a.target).map((criterion,i)=>{
   const label=node("label",criterion);
   const input=chooseDocs({"":"Sin evaluar",passed:"Cumple",failed:"No cumple"});
   if(s.practical?.criteria)label.append(node("small",s.practical.criteria[i]==="passed"?" · Anterior: cumple":" · Anterior: no cumple"));
   label.append(input);box.append(label);return input;
  });
  const evidence=node("textarea");evidence.placeholder="Fecha, acta, protocolo aplicado y desempeño observado. Omití datos de pacientes.";evidence.maxLength=3000;
  box.append(evidence,button("Registrar evaluación práctica",async()=>{
   const criteria=fields.map(f=>f.value);
   if(criteria.includes("")||evidence.value.trim().length<10)return showStatus("Completá todos los criterios y fundamentá el resultado.");
   if(!confirm(criteria.includes("failed")?"¿Registrar práctica no aprobada?":"¿Registrar práctica aprobada en los cuatro criterios?"))return;
   await rpcCommercial("practical",{application_id:a.id,criteria,evidence:evidence.value.trim()});await reloadAdmin();
  }));
  if(admin&&s.practical?.result==="passed"){const final=node("textarea");final.placeholder="Fundamento y acta de aprobación final";box.append(final,button("Emitir credencial REGISA",async()=>{if(final.value.trim().length<10||!confirm("¿Confirmás la emisión de una certificación privada de competencias?"))return;await rpcCommercial("issue",{application_id:a.id,note:final.value});showStatus("Credencial emitida.");await reloadAdmin()}))}
 }
 card.append(box);
}
function field(label,value,type="text"){const wrap=node("label",label);const input=node("input");input.type=type;input.value=value??"";wrap.append(input);return [wrap,input]}
function checked(label,value){const wrap=node("label",undefined,"check");const input=node("input");input.type="checkbox";input.checked=!!value;wrap.append(input,node("span",label));return [wrap,input]}
function pendingActivation(p,controls,profiles){
 const common=Math.max(0,Math.floor(p.question_count/2)-(p.approved_questions-p.specialty_questions));
 const specific=Math.max(0,Math.ceil(p.question_count/2)-p.specialty_questions);
 const reasons=[];
 if(!controls.commercial_open)reasons.push("La apertura comercial general está cerrada. Verificar PayHub no activa los cobros.");
 if(!profiles.some(x=>x.target===p.target&&x.kind==="specialty"&&x.intake_open))reasons.push("La admisión de este perfil está cerrada.");
 if(common||specific)reasons.push("Falta aprobar "+[common&&common+" comunes",specific&&specific+" específicas"].filter(Boolean).join(" y ")+".");
 return {common,specific,reasons};
}
async function manageCatalog(){
 if(!admin)return;await catalogPromise;const sessionGen=generation;
 const [data,controls,profiles]=await Promise.all([rpcCommercial("admin_catalog"),db.from("regisa_release_controls").select("intake_open,commercial_open").eq("id",1).single(),db.from("regisa_profile_catalog").select("target,kind,intake_open")]);
 if(!admin||sessionGen!==generation)return;
 const latestProfiles=requireOk(profiles);release=requireOk(controls);
 const root=$("commercial-catalog");
 const lastProfile=root.querySelector(".programs > select")?.value;
 let page=Number(root.dataset.examPage||0);
 const previous=Array.from(root.querySelectorAll(".desk-exams > select"),el=>el.value);
 root.replaceChildren();
 const info=node("article",undefined,"record");
 info.append(node("h4","Estado operativo"));
 if(catalogReady){
   const configured=catalogRows.filter(p=>p.kind==="specialty"&&p.intake_open).length;
   const enabled=data.programs.filter(p=>p.enabled).length;
   info.append(node("p","Perfiles configurados para admisión: "+configured+". Con recepción abierta: "+(release.intake_open?configured:0)+"."),
    node("p","Programas habilitados: "+enabled+" de "+data.programs.length+". Cobros generales: "+(release.commercial_open?"habilitados":"cerrados")+"."),
    node("p","Los controles generales limitan la disponibilidad de cada perfil. Recargá la página para consultar cambios.","fine"));
 }else info.append(node("p","No se pudo confirmar la disponibilidad. Recargá antes de realizar cambios."));
 const review=node("details",undefined,"record");
 review.append(node("summary","Condiciones de evaluación y reintegros"),
 node("p","Revisá periódicamente los criterios, el aviso de privacidad y los aranceles. Verificá la conciliación de cada pago y devolución."),
 node("h4","Práctica supervisada R1"),
 ...rubric("paramedic").map((v,i)=>node("p",(i+1)+". "+(i===2?"Tarea específica indicada en cada perfil.":v))),
 node("p","Requiere cuatro criterios cumplidos, acta y dictamen final. Un recuperatorio teórico por orden, previa autorización fundada tras vencimiento o desaprobación."),
 node("h4","Cancelaciones y reintegros"),
 node("p","Comunicar por el mismo medio el código de solicitud dentro de las 24 horas de recibida. Registrar fecha, decisión y comprobante. Devolver el total por arrepentimiento legal, duplicados, incumplimiento o suspensión de REGISA."),
 node("p","Antes del inicio y fuera del derecho de arrepentimiento, ofrecer cambio de fecha sin cargo o reintegro. Revisar manualmente los gastos justificados. El tope es el 20 % del monto pagado. No descontar automáticamente. Consultar el reglamento, apartado 8."));
 info.classList.add("desk-pay");review.classList.add("desk-pay");root.append(info,review);
 const programmes=node("div",undefined,"programs");
 const picker=node("select"),cards=new Map();picker.setAttribute("aria-label","Elegir perfil para gestionar aranceles");
 for(const [area,profiles] of Object.entries(catalogRows.filter(x=>x.kind==="specialty").reduce((r,p)=>{(r[p.discipline]??=[]).push(p);return r},{}))){
 const g=node("optgroup");g.label=area;for(const x of profiles){const p=data.programs.find(y=>y.target===x.target);if(!p)continue;const opt=node("option",p.title+(p.enabled?" · Cobro activo":" · Solo admisión"));opt.value=x.target;g.append(opt)}picker.append(g)}
 programmes.append(picker);
 for(const p of data.programs){const card=node("article",undefined,"record");card.append(node("h4",p.title),node("p","Aprobadas · Comunes "+(p.approved_questions-p.specialty_questions)+"/"+Math.floor(p.question_count/2)+" requeridas · Específicas "+p.specialty_questions+"/"+Math.ceil(p.question_count/2)+" requeridas","fine"),node("p",p.question_count+" preguntas · "+p.duration_minutes+" min · "+p.passing_percent+"% · "+p.validity_months+" meses"),node("p","Práctica R1 · "+observedTasks[p.target],"fine"));const [priceWrap,price]=field("Arancel (ARS)",p.price_cents/100,"number"),[renewWrap,renew]=field("Renovación (ARS)",p.renewal_cents/100,"number"),[enabledWrap,enabled]=checked("Habilitar evaluación y cobro",p.enabled);const {common,specific,reasons}=pendingActivation(p,release,latestProfiles);
  price.min=100;renew.min=100;
  const help=node("div");help.id="activation-"+p.target;help.setAttribute("role","status");
  enabled.setAttribute("aria-describedby",help.id);
  enabledWrap.style.minHeight="44px";enabledWrap.style.cursor="pointer";
  const hint=node("p",reasons.length&&!p.enabled?"Solo admisión gratuita. Revisá los requisitos para activar el cobro.":"Los cambios se aplican al guardar el perfil.","fine");
  help.append(hint);
  function reviewGroup(target){
   document.querySelector('[data-view="1"]').click();
   filters.value=target;state.value="pending";page=0;draw();
   filters.focus({preventScroll:true});bank.scrollIntoView({block:"start"});
  }
  const steps=node("div");steps.hidden=!reasons.length;
  for(const reason of reasons)steps.append(node("p",reason,"fine"));
  if(common)steps.append(button("Revisar preguntas comunes",()=>reviewGroup(p.core_target),true));
  if(specific)steps.append(button("Revisar específicas",()=>reviewGroup(p.target),true));
  help.append(steps);
  enabled.onchange=()=>{
   if(enabled.checked&&reasons.length){
    enabled.checked=false;steps.hidden=false;
    hint.textContent="Todavía no se puede activar. Podés guardar los aranceles sin cobrar.";
    help.scrollIntoView({block:"nearest"});return;
   }
   hint.textContent=enabled.checked?"Guardá el perfil para confirmar la habilitación.":"Al guardar, este perfil quedará sin cobro.";
  };
  card.append(priceWrap,renewWrap,enabledWrap,help,button(reasons.length&&!p.enabled?"Guardar aranceles":"Guardar perfil",async()=>{if(enabled.checked&&!p.enabled&&!confirm("¿Confirmás que se revisaron el examen, la consigna práctica y los criterios de aprobación de "+p.title+", que hay evaluador disponible y que se puede cobrar el arancel indicado?"))return;await rpcCommercial("save_program",{target:p.target,price_cents:Math.round(Number(price.value)*100),renewal_cents:Math.round(Number(renew.value)*100),enabled:enabled.checked});showStatus("Perfil actualizado.");await manageCatalog();await refreshPublicCatalog()}));card.append(node("p",refundNotice(p.price_cents),"fine"));cards.set(p.target,card)}
 const switchProfile=()=>{const selected=picker.value;programmes.replaceChildren(picker);picker.value=selected;const card=cards.get(picker.value);if(card)programmes.append(card)};picker.onchange=switchProfile;if(cards.has(lastProfile))picker.value=lastProfile;switchProfile();
 programmes.classList.add("desk-pay");const bank=node("div",undefined,"desk-exams");root.append(programmes,bank);bank.append(node("h3","Banco de preguntas"),node("p","Las preguntas de borrador requieren revisión y referencia antes de ser aprobadas. Los examinados nunca reciben las respuestas correctas.","fine"));
 const questionTargets=Object.fromEntries([...catalogRows].sort((a,b)=>a.discipline.localeCompare(b.discipline,"es")||a.kind.localeCompare(b.kind)||a.title.localeCompare(b.title,"es")).map(p=>[p.target,p.discipline+" · "+p.title]));if(!Object.keys(questionTargets).length)throw Error("bank_unavailable");const filters=chooseDocs({all:"Todas",...questionTargets});const list=node("div");const state=chooseDocs({all:"Todos los estados",pending:"Solo borradores",approved:"Solo aprobadas"});const counter=node("p");filters.setAttribute("aria-label","Disciplina o perfil");state.setAttribute("aria-label","Estado de revisión");bank.append(filters,state,counter,list);
 function editQuestion(q){const item=node("details",undefined,"record");item.append(node("summary",(q.approved?"✓ ":"Borrador · ")+(q.prompt||"Nueva pregunta")));const group=chooseDocs(questionTargets);group.value=q.target||"core";const prompt=node("textarea");prompt.value=q.prompt||"";prompt.placeholder="Enunciado";const opts=(q.options||["","","",""]).map((v,i)=>field("Opción "+(i+1),v));const correct=chooseDocs({"0":"Opción 1","1":"Opción 2","2":"Opción 3","3":"Opción 4"});correct.value=String(q.correct??0);const refWrap=node("label","Fuente, protocolo o criterio académico verificable"),ref=node("textarea"),whyWrap=node("label","Fundamento de la respuesta"),why=node("textarea");
 const raw=q.reference||"", provisional=raw.startsWith("Borrador REGISA:"),mark="\nFundamento: ",idx=raw.indexOf(mark);
 ref.value=provisional?"":idx<0?raw:raw.slice(0,idx);
 why.value=idx>=0?raw.slice(idx+mark.length):provisional?raw.split("Criterio interno de revisión. ").pop():"";
 ref.rows=3;why.rows=5;refWrap.append(ref);whyWrap.append(why);
 if(provisional)item.append(node("p","Caso simulado con criterio interno. Revisá su pertinencia y documentá la fuente antes de aprobar.","fine"));const [approvedWrap,approved]=checked("Revisada y aprobada para evaluación",q.approved);item.append(node("label","Perfil"),group,node("label","Pregunta"),prompt,...opts.map(x=>x[0]),node("label","Respuesta correcta"),correct,whyWrap,refWrap,approvedWrap,button("Guardar pregunta",async()=>{if(approved.checked&&(!why.value.trim()&&!q.approved)){showStatus("Agregá el fundamento de la respuesta antes de aprobar.");return}if(approved.checked&&(ref.value.trim().length<5||/^Borrador REGISA:/i.test(ref.value.trim()))){showStatus("Sustituí la referencia provisional por una fuente o protocolo concreto.");return}if(approved.checked&&!confirm("¿Revisaste el enunciado, las alternativas, la respuesta y su fuente para usarla en evaluación?"))return;await rpcCommercial("save_question",{id:q.id,target:group.value,prompt:prompt.value,options:opts.map(x=>x[1].value),correct:Number(correct.value),reference:(ref.value.trim()||"Borrador REGISA: falta validar la fuente.")+(why.value.trim()?mark+why.value.trim():""),approved:approved.checked});showStatus("Pregunta guardada.");await manageCatalog()}));return item}
 const pager=node("div"),next=node("button","Siguiente →","button secondary"),prev=node("button","← Anterior","button secondary"),label=node("p");prev.type=next.type="button";pager.append(label,prev,next);bank.insertBefore(pager,list);prev.onclick=()=>{page--;draw()};next.onclick=()=>{page++;draw()};
 function draw(){
  const selection=data.questions.filter(q=>(filters.value==="all"||q.target===filters.value)&&(state.value==="all"||q.approved===(state.value==="approved")));
  counter.textContent=selection.length+" preguntas · "+selection.filter(q=>!q.approved).length+" pendientes de revisión";
  selection.sort((a,b)=>questionTargets[a.target].localeCompare(questionTargets[b.target],"es")||a.id.localeCompare(b.id));
  const size=15,pages=Math.max(1,Math.ceil(selection.length/size));page=Math.max(0,Math.min(page,pages-1));root.dataset.examPage=String(page);
  pager.hidden=pages===1;prev.disabled=page===0;next.disabled=page===pages-1;label.textContent="Página "+(page+1)+" de "+pages;
  list.replaceChildren(editQuestion({target:filters.value==="all"?"core":filters.value}),...selection.slice(page*size,(page+1)*size).map(editQuestion))
 }if(previous.length===2){filters.value=previous[0];state.value=previous[1];if(!filters.value)filters.value="all";if(!state.value)state.value="all"}
 filters.onchange=state.onchange=()=>{page=0;draw()};draw()
}
if(staffPage){$("load-catalog").onclick=()=>run($("load-catalog"),manageCatalog);}
if(staffPage){$("check-payment").onclick=()=>run($("check-payment"),async()=>{if(!admin)return;const g=generation;if($("payment-result"))$("payment-result").textContent="Consultando PayHub…";const response=await db.functions.invoke("regisa-checkout",{body:{action:"diagnostic"}});if(!admin||g!==generation)return;if(response.error&&$("payment-result"))$("payment-result").textContent="No se pudo verificar la conexión.";const r=requireOk(response);($("payment-result")?msg=>$("payment-result").textContent=msg:showStatus)(r.checkoutReady?"PayHub: comercio verificado y conexión disponible. Aún requiere prueba de pago real.":"PayHub: cobro no disponible. No habilitar perfiles.")});}
$("lead-form").onsubmit=e=>{e.preventDefault();const f=e.currentTarget;run(e.submitter,async()=>{if(!release.intake_open)throw Error("release_closed");await rpcCommercial("lead",Object.fromEntries(new FormData(f)));f.reset();showStatus("Solicitud de cooperación registrada. El equipo se pondrá en contacto.")})};
async function loadProfileRequests(){
 if(!staff||!$("request-list"))return;
 const g=generation,root=$("request-list");
 const result=await db.from("regisa_profile_requests").select("id,profession,area,created_at,status").order("created_at",{ascending:false}).limit(100);
 if(!staff||g!==generation)return;
 if(result.error){root.textContent="No se pudieron consultar las propuestas.";return}
 root.replaceChildren(...result.data.map(x=>{
  const card=node("article",undefined,"record"),state=chooseDocs({new:"Recibida",review:"En revisión",closed:"Cerrada"});
  state.value=x.status;state.setAttribute("aria-label","Estado de "+x.profession);
  card.append(node("h4",x.profession),node("p",x.area+" · "+formatDate(x.created_at)),state,button("Guardar estado",async()=>{
   requireOk(await db.from("regisa_profile_requests").update({status:state.value}).eq("id",x.id).select("id").single());showStatus("Estado actualizado.");
  }));return card;
 }));
 if(!result.data.length)root.textContent="Sin propuestas.";
}
if(staffPage){$("load-leads").onclick=()=>run($("load-leads"),async()=>{if(!staff)return;const sessionGen=generation;await loadProfileRequests();const rows=requireOk(await db.from("regisa_institution_leads").select("*").order("created_at",{ascending:false}).limit(100));if(!staff||sessionGen!==generation)return;$("lead-list").replaceChildren(...(rows.length?rows.map(l=>{const box=node("article",undefined,"record");box.append(node("h4",l.institution),node("p",l.contact_name+" · "+l.email),node("p",l.message));const status=chooseDocs({new:"Nueva",contacted:"Contactada",meeting:"Reunión",closed:"Cerrada"});status.value=l.status;box.append(status,button("Guardar estado",async()=>{await rpcCommercial("lead_state",{id:l.id,status:status.value});showStatus("Estado actualizado.")}));return box}):[node("p","Sin solicitudes.","fine")]))});}
async function showCredential(v){
 const root=$("credential-print");root.replaceChildren();const card=node("article",undefined,"digital-credential");const img=node("img");img.src="./assets/brand-lockup.webp";img.alt="Emblema REGISA";card.append(img,node("p","CERTIFICACIÓN INSTITUCIONAL DE COMPETENCIAS","cred-kicker"),node("h2",v.holder_name||"Titular registrado"),node("h3",v.title),node("p","Emisión: "+formatDate(v.issued_at)+" · Vencimiento: "+formatDate(v.expires_at)),node("p",v.code,"cred-code"));
 const status=requireOk(await db.rpc("regisa_verify_own",{p_code:v.code}));card.append(node("p",statuses[status.status]||"Estado no disponible","state"),node("p","Certificación privada. No sustituye título oficial, matrícula profesional ni autorización de ejercicio. Verificar el código y cotejar identidad.","fine"));const q=node("div",undefined,"cred-qr");card.append(q);root.append(card);$("credential-modal").showModal();await qr(q,v.code)
}
$("print-card").onclick=()=>window.print();$("close-card").onclick=()=>$("credential-modal").close();
if(new URL(location.href).searchParams.has("payment_return"))showStatus("Regresaste de Mercado Pago. Ingresá o actualizá la cuenta; la confirmación depende del proveedor, no de esta pantalla.");

async function mountRegisaIris(){
 const arm=async event_name=>{
  try{const response=await fetch("https://udvpgthitdxtkicenits.supabase.co/rest/v1/rpc/regisa_iris_channel",{method:"POST",headers:{apikey:"sb_publishable_2EBzLcm4zN7BysxQevjqig_-zcda2N_","Content-Type":"application/json"},body:JSON.stringify({event_name}),keepalive:true});
  return response.ok && await response.json()===true}catch{return false}
 };
 if(!$("inicio")||!await arm("status"))return;
 const launcher=document.createElement("button"),panel=document.createElement("dialog");
 launcher.textContent="✦  Consultá a IRIS";
 launcher.style.cssText="position:fixed;right:14px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:999;background:#113656;color:white;border:1px solid #abc5d1;border-radius:32px;padding:12px 18px;font:bold 15px system-ui;box-shadow:0 5px 20px #00183133;cursor:pointer";
 panel.style.cssText="margin:auto;padding:20px;width:min(390px,94vw);max-height:85dvh;overflow:auto;background:white;color:#123452;border:none;border-radius:20px;font:15px/1.5 system-ui";
 panel.setAttribute("aria-label","IRIS de REGISA");
 panel.innerHTML='<style>dialog[data-iris]::backdrop{background:#071f3c77}dialog[data-iris] button,dialog[data-iris] input{background:#edf4f8;color:#113656;padding:9px;border:1px solid #ccdee8;border-radius:10px;margin:3px;font:inherit;cursor:pointer}dialog[data-iris] a{color:#136449;font-weight:bold;display:block;padding:8px 0}</style><button style="float:right" aria-label="Cerrar">×</button><strong>IRIS · REGISA</strong><div aria-live="polite" style="max-height:30dvh;overflow:auto;margin:14px 0"></div><form style="display:flex"><input aria-label="Consulta" placeholder="Ej. precio de enfermería" style="min-width:0;flex:1;font-size:16px" required maxlength="150"><button>Enviar</button></form><section></section><a href="#certificarme">Ver admisión</a><a target="_blank" rel="noopener noreferrer">Continuar por WhatsApp ↗</a><small>No ingreses datos personales. Solo se cuentan interacciones. Vos decidís si enviás el mensaje.</small>';
 panel.dataset.iris="";
 const [close,log,form,options,go,wa]=[panel.querySelector("button"),panel.querySelector("div"),panel.querySelector("form"),panel.querySelector("section"),...panel.querySelectorAll("a")];
 const say=t=>{const line=document.createElement("p");line.textContent=t;log.append(line);log.scrollTop=log.scrollHeight};
 const handoff=subject=>wa.href="https://wa.me/5492213642475?text="+encodeURIComponent("Hola, vengo de REGISA. Quisiera consultar sobre "+subject+".");
 const norm=t=>t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
 function choice(name,fn){let b=document.createElement("button");b.textContent=name;b.onclick=fn;options.append(b)}
 function menu(){options.replaceChildren();for(const label of ["Perfiles y aranceles","Requisitos","Renovación","Instituciones","Verificar"])choice(label,()=>ask(label))}
 async function ask(t,profile){
 say("Vos · "+t);menu();go.href="#certificarme";go.textContent="Ver admisión";handoff("certificaciones");const q=norm(t);
 void arm("question");
 if(/institu|convenio|empresa/.test(q)&&!profile){void arm("institution");handoff("convenios institucionales");go.href="#instituciones";go.textContent="Ver instituciones";return say("Podés solicitar una reunión para evaluar un convenio. Contanos por WhatsApp qué formación ofrece tu institución.")}
 if(/verific|validar/.test(q)&&!profile){go.href="#verificar";go.textContent="Validar credencial";return say("Ingresá el código en el verificador para consultar autenticidad y vigencia. La certificación privada no habilita el ejercicio profesional.")}
 if(/requisit|document|inscrib|admision/.test(q))say("Prepará certificados, analíticos y antecedentes del perfil. La admisión documental es gratuita. La certificación requiere revisión y aprobación de la evaluación.");
 await catalogPromise;
 if(!catalogReady)return say("No pude consultar los perfiles. Podés pedir ayuda por WhatsApp.");
 if(profile){
 handoff(profile.title);
 if(!release.intake_open||!profile.intake_open)return say("La admisión de este perfil está cerrada.");
 if(release.commercial_open){const {data}=await db.from("regisa_programs").select("price_cents,renewal_cents").eq("target",profile.target).eq("enabled",true).maybeSingle();
 if(data&&data.price_cents!=null&&data.renewal_cents!=null)return say(profile.title+" · Admisión gratuita. Evaluación "+pesos(data.price_cents)+" · Renovación "+pesos(data.renewal_cents)+".")}
 return say("Admisión gratuita. No pude confirmar aranceles vigentes para este perfil.")}
 const words=q.split(/[^a-z0-9]+/).filter(w=>w.length>2);
 const rows=catalogRows.filter(r=>words.some(w=>norm(r.title).includes(w)&&!["los","las","del","para","por","que","una","con"].includes(w)));
 if(!rows.length){go.href="#disciplinas";go.textContent="Explorar catálogo";return say("Escribí el nombre de tu formación para consultar evaluación y renovación, o elegí un perfil del catálogo.")}
 say("Elegí el perfil para consultar sus aranceles. Si falta el tuyo, probá con un nombre más específico.");options.replaceChildren();rows.slice(0,6).forEach(r=>choice(r.title,()=>ask(r.title,r)));choice("Volver",menu)
 }
 launcher.onclick=()=>{panel.showModal();void arm("open")};close.onclick=go.onclick=()=>panel.close();wa.onclick=()=>void arm("whatsapp");
 form.onsubmit=e=>{e.preventDefault();let t=form.elements[0].value.trim();form.reset();if(t)ask(t)};
 say("Hola, soy IRIS. ¿Qué formación querés certificar?");menu();handoff("certificaciones");document.body.append(launcher,panel)
}
mountRegisaIris();
