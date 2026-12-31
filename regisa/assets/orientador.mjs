const $=id=>document.getElementById(id);
const evidence={
 administrative_management:['administracion','Una planilla de control ficticia, con las diferencias que detectaste y cómo las informaste.'],
 technical_forensics:['criminalistica','Un informe de práctica académica que indique técnica, alcance y supervisión. Omití expedientes reales.'],
 physical_activity:['deportes','Una planificación de temporada con tu función en el club. Omití imágenes de menores.'],
 training_instruction:['educacion','Programa de una clase, rol de dictado y criterios de evaluación sin datos de alumnos.'],
 technical_trades:['oficios','Una orden de trabajo sin datos de clientes, herramientas utilizadas y resultado.'],
 advanced:['salud-emergencias','Detalle de simulaciones y prácticas avanzadas con evaluación y responsable de supervisión.'],
 prehospital_basic:['salud-emergencias','Constancia de prácticas de atención prehospitalaria básica con horas y función.'],
 management:['salud-emergencias','Plan de un ejercicio, función de coordinación y devolución del equipo.'],
 paramedic:['salud-emergencias','Programa de la formación y registro de guardias que distinga observación de práctica supervisada.'],
 first_responder:['salud-emergencias','Una ficha de simulación de respuesta inicial con fecha y devolución docente.'],
 civil_protection:['proteccion-civil','Un cronograma de simulacro que detalle tu función y la coordinación de equipos.'],
 risk_prevention:['proteccion-civil','Una observación de riesgo, la medida acordada y el resultado del seguimiento.'],
 digital_tools:['tecnologia','Una demostración con datos ficticios, tu aporte y la forma de comprobar el resultado.'],
 other:['','Una descripción de la tarea, herramientas y límites de tu responsabilidad.']
};
$('form').onchange=()=>{$('salida').hidden=true};
$('form').onsubmit=e=>{
 e.preventDefault();
 const [id,education,hours,exp,docs,goal]=['tarea','estudio','horas','exp','docs','goal'].map(k=>$(k).value);
 const [slug,sample]=evidence[id], title=$('tarea').selectedOptions[0].textContent;
 const next={private:['Revisá los requisitos y la disponibilidad antes de iniciar una solicitud.','/#disciplinas','Ver catálogo'],cv:['Indicá qué hiciste, quién puede confirmarlo y durante qué período.','/modelo-constancia-laboral.html','Ver modelo laboral'],license:['Consultá a la autoridad de tu actividad y jurisdicción con el nombre exacto del título. REGISA no otorga matrícula habilitante.','/matricula-profesional.html','Consultar guía de matrícula'],check:['Para una credencial real de REGISA usá el código o enlace en el verificador. Para otros emisores usá su canal de consulta.','/#verificar','Ir al verificador']}[goal];
 const tasks=[{course:'Certificado y programa de la capacitación.',diploma:'Diploma, programa y evaluación de cierre.',title:'Título y analítico con denominación exacta.',work:'Referencias laborales. Confirmá si el perfil exige formación previa.'}[education]];
 if(education!=='work')tasks.push({unknown:'Consultá la duración con el emisor.',total:'Pedí el desglose de horas de teoría y práctica.',detail:'Conservá la constancia de horas por modalidad.'}[hours]);
 tasks.push({none:'Indicá que aún no tenés prácticas. Preguntá qué instancia supervisada se requiere.',practice:'Pedí al supervisor una referencia con fechas, tareas y criterios de evaluación.',work:'Describí tareas, período y referente laboral autorizado.'}[exp]);
 tasks.push({missing:'Empezá por pedir constancias a los responsables.',some:'Identificá qué actividad todavía no tiene respaldo.',all:'Comprobá que el emisor y la fecha puedan verificarse.'}[docs]);
 const out=$('salida');out.hidden=false;
 out.innerHTML='<h3>'+(slug?'Perfil para consultar · '+title:'Sin coincidencia directa en el catálogo')+'</h3><p>'+next[0]+'</p><a class="btn" href="'+next[1]+'">'+next[2]+'</a>';
 if(goal==='cv'||goal==='private'){
 out.innerHTML+='<ul>'+tasks.map(x=>'<li>'+x+'</li>').join('')+'</ul><b>Ejemplo de evidencia</b><p>'+sample+'</p><p>Excluí datos clínicos y de terceros.</p>'+(slug?'<a href="/disciplina-'+slug+'.html">Consultar esta disciplina →</a>':'');
 }
 out.focus()
};
function demo(){
 const match=$('codigo').value.trim().toUpperCase()==='EJEMPLO-001';
 $('respuesta').textContent=match?'Coincidencia de ejemplo · Persona ficticia 01 · Gestión administrativa · Sin vigencia ni validez. No se consultó el registro real.':'Código de práctica incorrecto. Usá EJEMPLO-001 o abrí el verificador real.';
}
$('demo').onsubmit=e=>{e.preventDefault();demo()};
$('codigo').oninput=()=>{$('respuesta').textContent=''};
if(location.hash==='#ejemplo'){$('codigo').value='EJEMPLO-001';demo()}
