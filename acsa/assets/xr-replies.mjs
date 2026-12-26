import {libraryCaseId} from "./clinical-coach.mjs?v=1";
// Only the server may select a released, exact-match local variant.
async function digest(value){
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function reviewed(db,who,topic,question,answer,state,remote=false){
 const library=state?.scenario?.library&&libraryCaseId(state.scenario.id);
 if(remote||(state?.scenario&&!library)||state?.phase!=="running"||topic==="silent")return answer;
 const controller=new AbortController();
 let timer;
 try{
  const [q,a]=await Promise.all([digest(question.trim()),digest(answer)]);
  const result=await Promise.race([
   db.rpc(library?"acsa_xr_library_reviewed_reply":"acsa_xr_reviewed_reply",{...(library?{p_scenario:state.scenario.id}:{}),p_agent:who==="patient"?"daniel":who,p_topic:topic,p_question_hash:q,p_answer_hash:a}).abortSignal(controller.signal),
   new Promise(resolve=>{timer=setTimeout(()=>{resolve(null);controller.abort()},750)})
  ]);
  const value=result?.data;
  return !result?.error&&typeof value==="string"&&value.trim()&&value.length<=1600?value.trim():answer;
 }catch{return answer}finally{clearTimeout(timer)}
}
export const fields={
 age:["Edad",/edad|anos tenes|cuantos anos/],
 allergies:["Alergias",/alerg/],
 medication:["Medicación habitual",/medic|remedio|pastilla/],
 history:["Antecedentes",/antecedent|enfermed|patologia/],
 meal:["Última ingesta",/comiste|bebiste|ultima (comida|ingesta)/],
 mechanism:["Qué pasó",/que (te )?paso|accidente|mecanismo|ocurr/],
 timing:["Cuándo empezó",/desde cuando|hace cuanto|cuando (empezo|fue)/],
 location:["Dónde duele",/donde.*(dolor|duele)|en que parte/]
};
export function caseFact(q,s){
 const history=s.scenario?.patient_history;
 const matches=Object.entries(fields).filter(([, [,pattern]])=>pattern.test(q));
 if(history&&matches.length){
  return {topic:matches[0][0],text:matches.map(([key])=>{
   const value=history[key];
   return typeof value==="string"&&value.trim()?value.trim().slice(0,100):"No tengo ese dato en este escenario.";
  }).join(" ")};
 }
 const last=s.dialogue?.findLast(x=>x.who==="patient");
 if(last&&/^(?:y )?(?:ahora|como sigue|que cambio|sigue igual|como te sentis ahora)[?.! (]|^(?:y )?ahora$/.test(q.replace(/^[¿ ]+/,""))){
  const actions=(s.events||[]).slice((s.events||[]).findLastIndex(e=>e.action==="dialogo"&&e.detail?.startsWith("PATIENT:"))+1);
  const control=actions.some(e=>e.action==="control")&&!s.bleeding;
  if(actions.some(e=>e.action==="oxygen_on")&&s.equipment?.oxygen)return {topic:"breathing",text:(control?"Ya no veo que salga sangre. ":"")+"Siento el oxígeno. "+(s.stress>.55?"Todavía me cuesta respirar.":"Puedo hablar.")};
  if(control)return {topic:"injury",text:"Ya no veo que salga sangre."};
 }
}
