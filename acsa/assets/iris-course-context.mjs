// Generated from the public catalog by build-discovery.py. No prices or personal data.
export const PUBLIC_COURSES=Object.freeze([
 {
  "id": "ciencias",
  "title": "Fundamentos de ciencias de la salud",
  "hours": 80,
  "path": "/formaciones/fundamentos-ciencias-salud.html"
 },
 {
  "id": "deportivo",
  "title": "Paramédico Deportivo",
  "hours": 50,
  "path": "/formaciones/paramedico-deportivo.html"
 },
 {
  "id": "geriatria",
  "title": "Emergencias geriátricas",
  "hours": 20,
  "path": "/formaciones/emergencias-geriatricas.html"
 },
 {
  "id": "imv",
  "title": "Gestión de Incidentes con Múltiples Víctimas",
  "hours": 24,
  "path": "/formaciones/incidentes-multiples-victimas.html"
 },
 {
  "id": "instructor",
  "title": "Instructor de emergencias: didáctica y simulación",
  "hours": 40,
  "path": "/formaciones/instructor-emergencias.html"
 },
 {
  "id": "obstetricia",
  "title": "Emergencias obstétricas",
  "hours": 24,
  "path": "/formaciones/emergencias-obstetricas.html"
 },
 {
  "id": "pap",
  "title": "Primeros auxilios psicológicos",
  "hours": 12,
  "path": "/formaciones/primeros-auxilios-psicologicos.html"
 },
 {
  "id": "paramedico",
  "title": "Paramédico Profesional",
  "hours": 1200,
  "path": "/formaciones/paramedico-profesional.html"
 },
 {
  "id": "pediatria",
  "title": "Emergencias pediátricas y neonatales",
  "hours": 40,
  "path": "/formaciones/emergencias-pediatricas-neonatales.html"
 },
 {
  "id": "pru",
  "title": "Primer Respondiente Urbano",
  "hours": 24,
  "path": "/formaciones/primer-respondiente-urbano.html"
 },
 {
  "id": "rcp",
  "title": "RCP, DEA y Primeros Auxilios",
  "hours": 12,
  "path": "/formaciones/rcp-dea-primeros-auxilios.html"
 },
 {
  "id": "rescate",
  "title": "Rescate urbano y vehicular: coordinación sanitaria",
  "hours": 24,
  "path": "/formaciones/rescate-urbano-vehicular.html"
 },
 {
  "id": "roe",
  "title": "Radiooperador de Emergencias",
  "hours": 50,
  "path": "/formaciones/radiooperador-emergencias.html"
 },
 {
  "id": "sva",
  "title": "Soporte Vital Avanzado",
  "hours": 40,
  "path": "/formaciones/soporte-vital-avanzado.html"
 },
 {
  "id": "tecc",
  "title": "Medicina Táctica Urbana (TECC)",
  "hours": 50,
  "path": "/formaciones/medicina-tactica-urbana-tecc.html"
 },
 {
  "id": "trauma",
  "title": "Atención del Trauma Prehospitalario",
  "hours": 40,
  "path": "/formaciones/trauma-prehospitalario.html"
 }
]);
export function courseContext(path,search="",hash=""){
 return PUBLIC_COURSES.find(c=>c.path===path) || PUBLIC_COURSES.find(c=>c.id===(path==="/paramedico.html"?"paramedico":new URLSearchParams(search).get("course")||hash.slice(1))) || null;
}
export function courseRoutes(id){
 const c=PUBLIC_COURSES.find(c=>c.id===id), q=c?"?course="+encodeURIComponent(c.id):"";
 return {catalog:c?.path||"/formaciones/",tariffs:"/aranceles.html"+q,campus:"/alumno.html"+q};
}
export function mergeCourses(live){
 if(!Array.isArray(live))return PUBLIC_COURSES;
 return PUBLIC_COURSES.map(c=>{
  const l=live.find(x=>x.id===c.id);
  return l&&typeof l.title==="string"&&Number(l.hours)>0?{...c,title:l.title,hours:Number(l.hours)}:c;
 });
}
