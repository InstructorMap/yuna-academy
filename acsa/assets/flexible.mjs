import {db,verifiedUser} from "./student-client.mjs";
import {safeCheckout,formatARS,uuid} from "./rewards-logic.mjs";
const $=id=>document.getElementById(id),el=(tag,t="",cls="")=>{const n=document.createElement(tag);if(t)n.textContent=t;if(cls)n.className=cls;return n};
let plan=null,progress=null,user=null,epoch=0,readEpoch=0,busy=false,urls=new Set();
function check(r){if(r.error)throw r.error;return r.data}
function link(t,href,cls="rw-outline"){const a=el("a",t,cls);a.href=href;return a}
function button(t,fn,cls="rw-outline"){const b=el("button",t,cls);b.type="button";b.onclick=fn;return b}
function status(t,err=false){$("status").textContent=t;$("status").classList.toggle("error",err)}
function clearReader(){readEpoch++;$("reader").hidden=true;$("content").replaceChildren();for(const u of urls)URL.revokeObjectURL(u);urls.clear()}
function clear(){clearReader();progress=null;user=null;$("account-content").replaceChildren();$("progress-row").hidden=true;$("modules").replaceChildren();$("module-heading").hidden=true}
function login(){return link("Ingresar a Mi campus","./alumno.html?return="+encodeURIComponent("./flexible.html"),"rw-gold")}
function drawPlan(){
 if(!plan||plan.mode!=="flexible"||!Array.isArray(plan.modules)||plan.modules.length!==12||plan.block_count!==72)throw Error("invalid_plan");
 $("summary").hidden=false;$("starting").textContent=formatARS(Math.min(...plan.modules.flatMap(m=>m.blocks.map(b=>b.cents))));$("registration").textContent="Una vez acreditada la inscripción";$("registration-value").textContent=formatARS(plan.registration_cents);$("module-value").textContent=formatARS(plan.module_cents);$("gda-value").textContent=formatARS(plan.gda_cents);
}
function blockState(module,b){return (module.position-1)*6+b.sequence}
function render(){
 const root=$("account-content");root.replaceChildren();$("account").hidden=false;$("progress-row").hidden=true;
 if(!user){root.append(el("p","Ingresá a tu cuenta para consultar tu plan y tus bloques."),login());}
 else if(progress?.contract_mode&&progress.contract_mode!=="flexible"){root.append(el("p","Ya tenés un plan contratado para Paramédico. No se puede crear otro ni cambiarlo automáticamente."),link("Ver mis obligaciones","./aranceles.html?course=paramedico"));}
 else if(progress?.contract_mode==="flexible"){
  const p=Math.max(0,Math.min(72,Number(progress.prefix)||0));$("progress").value=p;$("progress-label").textContent=p+" de 72 bloques · "+Math.floor(p/6)+" de 12 módulos completos";$("progress-row").hidden=false;
  root.append(el("p",progress.prefix<0?"Inscripción pendiente: todavía no se habilita material.":progress.review?"Hay una operación en revisión. Consultá antes de pagar nuevamente.":"El contenido acreditado queda disponible; los siguientes bloques se habilitan en orden."));
  const n=progress.next;
  if(n&&progress.checkout_enabled&&uuid(n.charge_id)&&!progress.review){const title=n.concept==="registration"?"Pagar inscripción":n.concept==="gda"?"Pagar GDA":"Pagar módulo "+Math.ceil(n.sequence/6)+" · bloque "+((n.sequence-1)%6+1);root.append(button(title+" · "+formatARS(n.amount_cents),()=>pay(n),"rw-gold"))}
  else if(progress.checkout_enabled&&progress.prefix===72&&!progress.gda_paid)root.append(el("p","Módulos acreditados. La GDA se habilita después de la aprobación académica."));
  else if(!progress.checkout_enabled)root.append(el("p","Los pagos del plan flexible no están disponibles en este momento."));
 }else{
  if(!plan.checkout_enabled){root.append(el("p","Las inscripciones a esta modalidad aún no están disponibles."));}
  else if(progress?.enrollment_status==="pending"){root.append(el("p","Tu solicitud de inscripción está pendiente. Podés aceptar el arancel cuando estés listo."),button("Aceptar plan flexible",accept,"rw-gold"));}
  else root.append(el("p","Primero solicitá la inscripción a Paramédico desde Mi campus."),link("Solicitar inscripción","./alumno.html?course=paramedico","rw-gold"));
 }
 const modules=$("modules");modules.replaceChildren();$("module-heading").hidden=false;
 // Images are public editorial illustrations, never learning material.
 const covers=["modules/bioseguridad.webp","courses/ciencias.webp","courses/pru.webp","courses/rcp.webp","courses/sva.webp","courses/geriatria.webp","courses/trauma.webp","modules/farmacologia.webp","courses/pediatria.webp","courses/rescate.webp","courses/roe.webp","courses/instructor.webp"];
 for(const m of plan.modules){const detail=el("details"),sum=el("summary"),img=el("img","","fl-cover"),copy=el("div","","fl-module-copy");
  const pos=Number(m.position);img.src="./assets/"+(covers[pos-1]||"courses/paramedico.webp");img.alt="";img.loading="lazy";img.decoding="async";img.width=240;img.height=180;img.onerror=()=>{img.onerror=null;img.src="./assets/courses/paramedico.webp"};
  copy.append(el("span","Módulo "+pos,"fl-module-number"),el("strong",m.title,"fl-module-title"),el("span",formatARS(plan.module_cents)+" · 6 bloques","fl-module-price"));
  sum.append(img,copy,el("span","","fl-chevron"));detail.append(sum);
  for(const b of m.blocks){const n=blockState(m,b),available=user&&progress?.contract_mode==="flexible"&&progress.mapped===true&&progress.prefix>=n;const line=el("div","","fl-block"),label=el("div");label.append(el("b",b.sequence+". "+b.label),el("small",formatARS(b.cents)));line.append(label,available?button("Abrir",()=>openBlock(m,b),"rw-gold"):el("span","Bloqueado","fl-locked"));detail.append(line)}
  if(progress?.contract_mode==="flexible"&&progress.prefix>=0&&Math.ceil((progress.prefix+1)/6)===m.position)detail.open=true;modules.append(detail);
 }
}
async function refresh(){const t=++epoch;clear();status("Consultando el plan vigente…");$("summary").hidden=true;$("account").hidden=true;try{const q=check(await db.rpc("acsa_flex_public_plan"));if(t!==epoch)return;plan=q;drawPlan();const currentUser=await verifiedUser();if(t!==epoch)return;user=currentUser;if(user){const currentProgress=check(await db.rpc("acsa_flex_my_progress"));if(t!==epoch)return;progress=currentProgress}render();status(plan.checkout_enabled?"Plan flexible disponible según tu cuenta.":"Próximamente podrás inscribirte al plan flexible.")}catch{if(t===epoch){clear();status("No pudimos consultar tu plan. Volvé a intentarlo.",true);}}}
async function accept(){if(busy||!user||!plan.checkout_enabled||progress?.enrollment_status!=="pending"||progress.contract_mode)return;
 if(!confirm("¿Aceptás el plan flexible? Inscripción "+formatARS(plan.registration_cents)+", 12 módulos de "+formatARS(plan.module_cents)+" cada uno (72 bloques en total), y GDA al finalizar "+formatARS(plan.gda_cents)+". Sin Coins ni descuento."))return;busy=true;try{
  const r=check(await db.functions.invoke("acsa-tariff-checkout",{body:{action:"create_contract",course_id:"paramedico",mode:"flexible",confirmation:"ACEPTO ARANCEL"}}));if(!uuid(r.contract_id))throw Error("contract");await refresh();
 }catch{status("No se pudo registrar el contrato flexible. Verificá Mis obligaciones antes de reintentar.",true)}finally{busy=false}}
async function pay(n){if(busy||!user||!progress?.checkout_enabled||progress.next?.charge_id!==n.charge_id||!uuid(n.charge_id))return;
 if(!confirm("¿Continuar a Mercado Pago por "+formatARS(n.amount_cents)+"? El acceso se actualiza tras la acreditación del proveedor."))return;busy=true;const t=epoch;try{
  const r=check(await db.functions.invoke("acsa-tariff-checkout",{body:{action:"checkout",charge_id:n.charge_id,confirmation:"CONTINUAR A MERCADO PAGO"}}));if(t===epoch&&user)location.assign(safeCheckout(r.checkout_url));
 }catch{status("Pago no disponible o en revisión. No repitas el pago sin consultar su estado.",true)}finally{busy=false}}
function questionView(q){const card=el("div");card.append(el("h3",q.prompt||"Pregunta"));const reply=el("p","","fl-feedback");reply.hidden=true;for(const [i,opt] of (q.options||[]).entries()){const b=button(String(opt),()=>{for(const x of card.querySelectorAll("button"))x.classList.remove("selected");b.classList.add("selected");reply.hidden=false;reply.textContent=(i===q.correct?"Correcto. ":"Revisá tu respuesta. ")+(q.explanation||"");},"fl-answer");card.append(b)}card.append(reply);return card}
async function openBlock(m,b){clearReader();const t=readEpoch,authEpoch=epoch;$("reader").hidden=false;$("content-title").textContent=m.title+" · "+b.label;$("content").textContent="Comprobando acceso…";$("reader").scrollIntoView({behavior:"smooth",block:"start"});try{const d=check(await db.rpc("acsa_flex_block",{p_unit:m.unit,p_block:b.sequence}));if(t!==readEpoch||authEpoch!==epoch||!user)return;
 if(d.unit!==m.unit||d.block!==b.sequence)throw Error("invalid_content");const c=d.content||{},root=$("content");root.replaceChildren();
 if(c.scenario)root.append(el("p",c.scenario));
 for(const item of c.mentor||[])root.append(el("p",String(item)));
 for(const q of c.questions||[])root.append(questionView(q));
 for(const p of c.pdfs||[]){const row=el("div","","fl-doc");row.append(el("b",p.title),button("Preparar PDF",()=>openPdf(m.unit,b.sequence,p,row,t)));root.append(row)}
 if(c.lesson_title)root.append(el("h3",c.lesson_title));
 for(const step of c.steps||[]){root.append(el("h3",step.label||"Paso"),el("p",step.text||""))}
 if(c.complete)root.append(el("p","Módulo acreditado. Ya podés ingresar al contenido completo y realizar las actividades académicas disponibles."),link("Abrir módulo en el campus","./campus.html?course=paramedico&module="+encodeURIComponent(m.unit),"rw-gold"));
 if(!root.childNodes.length)root.textContent="El contenido está en revisión. Consultá al equipo de ACSA.";
 }catch{if(t===readEpoch)$("content").textContent="Acceso no habilitado o contenido en revisión. Actualizá el estado antes de volver a intentarlo."}}
async function openPdf(unit,block,p,row,t){if(t!==readEpoch||!user)return;try{const d=check(await db.rpc("acsa_flex_pdf",{p_unit:unit,p_block:block,p_id:p.id}));if(t!==readEpoch||!user)return;if(d.mime!=="application/pdf"||typeof d.base64!=="string")throw Error("invalid_pdf");const bytes=Uint8Array.from(atob(d.base64),c=>c.charCodeAt(0));const u=URL.createObjectURL(new Blob([bytes],{type:d.mime}));urls.add(u);const a=link("Abrir PDF",u,"rw-gold");a.target="_blank";a.rel="noopener noreferrer";row.querySelector("button")?.remove();row.append(a)}catch{if(t===readEpoch)row.append(el("small","No se pudo verificar o descargar el PDF."))}}
$("close-reader").onclick=clearReader;db.auth.onAuthStateChange((event)=>{if(["SIGNED_IN","SIGNED_OUT","USER_UPDATED"].includes(event)){++epoch;clear();setTimeout(refresh,0)}});window.addEventListener("pagehide",clearReader);refresh();

