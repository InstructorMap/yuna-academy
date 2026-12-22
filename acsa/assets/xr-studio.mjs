export const criteria=["Seguridad de escena","Evaluación inicial","Identificación de prioridades","Decisiones e intervenciones","Reevaluación","Comunicación","Fundamentación"];
export const weights=[15,20,20,20,10,10,5];
export const models=[
 ["bike","Caída de ciclista","Caí de la bicicleta. Me duele la pierna.",108,104,70,97,24,"extremidad","control",.002],
 ["road","Siniestro vial","Viajaba en auto cuando chocamos. Estoy asustado.",112,102,64,95,26,"recursos","torax",.003],
 ["loss","Hemorragia externa","Me corté trabajando y veo sangre.",120,94,60,96,28,"control","monitor_on",.005],
 ["air","Deterioro respiratorio","Me cuesta respirar desde hace un rato.",116,115,75,91,30,"torax","monitor_on",.002],
 ["chest","Dolor torácico","Siento una presión en el pecho desde hace unos minutos.",106,132,82,96,22,"monitor_on","torax",.002],
 ["neuro","Déficit neurológico","De repente me costó mover un brazo.",88,154,90,96,19,"cabeza","recursos",.002],
 ["child","Emergencia pediátrica","Me siento cansado y me cuesta respirar.",132,98,62,93,32,"recursos","torax",.002],
 ["aed","Paro y DEA · reconocimiento","El testigo refiere un colapso. El paciente no responde. Practicá la solicitud de recursos y la autocomprobación virtual del DEA. Sin RCP ni descarga simuladas.",80,110,70,97,18,"recursos","evaluar",0]
].map(([xr_model,title,brief,hr,sbp,dbp,spo2,rr,priority_action,other,progression])=>({
 xr_model,title,brief:brief+(xr_model==="child"?" Paciente de 8 años. El avatar adulto es una referencia genérica.":""),
 hr,sbp,dbp,spo2,rr,etco2:35,temp:36.5,progression,bleeding:["bike","road","loss"].includes(xr_model),
 priority_action,expected_actions:[...new Set(["evaluar",priority_action,other,"reevaluar"])],
 objective:"Documentar la evaluación, justificar la prioridad y comparar la evolución. "+(xr_model==="aed"?"Verificar el equipo virtual. Los valores del monitor son de prueba y no representan al paciente.":""),
 mentor_guidance:"¿Qué cambió entre tus dos observaciones? ¿Qué dato te faltó registrar?",
 patient_history:{mechanism:brief.slice(0,100),...(xr_model==="child"?{age:"Tengo ocho años."}:{}),...(xr_model==="chest"?{location:"En el pecho."}:{})}
}));
export function report(a){
 if(!a)return "Registro anterior sin rúbrica";
 return [a.title+" · "+a.score+"/100 · Rúbrica v"+a.revision,...criteria.map((k,i)=>k+" "+a.points[i]+"/"+a.weights[i]),...a.critical.map(t=>"Revisar · "+t),"Puntaje formativo basado en acciones declaradas. La calidad del razonamiento requiere revisión docente."].join("\n");
}
export function exportRecords(rows){
 const file=new Blob([rows.map(r=>[r.user_id,r.scenario_id,new Date(r.created_at).toLocaleString("es-AR"),r.duration_s+" s",report(r.assessment),r.recorded_actions.join(" → ")].join("\n")).join("\n\n")],{type:"text/plain;charset=utf-8"});
 const link=document.createElement("a");link.href=URL.createObjectURL(file);link.download="ACSA-XR-informe.txt";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500);
}
