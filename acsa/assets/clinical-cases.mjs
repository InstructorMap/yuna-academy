// Original fictional cases. Synthetic parameters are software-test fixtures, not
// reference values, diagnostic thresholds, treatment protocols or validated scenarios.
const groups=[
 ["hemorrhage","Trauma · hemorragia","loss",[
 ["Corte profundo durante trabajo","street","Me corté la pierna con una chapa y veo sangre.","Hay herramientas en el suelo y acceso delimitado."],
 ["Caída de bicicleta","street","Caí de la bicicleta y me duele la pierna. Sigue sangrando.","El testigo mantiene a los curiosos fuera del sector."],
 ["Herida de extremidad en taller","home","Me lastimé la pierna y estoy mareado.","El testigo indica que la máquina ya está apagada."],
 ["Traslado con sangrado persistente","ambulance","Me habían vendado, pero noto que la venda se humedece.","Recibís el relevo junto a la camilla."],
 ["Recepción de trauma hemorrágico","hospital","Me siento muy débil después de lastimarme.","El equipo receptor entrega observaciones iniciales."]]],
 ["airway","Vía aérea","air",[
 ["Dificultad para hablar durante una comida","home","Me cuesta hablar; empezó mientras comía.","Un familiar aporta la historia inicial."],
 ["Alteración de voz tras exposición ambiental","street","La voz me cambió y noto dificultad para respirar.","El paciente está fuera de la zona de exposición."],
 ["Dificultad respiratoria tras trauma facial","ambulance","Me cuesta hablar después de un golpe.","La escena está delimitada; inicia el traslado."],
 ["Deterioro de vía aérea durante traslado","helicopter","Cada vez me cuesta más hablar.","La tripulación confirma espacio de trabajo disponible."],
 ["Recepción con dificultad de vía aérea","hospital","Me siento agotado y me cuesta mantener una conversación.","El equipo refiere cambios desde el traslado."]]],
 ["respiratory","Respiratorio","air",[
 ["Disnea en domicilio","home","Me falta el aire desde esta mañana.","El familiar indica que no hay riesgos ambientales visibles."],
 ["Disnea durante actividad deportiva","street","Tuve que detenerme; estoy respirando muy rápido.","La actividad está detenida y el acceso despejado."],
 ["Respiración dificultosa con tos","home","Tengo tos y me cuesta respirar.","Se dispone de un lugar ventilado para la evaluación."],
 ["Traslado por disnea progresiva","ambulance","Estoy más cansado que al principio.","El relevo aporta la evolución durante el trayecto."],
 ["Dificultad respiratoria en evacuación aérea","helicopter","Siento que no puedo respirar como antes.","La tripulación informa el espacio y las limitaciones del traslado."]]],
 ["cardiac","Cardiovascular","chest",[
 ["Presión torácica en reposo","home","Siento una presión en el pecho desde hace unos minutos.","Un familiar recibió al equipo."],
 ["Dolor torácico durante esfuerzo","street","Sentí una molestia en el pecho y dejé de caminar.","El paciente está sentado en un sector despejado."],
 ["Palpitaciones con mareo","home","Siento latidos muy fuertes y me mareo.","El paciente describe el inicio súbito."],
 ["Molestia torácica durante traslado","ambulance","La molestia en el pecho volvió.","Recibís información de la primera evaluación."],
 ["Dolor torácico y debilidad al ingreso","hospital","Me siento débil y tengo una molestia en el pecho.","El personal receptor dispone de antecedentes parciales."]]],
 ["neuro","Neurológico","neuro",[
 ["Dificultad súbita para mover un brazo","home","Un brazo no me responde como siempre.","Un familiar recuerda cuándo lo vio sin síntomas."],
 ["Alteración súbita del habla","street","Me cuesta encontrar las palabras.","Un testigo permanece para aportar información."],
 ["Confusión después de una caída","street","No recuerdo bien lo que pasó.","El testigo describe una caída sin agregar diagnósticos."],
 ["Cefalea y alteración de orientación","ambulance","Me duele mucho la cabeza y me cuesta concentrarme.","La unidad recibió un informe de cambios recientes."],
 ["Deterioro neurológico durante recepción","hospital","Me cuesta seguir lo que me dicen.","El equipo refiere variaciones durante el traslado."]]],
 ["shock","Perfusión · shock no hemorrágico","chest",[
 ["Debilidad tras enfermedad febril","home","Estoy muy débil y tuve fiebre.","Un familiar aporta información sobre las últimas horas."],
 ["Mareo y malestar general prolongado","home","Cada vez me cuesta más mantenerme sentado.","El entorno permite una evaluación inicial sin obstáculos."],
 ["Deterioro circulatorio tras enfermedad","ambulance","Estoy muy mareado y cansado.","La unidad transmite observaciones previas."],
 ["Debilidad y piel fría al ingreso","hospital","Me siento helado y sin fuerzas.","Se recibe un informe incompleto del traslado."],
 ["Evacuación por deterioro general","helicopter","Me cuesta mantener la atención.","La tripulación confirma el relevo y las restricciones de espacio."]]],
 ["metabolic","Metabólico","neuro",[
 ["Malestar tras ingesta insuficiente","home","Hoy casi no comí y me siento débil.","El familiar aporta información de las comidas."],
 ["Debilidad durante una jornada deportiva","street","Me siento tembloroso y cansado.","La actividad se detuvo antes del contacto."],
 ["Confusión con antecedente metabólico","home","Me cuesta pensar con claridad.","Hay un familiar que conoce los antecedentes."],
 ["Alteración metabólica en traslado","ambulance","Me siento cada vez más cansado.","Recibís el informe de atención inicial."],
 ["Deterioro metabólico en recepción","hospital","No me siento como al principio.","El equipo dispone de datos previos incompletos."]]],
 ["toxic","Exposición · intoxicación","air",[
 ["Malestar tras exposición a vapores","street","Me mareé cerca de un lugar con olor fuerte.","El paciente fue retirado del área y el acceso se revisa."],
 ["Somnolencia de causa desconocida","home","Tengo mucho sueño y me cuesta mantenerme despierto.","El acompañante aporta información parcial."],
 ["Exposición doméstica referida","home","Me siento mal desde hace un rato.","Se informa una posible exposición; no entrar en un área insegura."],
 ["Traslado con somnolencia progresiva","ambulance","Me cuesta mantener los ojos abiertos.","La unidad ya está fuera del área de exposición."],
 ["Recepción con alteración respiratoria","hospital","Me siento muy cansado y respirando con dificultad.","El equipo presenta información de una exposición referida."]]],
 ["thermal","Ambiental · temperatura","chest",[
 ["Malestar en jornada de calor","street","Tengo mucho calor y estoy mareado.","El paciente está a resguardo del sol."],
 ["Agotamiento tras exposición al frío","street","Tengo frío y me siento cansado.","Hay un sector protegido para la evaluación."],
 ["Malestar térmico en domicilio","home","Me siento débil y muy acalorado.","Un familiar refiere varias horas de malestar."],
 ["Traslado por exposición al frío","ambulance","Sigo sintiendo frío y poca energía.","Se recibe el relato de la exposición y el traslado."],
 ["Recepción por alteración térmica","hospital","Me cuesta concentrarme y tengo mucho calor.","El equipo informa cambios en el trayecto."]]],
 ["trauma","Trauma · evaluación secundaria","road",[
 ["Caída con dolor de tobillo","street","Me torcí el tobillo al caer.","Se despejó el área antes de la evaluación."],
 ["Dolor de extremidad tras golpe","home","Me golpeé la pierna y me duele al moverla.","El lugar permite una evaluación sin obstáculos."],
 ["Trauma cerrado durante traslado","ambulance","Me duele el cuerpo desde el choque.","El relevo comunica los datos del incidente."],
 ["Dolor de extremidad en evacuación","helicopter","La pierna me sigue molestando.","La tripulación informa las limitaciones de espacio."],
 ["Recepción de caída con dolor localizado","hospital","Me duele la pierna después de la caída.","El equipo dispone del relato inicial."]]]
];
const base={
 hemorrhage:[112,102,65,96,25,33,36.4],airway:[104,124,78,94,27,38,36.5],
 respiratory:[112,122,76,92,29,39,36.6],cardiac:[104,132,82,96,23,35,36.5],
 neuro:[88,148,86,96,19,35,36.5],shock:[118,96,60,95,27,31,37.3],
 metabolic:[103,112,72,96,22,36,36.5],toxic:[91,108,67,93,17,42,36.4],
 thermal:[110,111,70,96,23,35,38.0],trauma:[101,126,79,97,21,35,36.5]
};
const keys=["hr","sbp","dbp","spo2","rr","etco2","temp"];
export const PRACTICE_CASES=Object.freeze(groups.flatMap(([profile,category,xr_model,items])=>items.map(([title,environment,symptoms,scene],index)=>{
 const initial=base[profile].map((n,i)=>i===0?n+index*2:i===1?n-index*2:i===2?n-index:i===3?n-(index%3):i===4?n+(index%3):i===5?n: i===6&&profile==="thermal"&&[1,3].includes(index)?34.8:n);
 const bleeding=profile==="hemorrhage";
 return Object.freeze({id:profile+"-"+(index+1),library:true,clinical_profile:profile,category,xr_model,title,environment,
 brief:scene+" "+symptoms,objective:"Realizar valoración sistemática, documentar hallazgos y comparar evolución; caso ficticio pendiente de validación docente.",
 ...Object.fromEntries(keys.map((k,i)=>[k,initial[i]])),bleeding,progression:.0012+index*.0003,
 expected_actions:[...(bleeding?["assess_x","control"]:[]),"assess_a","assess_b","assess_c","assess_d","assess_e","reevaluar","handover"],
 patient_history:Object.freeze({symptoms,mechanism:scene,timing:"Empezó antes de que llegara la unidad; no tengo una hora exacta.",onset:"Empezó antes de que llegara la unidad; no tengo una hora exacta.",duration:"No tengo un registro confirmado de la duración completa.",allergies:"No tengo información confirmada sobre alergias.",medication:"No recuerdo los nombres de los medicamentos.",history:"Los antecedentes completos deben verificarse.",meal:"No recuerdo la hora exacta de la última ingesta.",location:profile==="cardiac"?"En el pecho.":profile==="hemorrhage"||profile==="trauma"?"En la pierna.":"No puedo señalar un sitio preciso.",quality:symptoms,severity:"No puedo dar un número preciso.",provoking:"No tengo un patrón confirmado.",radiation:"No tengo un dato confirmado."}),
 mentor_guidance:"Compará el estado anterior y posterior y justificá qué información faltó. No uses estos parámetros como protocolo asistencial."});
})));
export const CASE_CATEGORIES=Object.freeze(groups.map(([id,label])=>({id,label})));
export function getPracticeCase(id){return PRACTICE_CASES.find(c=>c.id===id)||null}
