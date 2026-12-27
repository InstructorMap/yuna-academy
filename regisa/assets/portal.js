(() => {
  "use strict";
  const form = document.getElementById("verify-form");
  const input = document.getElementById("code");
  const result = document.getElementById("verify-result");
  const button = form.querySelector("button");
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const key = "sb_publishable_1PZCiOgKGRJfOPAxBRrWWA_5gWzRhWq";
  const statuses = {valid:"Registro vigente",revoked:"Registro revocado",expired:"Certificación vencida",suspended:"Registro suspendido"};
  const codeFrom = raw => {
    const s = raw.trim();
    if (uuid.test(s)) return s.toLowerCase();
    try { const c = new URL(s).searchParams.get("code"); if (uuid.test(c || "")) return c.toLowerCase(); } catch {}
    return null;
  };
  function message(title, lines=[], invalid=false) {
    result.hidden=false;
    result.className="result"+(invalid?" invalid":"");
    result.replaceChildren();
    const h = document.createElement("h3"); h.textContent=title; result.append(h);
    for (const line of lines) { const p=document.createElement("p"); p.textContent=line; result.append(p); }
  }
  const formatDate = value => { const d=new Date(value); return value && Number.isFinite(d.valueOf())?d.toLocaleDateString("es-AR"):"—"; };
  async function verify(raw) {
    if (button.disabled) return;
    const code=codeFrom(raw);
    if(!code){message("Código no válido",["Ingresá un UUID o un enlace que contenga el código."],true);return;}
    button.disabled=true;
    message("Consultando registro…");
    try {
      const response=await fetch("https://mlqnagmbbtmcounefmvz.supabase.co/rest/v1/rpc/regisa_verify_own",{
        method:"POST",headers:{"Content-Type":"application/json",apikey:key},body:JSON.stringify({p_code:code}),cache:"no-store",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(12000)});
      if (!response.ok) throw new Error("Consulta fallida");
      const d=await response.json();
      if (!d || typeof d !== "object" || Array.isArray(d)) throw new Error("Respuesta inesperada");
      if(d.found===false){message("Código no encontrado",["No existe un documento registrado con ese código."],true);return;}
      if(d.found!==true) throw new Error("Respuesta inesperada");
      const lines=[d.title||"Certificación institucional","Tipo: "+(d.kind==="competency"?"Certificación de competencias":"Constancia de formación"),"Entidad emisora: "+(d.issuer||"—"),"Emisión: "+formatDate(d.issued_at)];
      if(d.expires_at)lines.push("Vencimiento: "+formatDate(d.expires_at));
      if(d.hours)lines.push(d.hours+" horas");
      lines.push("La consulta no constituye habilitación profesional.");
      message(statuses[d.status]||"Estado no disponible",lines,d.status!=="valid");
    } catch {message("Consulta no disponible",["No se pudo comprobar la credencial. Intentá nuevamente más tarde."],true);}
    finally {button.disabled=false;}
  }
  form.addEventListener("submit",event=>{event.preventDefault();verify(input.value);});
  const initial=new URL(location.href).searchParams.get("code");
  if(initial){input.value=initial;verify(initial);}
  const menu=document.querySelector(".menu"),nav=document.getElementById("nav");
  function close(){menu.setAttribute("aria-expanded","false");menu.setAttribute("aria-label","Abrir menú");nav.classList.remove("open");}
  menu.addEventListener("click",()=>{if(menu.getAttribute("aria-expanded")==="true"){close();return;}menu.setAttribute("aria-expanded","true");menu.setAttribute("aria-label","Cerrar menú");nav.classList.add("open");});
  nav.addEventListener("click",e=>{if(e.target.closest("a"))close();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&menu.getAttribute("aria-expanded")==="true"){close();menu.focus();}});
})();
