// Voluntary handoff. Never copy the IRIS transcript, audio or account identifiers.
export function followUp({body,dlg,stop}){
 const storageKey="acsa.iris.web.v1";
 const panel=document.createElement("details");
 panel.className="iris-acsa-team";
 panel.innerHTML='<summary>Consultar al equipo de ACSA</summary><div class="thread"><p>La conversación con IRIS queda privada. Si enviás una consulta, el equipo de ACSA verá en ASARI ARM solo el motivo y los mensajes de esta sección. Respondemos acá, sin llamadas ni mensajes externos.</p><p>Volvé a esta sección en la misma pestaña para leer respuestas o retirar tus mensajes. Si cerrás la pestaña podés perder el acceso. La consulta vence a los 7 días y se elimina en la siguiente limpieza horaria.</p><div role="status"></div><div data-log></div><form><fieldset><label>Motivo<select name="reason"><option value="other">Consulta sobre cursos o cuotas</option><option value="individual">Quiero inscribirme</option><option value="institution">Consulta institucional</option></select></label><label><input type="checkbox" required name="adult"> Tengo 18 años o más.</label><label><input type="checkbox" required name="consent"> Autorizo al equipo a guardar y responder esta consulta en ARM para el seguimiento de mi interés en ACSA.</label></fieldset><label>Mensaje para el equipo<textarea name="note" required minlength="2" maxlength="500" rows="3"></textarea></label><small>Evitá nombres, documentos, datos de contacto, claves, pagos y datos de salud.</small><button type="submit">Enviar consulta al equipo</button></form><button type="button" data-read>Ver respuestas</button><button type="button" data-delete>Retirar y borrar mensajes</button></div>';
 body.insertBefore(panel,body.querySelector(".acsa-iris-options"));
 const get=s=>panel.querySelector(s),form=get("form"),fields=get("fieldset"),read=get("[data-read]"),remove=get("[data-delete]"),log=get("[data-log]"),status=get('[role="status"]'),note=get("textarea"),reason=get("select");
 let token="",busy=false,started=false,pending=null,course="",draft="",closed=false;
 try{const saved=sessionStorage.getItem(storageKey);if(/^[a-f0-9]{64}$/.test(saved||""))token=saved}catch{}
 function controls(){
 fields.disabled=fields.hidden=started;
 read.hidden=remove.hidden=!token;
 form.hidden=closed;
 for(const b of panel.querySelectorAll("button"))b.disabled=busy;
 note.readOnly=busy;
 panel.querySelector("summary").textContent=token?"Mi consulta · Ver respuestas":"Consultar al equipo de ACSA";
 }
 function reset(){
 token="";pending=null;started=false;closed=false;form.reset();draft="";log.replaceChildren();
 try{sessionStorage.removeItem(storageKey)}catch{}
 }
 async function call(action,extra={}){
 const res=await fetch("https://udvpgthitdxtkicenits.supabase.co/functions/v1/asari-arm-iris-web",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",signal:AbortSignal.timeout(12000),body:JSON.stringify({project:"acsa",action,token,...extra})});
 const x=await res.json();
 if(x.state==="withdrawn"&&action==="withdraw"){reset();status.textContent="Consulta retirada. Se borraron los mensajes.";return null}
 if(x.state==="not_found"&&action==="read"){reset();status.textContent="La consulta venció o ya no está disponible.";return null}
 if(x.state!=="ready"){
 status.textContent=({invalid:"Revisá el texto. No incluyas contactos, documentos ni datos privados.",limited:"Límite de consultas alcanzado. Intentá más tarde.",closed:"El equipo cerró la consulta. Actualizá para ver el estado."})[x.state]||"Canal no disponible. Intentá más tarde.";
 return null;
 }
 started=true;closed=x.status==="closed";log.replaceChildren();
 for(const m of x.messages){
 const p=document.createElement("p");p.textContent=(m.sender==="team"?"Equipo ACSA · ":"Vos · ")+m.text;log.append(p);
 }
 status.textContent=({waiting:x.messages.length?"Enviada · Pendiente de respuesta":"Consulta iniciada. Falta enviar tu mensaje.",answered:"Respuesta disponible",closed:"Consulta cerrada"}[x.status]||"")+" · Vence el "+new Date(x.expires_at).toLocaleString("es-AR");
 return x;
 }
 async function run(action){
 if(busy)return;
 stop();busy=true;controls();status.textContent="Procesando…";
 try{
 if(action!=="send"){await call(action);return}
 const message=note.value.trim().replace(/\s+/g," ");
 if(message.length<2||/@|\d(?:[\s.()+-]*\d){6,}|https?:|www\./i.test(message)){status.textContent="Escribí una consulta sin datos personales, teléfonos ni enlaces.";return}
 if(!started){
 if(!form.elements.adult.checked||!form.elements.consent.checked)return;
 if(!token){token=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join("");try{sessionStorage.setItem(storageKey,token)}catch{token="";status.textContent="Habilitá el almacenamiento de sesión para recuperar tu consulta.";return}}
 const x=await call("start",{adult:true,consent:true,topic:reason.value,website:""});if(!x||closed)return;
 }
 if(pending?.message!==message)pending={message,message_id:crypto.randomUUID()};
 if(await call("send",pending)){pending=null;note.value="";draft=""}
 }catch{status.textContent="No pude confirmar la operación. Consultá el estado antes de reenviar."}
 finally{busy=false;controls()}
 }
 form.onsubmit=e=>{e.preventDefault();run("send")};
 read.onclick=()=>run("read");
 remove.onclick=()=>{if(confirm("¿Retirar el consentimiento y borrar todos los mensajes de esta consulta?"))run("withdraw")};
 function suggest(){
 if(started||busy||token||note.value!==draft)return;
 draft=(reason.value==="individual"?"Quiero inscribirme":reason.value==="institution"?"Quisiera información para mi institución":"Quisiera consultar por la formación y las cuotas")+(course?" · "+course:"")+".";
 note.value=draft;
 }
 reason.onchange=suggest;
 panel.ontoggle=()=>{if(panel.open){stop();if(token)run("read");else suggest();panel.scrollIntoView({block:"nearest"})}};
 dlg.addEventListener("close",()=>{panel.open=false;course="";log.replaceChildren();status.textContent="";if(!busy){form.reset();draft="";pending=null;controls()}});
 controls();
 return result=>{course=result.course?.title||"";if(!token&&!panel.open&&note.value===draft){reason.value=result.intent==="individual"?"individual":result.intent==="institution"?"institution":"other";suggest()}};
}