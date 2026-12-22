const labels={interface:"Interfaz lista",scene:"Escena base",patient:"Paciente detallado",fallback:"Inicio sin WebGL 2",lost:"Contexto perdido",restored:"Contexto recuperado",failed:"Error de inicio 3D",voice:"Error de audio",runtime:"Error de ejecución",timeout:"Tiempo de espera agotado",asset_failure:"Modelo de respaldo"};
export function makeMetrics(db){
 const seen=new Set();
 return (kind,ms=0)=>{
  if(seen.has(kind)||!Object.hasOwn(labels,kind)||!Number.isFinite(ms))return;
  seen.add(kind);
  return Promise.resolve().then(()=>db.rpc("acsa_xr_health",{kind,elapsed:Math.max(0,Math.min(120000,Math.round(ms)))})).then(r=>!r.error,()=>false)
 }
}
export function panel(db,root){
 const details=document.createElement("details"),title=document.createElement("summary"),body=document.createElement("div");
 title.textContent="Diagnóstico XR · Administración";
 details.append(title,body);root.append(details);
 details.ontoggle=async()=>{
  if(!details.open)return;
  body.textContent="Consultando…";
  try{
   const {data,error}=await db.rpc("acsa_xr_health",{kind:"report"});
   if(error)throw error;
   body.textContent="Últimos 7 días · Primer evento de cada tipo por apertura. Tiempos medios. Umbrales de interfaz 3 s y escena base 8 s.";
   if(!data.length)body.textContent="Sin mediciones todavía.";
   for(const {event,n,ms,slow} of data){
    const p=document.createElement("p");
    p.textContent=labels[event]+" · "+n+((["interface","scene","patient"].includes(event))?" · "+ms+" ms":"")+(["interface","scene"].includes(event)?" · Fuera de objetivo "+slow:"");
    body.append(p)
   }
  }catch{body.textContent="No se pudieron obtener las métricas. Cerrá y volvé a abrir."}
 }
}
