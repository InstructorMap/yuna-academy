import {pageKey,classifySource,classifyLink,SOURCE_CHANNELS} from "./metrics-core.mjs?v=6";
const ENDPOINT="https://udvpgthitdxtkicenits.supabase.co/rest/v1/academic_site_events";
const PUBLIC_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVkdnBndGhpdGR4dGtpY2VuaXRzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg5OTYxMzAsImV4cCI6MjEwNDU3MjEzMH0.M6sokWDtgis7wPydD-y9OoMYWQSy1DQaQ08LmNQnbtc';
const page=pageKey(location.pathname);
if(page)install();
function install(){
 const consentKey="acsa-metrics-v3",sessionKey="acsa-metrics-session-v3",sourceKey="acsa-metrics-source-v3";
 let consent=false,session="",source="unknown",lastCampaign="";
 const seen=new Set();
 try{consent=localStorage.getItem(consentKey)==="yes";if(consent){session=sessionStorage.getItem(sessionKey)||"";source=sessionStorage.getItem(sourceKey)||"unknown"}}catch{}
 if(!SOURCE_CHANNELS.includes(source))source="unknown";
 function prepare(){
  if(!consent||!globalThis.crypto?.randomUUID)return false;
  if(!session){
   session=crypto.randomUUID();source=classifySource(document.referrer,location.search,location.origin);
   try{sessionStorage.setItem(sessionKey,session);sessionStorage.setItem(sourceKey,source)}catch{}
  }
  return true;
 }
 function record(event,zone,campaign=""){
  if(!prepare())return;
  if(location.pathname==="/clase-abierta.html"){
   const origin=new URLSearchParams(location.search).get("origen");
   const group=origin==="regisa"?"regisa":origin==="instituto-regisa"?"instituto-regisa":"clase-abierta";
   campaign=campaign==="consulta-enviada"?group+"-consulta-enviada":group;
  }
  const day=new Date().toISOString().slice(0,10); // Same UTC calendar day as the generated server-side key.
  const sig=[day,page,event,zone,campaign].join("|");if(seen.has(sig))return;seen.add(sig);
  fetch(ENDPOINT,{method:"POST",headers:{apikey:PUBLIC_KEY,"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({project_key:"acsa",session_id:session,page,event_key:event,zone,campaign_key:campaign,source_channel:source}),keepalive:true,credentials:"omit",referrerPolicy:"no-referrer"}).then(r=>{if(!r.ok&&r.status!==409)seen.delete(sig)}).catch(()=>seen.delete(sig));
 }
 function campaign(){
  if(!consent)return;
  const key=document.querySelector(".season-strip")?.dataset.campaignKey||"";
  if(key!==lastCampaign&&/^[a-z0-9-]{2,70}$/.test(key)){lastCampaign=key;record("campaign_view","campaign",key)}
 }
 document.addEventListener("acsa-challenge-complete",()=>{if(consent&&page==="challenge")record("challenge_complete","page")});
 document.addEventListener("acsa-team-sent",()=>{if(consent&&location.pathname==="/clase-abierta.html")record("contact_click","iris","consulta-enviada")});
 function start(){record("view","page");campaign()}
 const wrap=document.createElement("div");wrap.className="acsa-metric-panel";
 const b=document.createElement("button");b.type="button";b.className="acsa-metric-consent";
 const note=document.createElement("p");note.className="acsa-privacy-note";note.id="acsa-metric-privacy";b.setAttribute("aria-describedby",note.id);
 note.textContent="Medición opcional de navegación: página, tipo de clic, apertura de FAQ y canal general de llegada, con identificador aleatorio de sesión. Sin nombres, respuestas, búsquedas, direcciones ni datos de contacto. Conservación de eventos de 30 días. Podés desactivarla en cualquier momento.";
 function label(){b.textContent=consent?"Estadísticas opcionales: activadas · desactivar":"Permitir estadísticas de navegación (opcional)";b.setAttribute("aria-pressed",String(consent))}
 b.addEventListener("click",()=>{
  consent=!consent;
  try{localStorage.setItem(consentKey,consent?"yes":"no");if(!consent){sessionStorage.removeItem(sessionKey);sessionStorage.removeItem(sourceKey)}}catch{}
  if(!consent){session="";source="unknown";seen.clear();lastCampaign=""}
  label();if(consent)start();
 });
 label();wrap.append(b,note);
 const destination=document.querySelector("footer .wrap,footer .discovery-wrap,footer")||document.body;
 destination.append(wrap);
 document.addEventListener("click",e=>{
  if(!consent)return;const a=e.target.closest("a,button");if(!a||a===b)return;
  const zone=a.closest(".acsa-iris-dialog")?"iris":a.closest(".season-strip")?"campaign":a.closest(".hero,.disc-hero")?"hero":a.closest(".disc-faq")?"faq":a.closest(".area-grid")?"areas":a.closest(".cards,.discovery-home,.disc-grid,.disc-actions,.course-mobile-actions")?"catalog":a.closest("footer")?"footer":a.closest("header")?"navigation":"navigation";
  const c=zone==="campaign"?(a.closest(".season-strip")?.dataset.campaignKey||""):"";
  if(a.dataset.irisQuestion)record("iris_question","iris");
  else if(a.matches(".area"))record("area_click","areas");
  else{const event=classifyLink(a.getAttribute("href"),location.href);if(event)record(event,zone,c)}
 },true);
 document.addEventListener("toggle",e=>{if(consent&&e.target.matches?.(".disc-faq details")&&e.target.open)record("faq_open","faq")},true);
 document.addEventListener("submit",e=>{if(consent&&page==="orientation"&&e.target.id==="orientation"&&e.target.checkValidity())record("orientation_complete","orientation")},true);
 // The seasonal promotion is rendered asynchronously on home only.
 if(page==="home"){const observer=new MutationObserver(campaign);observer.observe(document.body,{childList:true,subtree:true});setTimeout(()=>observer.disconnect(),15000)}
 if(consent)start();
}
