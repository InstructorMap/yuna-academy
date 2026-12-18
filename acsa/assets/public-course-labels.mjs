// Public catalog snapshot: 2026-12-17. Display-only labels; not an admission or pricing check.
export const COURSE_LABELS=Object.freeze({
 "ciencias": "Fundamentos de ciencias de la salud",
 "deportivo": "Paramédico Deportivo",
 "geriatria": "Emergencias geriátricas",
 "imv": "Gestión de Incidentes con Múltiples Víctimas",
 "instructor": "Instructor de emergencias: didáctica y simulación",
 "obstetricia": "Emergencias obstétricas",
 "pap": "Primeros auxilios psicológicos",
 "paramedico": "Paramédico Profesional",
 "pediatria": "Emergencias pediátricas y neonatales",
 "pru": "Primer Respondiente Urbano",
 "rcp": "RCP, DEA y Primeros Auxilios",
 "rescate": "Rescate urbano y vehicular: coordinación sanitaria",
 "roe": "Radiooperador de Emergencias",
 "sva": "Soporte Vital Avanzado",
 "tecc": "Medicina Táctica Urbana (TECC)",
 "trauma": "Atención del Trauma Prehospitalario"
});
export const publicCourseLabel=id=>Object.hasOwn(COURSE_LABELS,id)?COURSE_LABELS[id]:"";
