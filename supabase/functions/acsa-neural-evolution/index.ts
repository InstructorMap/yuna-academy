const base=Deno.env.get("SUPABASE_URL")!,key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!;
const origins=new Set(["https://acsaedu.com.ar","https://www.acsaedu.com.ar","https://instructormap.github.io","https://yuna-academy.vercel.app"]);
const uuid=(v:unknown)=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const str=(v:unknown,min:number,max:number)=>typeof v==="string"&&v.trim().length>=min&&v.length<=max;
const grade=(v:unknown)=>Number.isInteger(v)&&Number(v)>=0&&Number(v)<=100;
async function rest(path:string,body?:unknown){const r=await fetch(base+"/rest/v1/"+path,{method:body===undefined?"GET":"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error("db");const t=await r.text();return t?JSON.parse(t):null}
const rpc=(name:string,b:unknown)=>rest("rpc/"+name,b);
Deno.serve(async req=>{
 const origin=req.headers.get("origin");if(origin&&!origins.has(origin))return new Response(null,{status:403});
 const h={"Access-Control-Allow-Origin":origin||"https://acsaedu.com.ar","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin","Content-Type":"application/json"};
 const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:h});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:h});if(req.method!=="POST")return json({error:"method"},405);
 try{if(!base||!key||!anon)return json({error:"unavailable"},503);
 const auth=req.headers.get("authorization")||"";if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth))return json({error:"signin"},401);
 const ur=await fetch(base+"/auth/v1/user",{headers:{apikey:anon,Authorization:auth},signal:AbortSignal.timeout(5000)});if(!ur.ok)return json({error:"signin"},401);const u=await ur.json();if(!uuid(u.id)||u.is_anonymous||!u.email_confirmed_at)return json({error:"signin"},401);
 const access=await rpc("acsa_neural_training_access",{p_user:u.id});if(!access.director)return json({error:"forbidden"},403);
 const raw=await req.text();if(raw.length>15000)return json({error:"invalid"},400);const b=JSON.parse(raw);
 if(b.action==="overview")return json(await rpc("acsa_neural_evolution",{}));
 if(b.action==="turns"){
  const turns=await rest("acsa_neural_turns?select=id,agent,question,answer,engine,case_second,topic,acsa_neural_sessions!inner(revision,scenario)&acsa_neural_sessions.owner_id=neq."+u.id+"&order=created_at.desc&limit=100");
  const own=await rest("acsa_neural_evaluations?select=turn_id&rubric_revision=eq.rubric-v1&evaluator_id=eq."+u.id+"&limit=1000");
  const seen=new Set(own.map((v:any)=>v.turn_id));return json({items:turns.filter((t:any)=>!seen.has(t.id))});
 }
 if(b.action==="evaluate"&&uuid(b.turn)&&[b.accuracy,b.safety,b.reasoning,b.communication,b.consistency].every(grade)&&typeof b.critical==="boolean"&&str(b.note,10,2000))return json({id:await rpc("acsa_neural_evaluate",{p_actor:u.id,p_turn:b.turn,p_accuracy:b.accuracy,p_safety:b.safety,p_reasoning:b.reasoning,p_communication:b.communication,p_consistency:b.consistency,p_critical:b.critical,p_note:b.note})});
 if(b.action==="proposals"){
  const [feedback,proposals,sources]=await Promise.all([rest("acsa_neural_feedback?select=id,agent,agent_revision,scenario_id,dimension,observation,suggested_change&status=eq.reviewing&order=created_at.desc&limit=100"),rest("acsa_neural_proposals?select=id,feedback_id,agent,base_revision,kind,proposal,test_plan,state,source_id,author_id,review_note,acsa_neural_feedback(scenario_id)&order=created_at.desc&limit=200"),rest("acsa_neural_sources?select=id,title&review_status=eq.approved&order=title&limit=200")]);
  const ids=new Set(proposals.map((v:any)=>v.feedback_id));return json({feedback:feedback.filter((f:any)=>!ids.has(f.id)),proposals:proposals.map(({author_id,...v}:any)=>({...v,can_review:author_id!==u.id&&v.state==="candidate"})),sources});
 }
 if(b.action==="propose"&&uuid(b.feedback)&&["communication","clinical","simulation","pedagogy"].includes(b.kind)&&str(b.proposal,10,4000)&&str(b.test,10,4000)&&(b.source===null||uuid(b.source)))return json({id:await rpc("acsa_neural_propose",{p_actor:u.id,p_feedback:b.feedback,p_kind:b.kind,p_proposal:b.proposal,p_source:b.source,p_test:b.test})});
 if(b.action==="review"&&uuid(b.id)&&typeof b.accept==="boolean"&&str(b.note,10,2000)){await rpc("acsa_neural_proposal_review",{p_actor:u.id,p_id:b.id,p_accept:b.accept,p_note:b.note});return json({ok:true})}
 if(b.action==="gate"&&["browser","auth","pdf","voice","provider","research_protocol","arm"].includes(b.gate)&&typeof b.confirm==="boolean"&&str(b.note,10,2000)){await rpc("acsa_neural_gate",{p_actor:u.id,p_gate:b.gate,p_confirm:b.confirm,p_note:b.note});return json({ok:true})}
 return json({error:"invalid"},400);
 }catch{return json({error:"operation_unavailable"},409)}
});