// A verbal description is evidence for review, never proof of technical proficiency.
const clean = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
  .replace(/[,.!¡:]/g," ").trim().replace(/\s+/g," ");
const locationName = {street:"la vía pública",home:"un domicilio",hospital:"un hospital",ambulance:"una ambulancia",helicopter:"una aeronave"};
export function arrival(scenario) {
  const site = scenario ? locationName[scenario.environment] : locationName.street;
  return site ? "Unidad en "+site+". Se solicita asistencia para una persona." : "Se solicita asistencia. Sin más datos de central.";
}
export function drawCase(cases,current,random=Math.random) {
  const pool=cases.filter(c=>c.id!==current);
  return pool[Math.floor(random()*pool.length)]?.id;
}
const actions = [
  [/^(?:toma|tomale|medi|medile|controla|revisa) (?:el )?pulso(?: radial)?(?: al paciente)?$/,"crew_pulse"],
  [/^(?:toma|tomale|medi|medile|controla) (?:la )?(presion|tension)(?: arterial)?(?: al paciente)?$/,"crew_pressure"],
  [/^(?:lee|leeme|deci|decime|dame) (?:el monitor|los signos(?: vitales)?|las constantes)$/,"monitor"],
  [/^(?:solicita|pedi|pedir|solicito|necesito) (?:apoyo|refuerzos|otra unidad)$/,"recursos"],
  [/^reevalua(?:r)?(?: al paciente| a daniel)?$/,"reevaluar"],
  [/^(?:evalua|evaluar|busca|revisa) (?:si hay |la |el )?(?:sangrado|hemorragias?)$/,"assess_x"]
];
export function createCrew({snapshot,execute,record,notify,speak,now=Date.now}) {
  let pending=null;
  function reset(){pending=null}
  async function handle(raw,ctx){
    const s=snapshot();
    if(s.phase!=="running"){reset();return false}
    const normalized=clean(raw);
    const name=normalized.match(/^(apoll?o|sofia|sophia|central) /)?.[1];
    const q=normalized.slice(name?name.length+1:0).replace(/^por favor /,"").replace(/ por favor$/,"");
    async function reply(message,actor=name){
      notify(message);
      if(ctx.source==="voice" && ctx.isCurrent())await speak(message,actor?.startsWith("a")?"apollo":actor?.startsWith("s")?"sophia":"system");
      return true;
    }
    if(pending && (now()>pending.until||pending.events!==s.events.filter(e=>e.action!=="crew_result").length)){
      const expired=now()>pending.until;reset();
      return reply(expired?"La orden venció. Repetila para continuar.":"Cambió el caso. Volvé a indicar la intervención.");
    }
    if(pending&&/^(paso a paso|por pasos|guiame)$/.test(q)&&!pending.description){
      pending.parts=[];return reply("¿En qué región lo aplicarías?",pending.actor);
    }
    if(pending&&/^(opciones|ayuda|como respondo)$/.test(q)){
      return reply(pending.description?"Decí confirmar o cancelar.":"Decí paso a paso, o podés indicar la región, describir la maniobra y explicar qué observarías después. También podés cancelar.",pending.actor);
    }
    if(pending){
      const job=pending;reset();
      if(/^(cancelar|cancela|no|no lo hagas|cancelar comando)$/.test(q))return reply("Orden cancelada.");
      if(/^(pausa|detener voz|reiniciar|finalizar)/.test(q))return false;
      
      
      if(job.description){
        if(!/^(si|confirmo|confirmar|si confirmo|dale|ok|de acuerdo|si hacelo|adelante)$/.test(q))return reply("Orden descartada. Podés dar otra indicación.");
        const result=execute("control",{source:"voice-plan",tool:job.tool,description:job.description,actor:job.actor});
        return reply(result.detail,job.actor);
      }
      if(/^(?:no |cancel)/.test(q))return reply("Orden cancelada.");
      if(job.parts&&!name&&q&&!/[?¿]/.test(q)&&!/^confirm/.test(q)){
        job.parts.push(raw.slice(0,120));pending=job;
        if(job.parts.length===1)return reply("¿Qué maniobra harías con "+job.tool+"?",job.actor);
        if(job.parts.length===2)return reply("¿Cómo verificarías el resultado?",job.actor);
        job.description=job.parts.join(". ");delete job.parts;
        return reply("Registré los tres pasos. ¿Confirmás la maniobra? Decí confirmar o cancelar.",job.actor);
      }
      if(!q||/[?¿]/.test(q)||q.split(" ").length<3||name||/^(no |cancel|confirm|pausa)/.test(q)){
        pending=job;return reply("Describí la ubicación y la técnica en una frase, o decí cancelar.",job.actor);
      }
      pending={...job,description:raw.slice(0,400)};
      return reply("Registré tu explicación para revisión. ¿Confirmás simular el control con "+job.tool+"? Decí confirmar o cancelar.",job.actor);
    }
    if(/[?¿]/.test(raw))return false;
    if(/^(observo|reviso|evaluo|evalua|exploro|inspecciono) (la escena|el entorno)$/.test(q))
      return reply(arrival(s.scenario)+" Mirá alrededor y decí «En la escena observo», seguido de tu descripción.");
    const observation=raw.match(/^\s*(?:en la escena observo|registro en la escena|observo en la escena)[:, ]+(.+)/i);
    if(observation)return reply(record(observation[1])?"Observación de escena registrada.":"No se pudo registrar la observación.");
    const order=q.match(/^(?:controla|controlar|controlo|detene|frena|contene|trata|aplica|coloca|usa|pone)(?: (?:(?:la )?hemorragia|(?:el )?sangrado))?(?: con)? (?:un |una |el |la )?(torniquete|vendaje israeli|compresion(?: directa)?)$/);
    if(order){
      if(!s.bleeding)return reply("No hay sangrado activo en esta simulación. La orden no se inició.");
      if(s.attempts.some(a=>a.end>s.t))return reply("Ya hay una maniobra en curso.");
      pending={events:s.events.filter(e=>e.action!=="crew_result").length,actor:name||"apollo",tool:order[1].replace("israeli","israelí").replace("compresion","compresión"),until:now()+90000};
      return reply("¿Dónde y cómo lo aplicarías? Decí paso a paso para responder por partes. Describí también cómo verificarías el resultado. Podés decir cancelar.");
    }
    const id=actions.find(([pattern])=>pattern.test(q))?.[1];
    if(!id)return false;
    const result=execute(id,{actor:name});
    let message=result.detail;
    if(id==="monitor"&&result.ok&&s.scenario?.xr_model!=="aed"){
      const v=snapshot();
      message="Frecuencia cardíaca "+Math.round(v.hr)+", presión "+Math.round(v.sbp)+" sobre "+Math.round(v.dbp)+", saturación "+Math.round(v.spo2)+" por ciento.";
    }
    return reply(message);
  }
  return {handle,reset};
}

