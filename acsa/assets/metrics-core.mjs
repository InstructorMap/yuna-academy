// Public, allowlisted analytics taxonomy. Never transmit raw URLs, query strings, or form fields.
export const PAGES=Object.freeze({"/editorial/":"editorial","/editorial/index.html":"editorial","/editorial/piloto.html":"challenge","/clase-abierta.html":"challenge",
 "/":"home","/index.html":"home","/paramedico.html":"paramedico","/creditos.html":"creditos",
 "/formaciones/":"catalog","/formaciones/index.html":"catalog",
 "/formaciones/paramedico-profesional.html":"course_paramedico",
 "/formaciones/rcp-dea-primeros-auxilios.html":"course_rcp",
 "/formaciones/trauma-prehospitalario.html":"course_trauma",
 "/formaciones/soporte-vital-avanzado.html":"course_sva",
 "/formaciones/incidentes-multiples-victimas.html":"course_imv",
 "/formaciones/emergencias-geriatricas.html":"course_geriatria",
 "/formaciones/emergencias-obstetricas.html":"course_obstetricia",
 "/formaciones/emergencias-pediatricas-neonatales.html":"course_pediatria",
 "/formaciones/fundamentos-ciencias-salud.html":"course_ciencias",
 "/formaciones/instructor-emergencias.html":"course_instructor",
 "/formaciones/medicina-tactica-urbana-tecc.html":"course_tecc",
 "/formaciones/paramedico-deportivo.html":"course_deportivo",
 "/formaciones/primer-respondiente-urbano.html":"course_pru",
 "/formaciones/primeros-auxilios-psicologicos.html":"course_pap",
 "/formaciones/radiooperador-emergencias.html":"course_roe",
 "/formaciones/rescate-urbano-vehicular.html":"course_rescate",
 "/conocimiento/":"knowledge","/conocimiento/index.html":"knowledge",
 "/conocimiento/elegir-formacion.html":"guide_choose",
 "/conocimiento/estudiar-con-guardias.html":"guide_shifts",
 "/conocimiento/certificacion-privada.html":"guide_certificate",
 "/conocimiento/simulacion-clinica-aprendizaje.html":"guide_simulation",
 "/conocimiento/cursos-online-virtuales.html":"guide_online",
 "/conocimiento/primeros-auxilios-online.html":"guide_firstaid",
 "/conocimiento/orientacion.html":"orientation",
 "/ecosistema.html":"ecosystem","/beneficios.html":"benefits","/instituciones.html":"institutions",
 "/programas.html":"programs","/app.html":"app",
 "/acerca.html":"about","/recursos-de-difusion.html":"resources",
 "/conocimiento/checklist-elegir-curso.html":"guide_checklist",
 "/conocimiento/comparador-cursos.html":"guide_compare"
});
export const SOURCE_CHANNELS=Object.freeze(["search","ai","social","referral","direct","internal","unknown"]);
export const pageKey=path=>Object.hasOwn(PAGES,path)?PAGES[path]:null;
const hostIs=(host,domain)=>host===domain||host.endsWith("."+domain);
function hostChannel(host){
 if(["chatgpt.com","openai.com","perplexity.ai","gemini.google.com","copilot.microsoft.com","claude.ai"].some(d=>hostIs(host,d)))return "ai";
 if(/(^|\.)google\.(com|com\.ar|es|co\.uk|com\.br|cl|com\.mx)$/.test(host)||["bing.com","duckduckgo.com","search.yahoo.com","search.brave.com"].some(d=>hostIs(host,d)))return "search";
 if(["instagram.com","facebook.com","fb.com","linkedin.com","youtube.com","youtu.be","tiktok.com","x.com","twitter.com","whatsapp.com","wa.me"].some(d=>hostIs(host,d)))return "social";
 return null;
}
const explicitSources=Object.freeze({google:"search",bing:"search",duckduckgo:"search",chatgpt:"ai",gemini:"ai",perplexity:"ai",copilot:"ai",claude:"ai",instagram:"social",facebook:"social",linkedin:"social",youtube:"social",tiktok:"social",whatsapp:"social",x:"social",partner:"referral",partners:"referral"});
export function classifySource(referrer,search,ownOrigin){
 // Only an exact recognized source token is mapped; never retain the supplied token.
 const utm=new URLSearchParams(search||"").get("utm_source")?.toLowerCase();
 if(utm&&Object.hasOwn(explicitSources,utm))return explicitSources[utm];
 if(!referrer)return "direct";
 try{
  const ref=new URL(referrer),own=new URL(ownOrigin);
  if(ref.hostname===own.hostname||hostIs(ref.hostname,"acsaedu.com.ar"))return "internal";
  return hostChannel(ref.hostname)||"referral";
 }catch{return "unknown"}
}
export function classifyLink(href,base){
 if(!href)return null;
 try{
  const u=new URL(href,base),own=new URL(base);
  if(u.protocol==="mailto:"||u.protocol==="tel:"||u.protocol==="whatsapp:"||["wa.me","api.whatsapp.com","web.whatsapp.com"].includes(u.hostname))return "contact_click";
  if(u.origin==="https://regisa.com.ar"&&!u.username&&!u.password&&!u.search&&/^\/(?:[a-z0-9-]+\.html)?$/.test(u.pathname))return "regisa_click";
  if(u.origin!==own.origin)return null;
  if(u.pathname==="/partners/")return "partner_click";
 if(u.pathname==="/rewards.html")return "rewards_click";
 if(pageKey(u.pathname)==="editorial")return "store_click";
 if(pageKey(u.pathname)==="challenge"&&pageKey(own.pathname)!=="challenge")return "challenge_click";
 if(u.hash==="#contacto")return "contact_click";
  if(u.pathname==="/aranceles.html")return "tariff_click";
  if(u.pathname==="/conocimiento/orientacion.html")return "orientation_click";
  if(u.pathname==="/paramedico.html"||u.pathname==="/programas.html"||u.pathname.startsWith("/formaciones/")&&pageKey(u.pathname)?.startsWith("course_"))return "program_click";
  if(u.pathname.startsWith("/regisa/"))return "regisa_click";
  if(u.pathname==="/formaciones/"||u.pathname==="/formaciones/index.html")return "catalog_click";
  if(pageKey(u.pathname)?.startsWith("guide_"))return "guide_click";
  return null;
 }catch{return null}
}
