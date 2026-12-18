// Fixed fictional lines can be synthesized at build time. Never cache a student's speech on disk.
export const LINES = {
 dispatch:["sophia","Central a unidad. Un ciclista cayó en la vía pública. Hay un adulto consciente con una lesión en la pierna. Un testigo dice que siguen pasando vehículos junto al paciente. Disponés del equipo de la unidad y de la radio. ¿Qué riesgo observás y qué necesitás confirmar antes de avanzar?"],
 cleared:["sophia","Central confirma que el tránsito fue desviado y el sector quedó delimitado. El testigo permanece afuera. Volvé a evaluar la escena antes de acercarte."],
 helloPatient:["patient","Sí, te escucho."],
 helloApollo:["apollo","Sí, te escucho. Contame qué necesitás."],
 helloSophia:["sophia","Sí, te escucho. ¿Qué querés revisar conmigo?"],
 apollo:["apollo","Soy Apollo. Revisemos tus decisiones."],
 sophia:["sophia","Soy Sophia. Analicemos tus observaciones."],
 patient:["patient","Hola. Soy Daniel."],
 injury:["patient","Me duele la pierna y veo que sigue sangrando."],
 pain:["patient","Me sigue doliendo la pierna, pero el sangrado ya no continúa."],
 mechanism:["patient","Iba en bicicleta, perdí el equilibrio y me golpeé la pierna al caer. Fue hace unos minutos."],
 identity:["patient","Me llamo Daniel."],
 general:["patient","Estoy consciente, nervioso y me duele la pierna."],
 stressed:["patient","Estoy mareado y preocupado."],
 weak:["patient","Estoy muy débil y mareado, me cuesta concentrarme."],
 breath:["patient","Estoy agitado, pero puedo hablar."],
 unclear:["patient","No sé responderte eso. ¿Me podés preguntar de otra manera?"],
 coach:["apollo","Contame qué observaste en Daniel y qué te preocupa más. Podés hablarle o tocar una zona del paciente."],
 coach2:["sophia","¿Qué te contó Daniel? Compará su respuesta con lo que observás y decime qué dato te falta."],
 reflect:["apollo","¿Qué prioridad elegiste y en qué observación se apoya?"],
 evidence:["sophia","¿Qué evidencia te falta para comprobarlo?"],
 safeA:["apollo","La central confirmó el desvío del tránsito. ¿Qué cambio en el entorno te haría detener la práctica?"],
 safeS:["sophia","Recordá la información del testigo y la confirmación de la central. ¿Qué cambió entre esos dos momentos?"]
};
export const lineId=(who,text)=>Object.keys(LINES).find(id=>LINES[id][0]===who&&LINES[id][1]===text);
export const phrase=id=>LINES[id][1];
