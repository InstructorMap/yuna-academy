const base=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!;
const origins=new Set(["https://localhost","https://acsaedu.com.ar","https://www.acsaedu.com.ar","https://instructormap.github.io","https://yuna-academy.vercel.app"]);
const uuid=(v:unknown)=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const str=(v:unknown,min:number,max:number)=>typeof v==="string"&&v.trim().length>=min&&v.length<=max;
async function rest(path:string,body?:unknown,method?:string){const r=await fetch(base+"/rest/v1/"+path,{method:method||(body===undefined?"GET":"POST"),headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error("database");const t=await r.text();return t?JSON.parse(t):null}
const rpc=(name:string,b:unknown)=>rest("rpc/"+name,b);
Deno.serve(async req=>{
const origin=req.headers.get("origin");if(origin&&!origins.has(origin))return new Response(null,{status:403});
const h={"Access-Control-Allow-Origin":origin||"https://acsaedu.com.ar","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin","Content-Type":"application/json"};
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:h});
if(req.method==="OPTIONS")return new Response(null,{status:204,headers:h});if(req.method!=="POST")return json({error:"method"},405);
try{if(!base||!key||!anon)return json({error:"unavailable"},503);const auth=req.headers.get("authorization")||"";if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth))return json({error:"signin"},401);
const ur=await fetch(base+"/auth/v1/user",{headers:{apikey:anon,Authorization:auth},signal:AbortSignal.timeout(5000)});if(!ur.ok)return json({error:"signin"},401);const u=await ur.json();if(!uuid(u.id)||u.is_anonymous||!u.email_confirmed_at)return json({error:"signin"},401);
const a=await rpc("acsa_neural_training_access",{p_user:u.id});const allowed=a.director||(a.open&&a.slot!=null);
const raw=await req.text();if(raw.length>10000)return json({error:"invalid"},400);const b=JSON.parse(raw);
if(b.action==="access")return json({director:a.director,open:a.open,allowed,slot:a.slot});
if(b.action==="set_open"&&a.director&&typeof b.open==="boolean"){await rest("acsa_neural_settings?singleton=eq.true",{training_open:b.open,updated_at:new Date().toISOString()},"PATCH");return json({ok:true})}
if(!allowed)return json({error:"forbidden"},403);
if(b.action==="start"&&b.consent===true){
 if(b.scenario===undefined||b.scenario==="daniel-trauma-v1")return json({id:await rpc("acsa_neural_start",{p_user:u.id})});
 if(typeof b.scenario==="string"&&/^(hemorrhage|airway|respiratory|cardiac|neuro|shock|metabolic|toxic|thermal|trauma)-[1-5]$/.test(b.scenario))return json({id:await rpc("acsa_neural_start_xr",{p_user:u.id,p_scenario:b.scenario})});
 return json({error:"invalid_case"},400);
}
if(b.action==="turn"&&uuid(b.session)&&["apollo","sophia","daniel"].includes(b.agent)&&str(b.question,1,600)&&str(b.answer,1,1600)&&["local","gemini"].includes(b.engine)&&str(b.topic,0,80)&&Number.isInteger(b.second)&&b.second>=0&&b.second<=600)return json({id:await rpc("acsa_neural_save_turn",{p_user:u.id,p_session:b.session,p_agent:b.agent,p_question:b.question,p_answer:b.answer,p_engine:b.engine,p_topic:b.topic,p_second:b.second})});
if(b.action==="feedback"&&uuid(b.turn)&&["clinical_accuracy","safety","reasoning","communication","consistency"].includes(b.dimension)&&str(b.observation,1,4000)&&str(b.change,0,4000)&&typeof b.critical==="boolean")return json({id:await rpc("acsa_neural_submit_feedback",{p_user:u.id,p_turn:b.turn,p_dimension:b.dimension,p_observation:b.observation,p_change:b.change,p_critical:b.critical})});
if(b.action==="close"&&uuid(b.session)){await rest("acsa_neural_sessions?id=eq."+b.session+"&owner_id=eq."+u.id+"&closed_at=is.null",{closed_at:new Date().toISOString()},"PATCH");return json({ok:true})}
if(b.action==="history"){const sessions=await rest("acsa_neural_sessions?select=id,scenario,revision,created_at,closed_at&owner_id=eq."+u.id+"&order=created_at.desc&limit=20");return json({sessions})}
if(b.action==="history_turns"&&uuid(b.session)){const own=await rest("acsa_neural_sessions?select=id&id=eq."+b.session+"&owner_id=eq."+u.id);if(!own.length)return json({error:"forbidden"},403);return json({turns:await rest("acsa_neural_turns?select=id,agent,question,answer,engine,topic,case_second,created_at&session_id=eq."+b.session+"&order=created_at.asc&limit=100")})}
if(a.director&&b.action==="queue"){const rows=await rest("acsa_neural_review_queue?select=feedback_id,route,priority,state,acsa_neural_feedback(agent,dimension,observation,suggested_change,agent_revision,scenario_id,origin,status,created_at,acsa_neural_turns(question,answer,engine,case_second))&state=eq.queued&order=priority.desc&limit=100");return json({items:rows})}
if(a.director&&b.action==="review"&&uuid(b.id)&&str(b.note,10,2000)&&typeof b.accept==="boolean"){await rpc("acsa_neural_queue_review",{p_user:u.id,p_feedback:b.id,p_note:b.note,p_accept:b.accept});return json({ok:true})}
return json({error:"invalid"},400);
}catch{return json({error:"operation_unavailable"},409)}
});