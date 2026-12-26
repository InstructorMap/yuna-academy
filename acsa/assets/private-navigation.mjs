// Only these same-campus paths may be used as a post-login destination.
const pages=new Set(["simulador.html","xr-team.html","mentores.html","centro-simulacion.html","avatar-3d.html","knowledge.html","rewards.html","flexible.html","presentismo.html","mis-pagos.html"]);
export function privateTarget(page,search=""){
 if(!pages.has(page))return null;
 const source=new URLSearchParams(search),out=new URLSearchParams();
 if(page==="xr-team.html"){const room=source.get("room");if(room&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(room))out.set("room",room);return "./"+page+(out.size?"?"+out.toString():"")} 
 for(const name of ["course","track"]){const v=source.get(name);if(v&&/^[a-z0-9-]{1,40}$/.test(v))out.set(name,v)}
 if(page==="rewards.html"){const ref=source.get("ref");if(ref&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref))out.set("ref",ref)}
 const unit=source.get("unit");if(unit&&/^\d{1,3}$/.test(unit))out.set("unit",unit);
 const practice=source.get("practice");if(page==="simulador.html"&&/^(hemorrhage|airway|respiratory|cardiac|neuro|shock|metabolic|toxic|thermal|trauma)-[1-5]$/.test(practice||""))out.set("practice",practice);
 const scenario=source.get("scenario");if(scenario&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(scenario))out.set("scenario",scenario);
 return "./"+page+(out.size?"?"+out.toString():"");
}
export function loginReturn(raw){if(typeof raw!=="string"||raw.length>400)return null;const editorial=/^\.\/editorial\/([a-z-]+\.html)(\?[^#]*)?$/.exec(raw);if(editorial)return editorialTarget(editorial[1],editorial[2]||"");const match=/^\.\/([a-z0-9-]+\.html)(\?[^#]*)?$/.exec(raw);return match?privateTarget(match[1],match[2]||""):null}
export function gateMessage(stage,code){
 if(stage==="access"&&code==="signin")return "No hay una sesión verificada en este navegador. Ingresá a Mi campus y volverás a esta pantalla.";
 if(stage==="membership")return "Tu cuenta no tiene acceso al curso correspondiente. Si sos personal académico, verificá el cargo y el curso asignado.";
 if(stage==="bundle")return "La sesión y el curso están autorizados, pero no se pudo cargar el material privado. Reintentá o consultá al administrador.";
 if(stage==="scenario")return "El escenario no está disponible para esta cuenta o no está publicado.";
 if(stage==="runtime")return "El acceso fue autorizado, pero no se pudo iniciar la aplicación. Reintentá la carga.";
 return "No se pudo verificar el acceso en este momento. Revisá la conexión y reintentá.";
}


// Editorial destinations are fixed, with typed parameters only. No arbitrary redirects.
const editorialPages=new Set(["index.html","biblioteca.html","revision.html","cierre.html","casos.html"]);
const editorialSkus=new Set(["mini","pocket","manual","premium"]);
const editorialUuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function editorialOrder(search=""){
 const p=new URLSearchParams(search),a=p.get("order"),raw=p.get("external_reference");
 const b=raw?.startsWith("acsa-editorial-")?raw.slice(15):null;
 if((a&&!editorialUuid(a))||(raw&&!editorialUuid(b)))return null;
 if(a&&b&&a.toLowerCase()!==b.toLowerCase())return null;
 return editorialUuid(a||b)?(a||b).toLowerCase():null;
}
export function editorialTarget(page,search=""){
 if(!editorialPages.has(page))return null;
 const p=new URLSearchParams(search),out=new URLSearchParams();
 if(page==="index.html"&&editorialSkus.has(p.get("sku")))out.set("sku",p.get("sku"));
 if(page==="revision.html"){const f=p.get("fragment");if(f&&/^[A-Za-z0-9.-]{1,40}$/.test(f))out.set("fragment",f)}
 if(page==="biblioteca.html"){
  const state=p.get("payment_return"),id=editorialOrder(p);
  if(["success","pending","failure"].includes(state)){out.set("payment_return",state);if(id)out.set("order",id)}
 }
 return "./editorial/"+page+(out.size?"?"+out.toString():"");
}
export function editorialLoginHref(page,search=""){
 const target=editorialTarget(page,search);return "../alumno.html"+(target?"?"+new URLSearchParams({return:target}):"");
}
