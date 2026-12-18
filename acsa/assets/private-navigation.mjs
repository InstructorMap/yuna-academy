// Only these same-campus paths may be used as a post-login destination.
const pages=new Set(["simulador.html","mentores.html","centro-simulacion.html","avatar-3d.html","knowledge.html","rewards.html","flexible.html","presentismo.html","mis-pagos.html"]);
export function privateTarget(page,search=""){
 if(!pages.has(page))return null;
 const source=new URLSearchParams(search),out=new URLSearchParams();
 for(const name of ["course","track"]){const v=source.get(name);if(v&&/^[a-z0-9-]{1,40}$/.test(v))out.set(name,v)}
 if(page==="rewards.html"){const ref=source.get("ref");if(ref&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref))out.set("ref",ref)}
 const unit=source.get("unit");if(unit&&/^\d{1,3}$/.test(unit))out.set("unit",unit);
 const scenario=source.get("scenario");if(scenario&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(scenario))out.set("scenario",scenario);
 return "./"+page+(out.size?"?"+out.toString():"");
}
export function loginReturn(raw){if(typeof raw!=="string"||raw.length>400)return null;const match=/^\.\/([a-z0-9-]+\.html)(\?[^#]*)?$/.exec(raw);return match?privateTarget(match[1],match[2]||""):null}
export function gateMessage(stage,code){
 if(stage==="access"&&code==="signin")return "No hay una sesión verificada en este navegador. Ingresá a Mi campus y volverás a esta pantalla.";
 if(stage==="membership")return "Tu cuenta no tiene acceso al curso correspondiente. Si sos personal académico, verificá el cargo y el curso asignado.";
 if(stage==="bundle")return "La sesión y el curso están autorizados, pero no se pudo cargar el material privado. Reintentá o consultá al administrador.";
 if(stage==="scenario")return "El escenario no está disponible para esta cuenta o no está publicado.";
 if(stage==="runtime")return "El acceso fue autorizado, pero no se pudo iniciar la aplicación. Reintentá la carga.";
 return "No se pudo verificar el acceso en este momento. Revisá la conexión y reintentá.";
}

