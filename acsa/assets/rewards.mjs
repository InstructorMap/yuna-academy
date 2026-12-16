import {db,verifiedUser} from "./student-client.mjs?v=1";
import {uuid,courseId,integer,formatAC,formatARS,levels,levelFor,nextThreshold,creditAmount,safeCheckout,referralUrl} from "./rewards-logic.mjs?v=1";
const $=id=>document.getElementById(id);
const el=(tag,text="",cls="")=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const fmtDate=x=>{const d=new Date(x);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat("es-AR",{dateStyle:"medium",timeZone:"America/Argentina/Buenos_Aires"}).format(d):"Sin fecha"};
let user=null,snapshot=null,progress=null,catalog=[],charges=[],code=null,link="",busy=false,epoch=0;
let requestKey=null,requestCharge=null,requestCredit=null;
const query=new URLSearchParams(location.search);
const inviteKey="acsa-rewards-invite-v1";
let invite=uuid(query.get("ref"))?{code:query.get("ref"),course:courseId(query.get("course"))?query.get("course"):"paramedico",ts:Date.now()}:null;
try{if(!invite){const x=JSON.parse(sessionStorage.getItem(inviteKey)||"null");if(x&&uuid(x.code)&&courseId(x.course)&&Date.now()-x.ts<86400000)invite=x}}catch{}
function status(t,error=false){$("rw-status").textContent=t;$("rw-status").classList.toggle("error",error)}
function label(id){return catalog.find(c=>c.id===id)?.title||id}
function operation(b){return db.functions.invoke("acsa-rewards-checkout",{body:b}).then(r=>{if(r.error||r.data?.error)throw Error("reward_request");return r.data})}
function inviteUI(){
 const box=$("invitation");box.hidden=!invite;if(!invite)return;
 $("invite-course").href="./programas.html#"+encodeURIComponent(invite.course);
 $("invite-enroll").href="./alumno.html?course="+encodeURIComponent(invite.course);
 $("invite-enroll").onclick=()=>{try{sessionStorage.setItem(inviteKey,JSON.stringify(invite))}catch{}};
 $("accept-invite").hidden=!user;
 $("accept-invite").disabled=!snapshot?.attribution_enabled;
 $("invite-state").textContent=snapshot?.attribution_enabled?"Después de solicitar tu inscripción, podés registrar la recomendación voluntariamente. No garantiza descuentos.":"Por el momento no se pueden registrar nuevas recomendaciones. Podés consultar el programa.";
}
function hidePrivate(){user=null;snapshot=null;progress=null;catalog=[];charges=[];code=null;link="";requestKey=null;requestCharge=null;requestCredit=null;$("dashboard").hidden=true;$("treasury").hidden=true;$("refresh").hidden=true;$("link").value="";$("qr").replaceChildren();$("balance").textContent="—";$("pending").textContent="—";$("effective").textContent="—";$("attributed").textContent="—";$("flex-card").hidden=true;$("payment-details").hidden=true;$("no-payment").hidden=false;$("create-code").disabled=true;$("copy").disabled=true;$("share").disabled=true;$("pay").disabled=true;$("accept-invite").hidden=true;$("referral-state").textContent="";$("level-caption").textContent="Según referidos con pago acreditado y verificado.";$("next-level").textContent="";$("qr-label").textContent="QR disponible con tu enlace";for(const id of ["levels","goals","lots","charge","flex-plan","treasury-tiles","budget-list"])$(id).replaceChildren()}
function paintLevels(){
 const paid=integer(progress?.paid), current=levelFor(paid),next=nextThreshold(paid);
 $("effective").textContent=String(paid);$("attributed").textContent=String(integer(progress?.attributed));
 $("levels").replaceChildren();
 for(const l of levels){const item=el("div","","rw-tier"+(l.key===current?" current":""));item.append(el("span","","rw-art "+l.key),el("strong",l.name),el("small",l.threshold+(l.threshold===1?" referido":" referidos")));if(l.key===current)item.setAttribute("aria-current","step");$("levels").append(item)}
 const name=levels.find(x=>x.key===current)?.name||"Miembro";
 $("level-caption").textContent="Nivel actual: "+name+". Según referidos con pago inicial verificado y período de retención cumplido.";
 $("next-level").textContent=next===null?"Alcanzaste el nivel Platinum.":(next-paid)+(next-paid===1?" referido efectivo para el próximo nivel.":" referidos efectivos para el próximo nivel.");
 $("goals").replaceChildren();
 for(const g of progress?.goals||[]){const row=el("div","","rw-goal"),text=el("div","","rw-goal-copy"),limit=integer(g.threshold),done=Math.min(integer(g.progress),limit);
  const art=g.basis==="attributed"?"chain":limit===3?"silver":limit===5?"gold":limit===10?"platinum":"target";
  text.append(el("b",g.label),el("small",done+" de "+limit+(g.basis==="attributed"?" invitaciones verificadas":" referidos efectivos")));
  if(limit>0){const bar=el("progress");bar.max=limit;bar.value=done;bar.setAttribute("aria-label","Progreso de "+g.label);text.append(bar)}
  text.append(el("span",g.awarded?"Acreditado":g.enabled?(done>=limit?"En revisión":"Hasta "+formatAC(g.coin_cents)+" AC"):"Próximamente","rw-goal-status"));row.append(el("span","","rw-art "+art),text);$("goals").append(row)}
 if(!$("goals").children.length)$("goals").append(el("p","Todavía no tenés objetivos disponibles.","rw-small"));
}
function paintWallet(){
 $("balance").textContent=formatAC(snapshot.available_cents);$("pending").textContent=formatAC(snapshot.pending_cents);
 $("lots").replaceChildren();let all=(snapshot.lots||[]).slice().sort((a,b)=>Date.parse(a.expires_at)-Date.parse(b.expires_at));
 for(const l of all){const row=el("div","","rw-lot");const left=el("div");left.append(el("strong",formatAC(l.remaining_cents)+" AC"),el("div",Date.parse(l.available_at)>Date.now()?"Disponible desde "+fmtDate(l.available_at):"Disponible según reservas","rw-small"));row.append(left,el("span","Vence "+fmtDate(l.expires_at),"rw-small"));$("lots").append(row)}
 if(!all.length)$("lots").append(el("p","Todavía no tenés Coins acreditadas.","rw-small"));
 charges=(snapshot.charges||[]).filter(c=>uuid(c.charge_id)&&integer(c.gross_cents)>0);
 $("charge").replaceChildren();for(const c of charges){const option=new Option(label(c.course_id)+" · "+(c.concept==="registration"?"Inscripción":"Cuota "+integer(c.sequence)),c.charge_id);$("charge").append(option)}
 $("payment-details").hidden=!charges.length;$("no-payment").hidden=!!charges.length;setCharge();
}
function currentCharge(){return charges.find(c=>c.charge_id===$("charge").value)}
function setCharge(){const c=currentCharge();if(!c)return;$("credit").max=integer(c.credit_max_cents)/100;$("credit").value=String(integer(c.credit_max_cents)/100);paintPayment()}
function paintPayment(){
 const c=currentCharge();if(!c)return;
 const gross=integer(c.gross_cents),cap=integer(c.credit_max_cents),applied=creditAmount(gross,cap,$("credit").value);
 const nominal=Math.floor(gross*.2),pct=nominal?Math.min(100,Math.round(applied*100/nominal)):0;
 $("gross").textContent=formatARS(gross);$("net").textContent=formatARS(gross-applied);
 $("progress-text").textContent=formatAC(applied)+" AC seleccionadas";$("progress-percent").textContent=pct+"%";$("credit-progress").value=pct;
 $("credit-hint").textContent="Canje disponible confirmado: "+formatAC(cap)+" AC. El límite general es hasta 20%; no se acumula con otros descuentos.";
 $("credit").disabled=!snapshot?.checkout_enabled||cap===0;
 $("pay").disabled=busy||!snapshot?.checkout_enabled||applied===0;
}
function qrCode(url){
 $("qr").replaceChildren();if(typeof window.qrcode!=="function"){ $("qr-label").textContent="QR no disponible; copiá tu enlace.";return}
 const qr=window.qrcode(0,"M");qr.addData(url);qr.make();const n=qr.getModuleCount(),ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
 svg.setAttribute("viewBox","0 0 "+(n+8)+" "+(n+8));svg.setAttribute("role","img");svg.setAttribute("aria-label","QR de invitación personal");const bg=document.createElementNS(ns,"rect");bg.setAttribute("width",n+8);bg.setAttribute("height",n+8);bg.setAttribute("fill","white");svg.append(bg);let d="";for(let row=0;row<n;row++)for(let col=0;col<n;col++)if(qr.isDark(row,col))d+="M"+(col+4)+" "+(row+4)+"h1v1h-1z";
 const p=document.createElementNS(ns,"path");p.setAttribute("d",d);p.setAttribute("fill","#081d36");svg.append(p);$("qr").append(svg);$("qr-label").textContent="Tu QR personal";
}
async function loadCode(ticket){
 code=null;link="";$("link").value="";$("qr").replaceChildren();$("qr-label").textContent="QR disponible con tu enlace";
 $("create-code").disabled=true;$("copy").disabled=true;$("share").disabled=true;
 if(!progress?.can_share){$("referral-state").textContent="Disponible para alumnos activos o egresados, sin rol de personal o Partner.";return}
 $("referral-state").textContent=snapshot.attribution_enabled?"Programa de recomendaciones habilitado.":"Todavía no se acreditan Coins por recomendaciones.";
 const r=await db.from("acsa_referral_codes").select("code").eq("user_id",user.id).maybeSingle();if(ticket!==epoch)return;
 if(r.error){$("referral-state").textContent="No se pudo consultar tu enlace.";return}
 if(uuid(r.data?.code)){code=r.data.code;link=referralUrl(location.href,code,"paramedico");$("link").value=link;qrCode(link);$("copy").disabled=false;$("share").disabled=false}
 else $("create-code").disabled=false;
}
function treasuryView(t){
 $("treasury").hidden=false;$("treasury-tiles").replaceChildren();$("budget-list").replaceChildren();
 for(const [name,val] of [["Estado",t.checkout_enabled?"Canje habilitado":"Piloto cerrado"],["Coins emitidas",formatAC(t.issued_cents)+" AC"],["Saldo pendiente de uso",formatAC(t.outstanding_cents)+" AC"],["Reservadas",formatAC(t.reserved_cents)+" AC"],["Pagos verificados del mes",formatARS(t.verified_gross_cash_month_cents)],["Usadas",formatAC(t.coin_used_cents)+" AC"],["Referidos efectivos",String(integer(t.paid_referrals))],["Casos en revisión",String(integer(t.recovery_count))],["Tope de emisión",String(integer(t.issuance_bps)/100)+"% neto"]]){const tile=el("div","","rw-metric");tile.append(el("small",name),el("strong",val));$("treasury-tiles").append(tile)}
 for(const b of t.budgets||[]){const row=el("div","","rw-budget");row.append(el("strong",String(b.month_start)),el("p","Presupuesto autorizado: "+formatARS(b.approved_cents)+" · Comprometido: "+formatARS(b.issued_cents)+" · Disponible: "+formatARS(Math.max(0,integer(b.approved_cents)-integer(b.issued_cents))),"rw-small"));$("budget-list").append(row)}
 if(!$("budget-list").children.length)$("budget-list").append(el("p","Sin presupuesto comercial autorizado.","rw-small"));
 mountRewardOps(t);
}
function mountRewardOps(t){
 const root=el("div","","rw-budget"), ticket=epoch; $("budget-list").append(root);
 root.append(el("h3","Control operativo"));
 const o=el("p","Consultando última conciliación…","rw-small");root.append(o);
 operation({action:"ops_status"}).then(v=>{if(ticket!==epoch||!root.isConnected)return;const last=v.last_run; o.textContent=(v.scheduled?"Conciliación programada. ":"Sin programación activa. ")+(last?"Último ciclo: "+fmtDate(last.observed_at)+" · "+(last.status==="pilot_closed"?"Piloto cerrado, sin movimientos":last.status==="reconciled"?"Conciliado":"Revisión requerida")+" · procesados "+last.processed+" · revocados "+last.revoked+" · premiados "+last.awarded:"Sin ciclos registrados."); if(t.checkout_enabled&&t.issuance_enabled&&t.attribution_enabled){const b=el("button",v.automatic_goals?"Detener automatización de metas":"Autorizar automatización de metas","action");b.type="button";b.onclick=async()=>{if(!confirm("¿Confirmás el cambio de automatización de objetivos? Se respetará el presupuesto vigente."))return;b.disabled=true;try{await operation({action:"ops_auto",enabled:!v.automatic_goals,confirmation:"CONFIRMO AUTOMATIZACION REWARDS"});if(ticket===epoch)await load()}catch{if(ticket===epoch){status("No se pudo cambiar la automatización.",true);b.disabled=false}}};root.append(b)}}).catch(()=>{if(ticket===epoch)o.textContent="No se pudo consultar la conciliación."});
 const form=el("form","","rw-budget");const input=(label,type,required=true)=>{const l=el("label",label),i=el("input");i.type=type;i.required=required;if(type==="number"){i.min="0";i.step="0.01";i.inputMode="decimal"}l.append(i);form.append(l);return i};
 const net=input("Neto del mes verificado (ARS)","number"),budget=input("Presupuesto a autorizar (ARS)","number"),note=input("Motivo de autorización","text");note.maxLength=500;
 const b=el("button","Autorizar presupuesto","action");b.type="submit";form.append(b);root.append(form);form.addEventListener("submit",async e=>{e.preventDefault();if(ticket!==epoch)return;const n=Math.round(Number(net.value)*100),a=Math.round(Number(budget.value)*100);if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(a)||a<0||a>Math.floor(n*integer(t.issuance_bps)/10000)||n>integer(t.verified_gross_cash_month_cents)){status("El presupuesto supera el límite de efectivo verificado o el tope vigente.",true);return}if(!confirm("¿Autorizar explícitamente "+formatARS(a)+" para Rewards? No habilita el programa ni emite Coins."))return;b.disabled=true;try{await operation({action:"budget_approve",net_cents:n,budget_cents:a,note:note.value.trim(),confirmation:"AUTORIZO PRESUPUESTO REWARDS"});if(ticket===epoch)await load()}catch{if(ticket===epoch){status("Presupuesto rechazado o pendiente de revisión.",true);b.disabled=false}}});
 if(t.issuance_enabled&&integer(t.goals_enabled)>0){const f=el("form","","rw-budget"),l=el("label","Identificador de alumno"),u=el("input"),sel=el("select"),selLabel=el("label","Meta");u.required=true;l.append(u);selLabel.append(sel);for(const [v,txt] of [["first-qualified","Primera invitación"],["three-referred","3 referidos"],["five-referred","5 referidos"],["ten-referred","10 referidos"]]){const opt=el("option",txt);opt.value=v;sel.append(opt)}const btn=el("button","Otorgar meta verificada","action");btn.type="submit";f.append(l,selLabel,btn);root.append(f);f.onsubmit=async e=>{e.preventDefault();if(ticket!==epoch||!uuid(u.value.trim())||!confirm("¿Autorizás otorgar esta recompensa si el objetivo y presupuesto son elegibles?"))return;btn.disabled=true;try{await operation({action:"goal_grant",student_id:u.value.trim(),goal:sel.value,confirmation:"AUTORIZO RECOMPENSA"});if(ticket===epoch)await load()}catch{if(ticket===epoch){status("Meta rechazada o pendiente de revisión.",true);btn.disabled=false}}}}
}
function flexView(f){if(!f||f.mode!=="flexible"||!Array.isArray(f.modules)||!f.modules.length)return;$("flex-card").hidden=false;const root=$("flex-plan");root.replaceChildren(el("p","Inscripción completa: "+formatARS(f.registration_cents)),el("p",f.modules.length+" módulos · "+formatARS(f.module_cents)+" por módulo"),el("p",f.checkout_enabled?"Modalidad disponible · consultá tu cuenta.":"Inscripciones próximamente."));const b=el("div","","rw-flex-blocks");for(const x of f.modules[0].blocks||[])b.append(el("span","Bloque "+x.sequence+" · "+formatARS(x.cents)));root.append(b)}
async function load(){
 const ticket=++epoch;
 hidePrivate();$("signin").hidden=true;status("Comprobando cuenta verificada…");inviteUI();
 let u;try{u=await verifiedUser()}catch{}if(ticket!==epoch)return;
 if(!u){$("signin").hidden=false;status("Ingresá con tu cuenta verificada para consultar tus beneficios.");const ret=new URL("./rewards.html",location.href);if(invite){ret.searchParams.set("ref",invite.code);ret.searchParams.set("course",invite.course)}$("login").href="./alumno.html?return="+encodeURIComponent("./rewards.html"+ret.search);return}
 user=u;$("refresh").hidden=false;
 const results=await Promise.allSettled([operation({action:"snapshot"}),operation({action:"progress"}),db.rpc("acsa_catalog_public"),operation({action:"treasury"}),operation({action:"flex_preview",course_id:"paramedico"})]);
 if(ticket!==epoch)return;
 const [s,p,c,t,f]=results;
 $("dashboard").hidden=false;
 catalog=Array.isArray(c.value?.data)?c.value.data:[];
 if(t.status==="fulfilled")treasuryView(t.value);
 if(s.status!=="fulfilled"||p.status!=="fulfilled"){status("No pudimos consultar todos tus beneficios. Volvé a intentarlo.",true);$("payment-details").hidden=true;$("no-payment").hidden=false;inviteUI();return}
 snapshot=s.value;progress=p.value;paintWallet();paintLevels();inviteUI();
 status(snapshot.checkout_enabled?"Tus beneficios muestran datos de tu cuenta.":"Próximamente podrás ganar y usar tus Coins.");
 if(f.status==="fulfilled")flexView(f.value);
 await loadCode(ticket);
}
async function run(fn){if(busy||!user)return;busy=true;const ticket=epoch;try{await fn(ticket)}catch{if(ticket===epoch)status("No se completó la operación. Si estabas pagando, verificá el estado antes de volver a intentar.",true)}finally{if(ticket===epoch){busy=false;paintPayment()}}}
$("refresh").onclick=()=>{if(!busy)load()};$("charge").onchange=setCharge;$("credit").oninput=paintPayment;
$("pay").onclick=()=>run(async()=>{const c=currentCharge();if(!c||!snapshot?.checkout_enabled)return;const credit=creditAmount(c.gross_cents,c.credit_max_cents,$("credit").value);if(!credit)return;const cash=integer(c.gross_cents)-credit;if(!confirm("¿Aplicar "+formatAC(credit)+" AC y continuar a Mercado Pago por "+formatARS(cash)+"?"))return;if(requestCharge!==c.charge_id||requestCredit!==credit||!requestKey){requestKey=crypto.randomUUID();requestCharge=c.charge_id;requestCredit=credit}const x=await operation({action:"checkout",charge_id:c.charge_id,credit_cents:credit,request_key:requestKey,confirmation:"ACEPTO PAGO CON REWARDS"});if(x.amount_cents!==cash)throw Error("amount_mismatch");location.assign(safeCheckout(x.checkout_url))});
$("create-code").onclick=()=>run(async(ticket)=>{if(!progress?.can_share)return;const r=await db.from("acsa_referral_codes").insert({user_id:user.id});if(r.error){const current=await db.from("acsa_referral_codes").select("code").eq("user_id",user.id).maybeSingle();if(current.error||!uuid(current.data?.code))throw r.error}await loadCode(ticket);status("Enlace personal disponible. Las recompensas dependen de la habilitación y verificación.")});
$("copy").onclick=()=>run(async()=>{if(!link)return;if(!navigator.clipboard){$("link").select();status("Seleccioná y copiá el enlace.");return}await navigator.clipboard.writeText(link);status("Enlace copiado.")});
$("share").onclick=()=>run(async()=>{if(!link)return;if(navigator.share){try{await navigator.share({title:"Academia ACSA",text:"Te comparto las formaciones de ACSA.",url:link})}catch(e){if(e.name!=="AbortError")throw e}}else{if(!navigator.clipboard){$("link").select();status("Seleccioná y copiá el enlace.");return}await navigator.clipboard.writeText(link);status("Enlace copiado.")}});
$("accept-invite").onclick=()=>run(async()=>{if(!invite||!snapshot?.attribution_enabled)return;if(!confirm("¿Registrar voluntariamente el código de recomendación? Requiere una inscripción pendiente y las condiciones de Rewards. No implica descuento garantizado."))return;await operation({action:"claim",code:invite.code,course_id:invite.course,terms_version:snapshot.terms_version,confirmation:"ACEPTO REGLAS REWARDS"});invite=null;try{sessionStorage.removeItem(inviteKey)}catch{}history.replaceState(null,"","./rewards.html");inviteUI();status("Recomendación registrada.")});
db.auth.onAuthStateChange(event=>{if(event==="SIGNED_OUT"||event==="TOKEN_REFRESHED"||event==="SIGNED_IN"){busy=false;setTimeout(load,0)}});
await load();

