// ACSA 7.2: optional synthetic speech; shares the existing bounded AI pilot quota.
const voices:Record<string,{voice:string,style:string}>={apollo:{voice:"Charon",style:"Natural Rioplatense Spanish. Calm, clear, confident adult instructor."},sophia:{voice:"Kore",style:"Natural Rioplatense Spanish. Warm, precise, thoughtful adult instructor."},patient:{voice:"Puck",style:"Natural Rioplatense Spanish. Adult fictional patient, subdued and slightly worried, clearly intelligible."}};
const allowedOrigins=new Set(["https://instructormap.github.io","https://yuna-academy.vercel.app","https://acsaedu.com.ar","https://www.acsaedu.com.ar"]);
Deno.serve(async req=>{
 const requestOrigin=req.headers.get("origin");
 if(requestOrigin!==null&&!allowedOrigins.has(requestOrigin))return new Response(null,{status:403,headers:{"Vary":"Origin","Cache-Control":"no-store"}});
 const origin=requestOrigin??"https://instructormap.github.io";
 const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
 const json=(status:number,state:string)=>new Response(JSON.stringify({state}),{status,headers:{...headers,"Content-Type":"application/json"}});
 const official=origin==="https://acsaedu.com.ar"||origin==="https://www.acsaedu.com.ar";
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST"||(req.headers.get("origin")&&req.headers.get("origin")!==origin))return json(403,"forbidden");
 const base=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),key=Deno.env.get("ACSA_GEMINI_API_KEY");
 const auth=req.headers.get("authorization")||"";if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth))return json(401,"signin");
 if(!base||!anon||!service)return json(503,"unavailable");
 try{
  const userResponse=await fetch(base+"/auth/v1/user",{headers:{apikey:anon,Authorization:auth},signal:AbortSignal.timeout(5000)});
  if(!userResponse.ok)return json(401,"signin");const user=await userResponse.json();if(!user.id||user.is_anonymous||!user.email_confirmed_at)return json(403,"signin");
  const raw=await req.text();if(raw.length>3000)return json(413,"invalid");let b;try{b=JSON.parse(raw)}catch{return json(400,"invalid")}
  if(!b||b.consent!==true||typeof b.who!=="string"||!Object.hasOwn(voices,b.who)||typeof b.text!=="string"||!b.text.trim()||b.text.length>450||typeof b.course!=="string"||!/^(paramedico|pru|tecc|roe|deportivo|rcp|trauma|sva|imv|rescate|pediatria|obstetricia|geriatria|pap|ciencias|instructor)$/.test(b.course)||(b.who==="patient"&&b.course!=="paramedico"))return json(400,"invalid");
  const entitlement=await fetch(base+"/rest/v1/acsa_private_assets?select=id&id=eq."+encodeURIComponent("course-"+b.course),{headers:{apikey:anon,Authorization:auth},signal:AbortSignal.timeout(5000)});
  if(!entitlement.ok)return json(403,"signin");const permitted=await entitlement.json();if(!Array.isArray(permitted)||permitted.length!==1)return json(403,"signin");
  if(!key)return json(503,"credential_missing");
  const model=Deno.env.get("ACSA_TTS_MODEL")||"gemini-3.8-flash-lite-tts";
  if(!["gemini-3.8-flash-lite-tts","gemini-3.8-flash-tts"].includes(model))return json(503,"invalid_model");
  const quota=await fetch(base+"/rest/v1/rpc/acsa_ai_reserve",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify({p_user:user.id}),signal:AbortSignal.timeout(5000)});
  if(!quota.ok)return json(503,"quota_unavailable");if(await quota.json()!==true)return json(429,"pilot_limit");
  const p=voices[b.who];const g=await fetch("https://generativelanguage.googleapis.com/v1beta/interactions",{method:"POST",headers:{"x-goog-api-key":key,"Content-Type":"application/json"},body:JSON.stringify({model,store:false,input:[{type:"user_input",content:[{type:"text",text:b.text.trim().replace(/[<>]/g,""),annotations:[{type:"speech_metadata",style:p.style}]}]}],response_format:{type:"audio"},generation_config:{speech_config:[{voice:p.voice}]}}),signal:AbortSignal.timeout(16000)});
  if(!g.ok)return json(g.status===429?429:502,"provider_unavailable");const result=await g.json();
  const audio=(Array.isArray(result.steps)?result.steps:[]).filter((s:any)=>s.type==="model_output").flatMap((s:any)=>Array.isArray(s.content)?s.content:[]).filter((p:any)=>p.type==="audio").at(-1)?.data;
  if(typeof audio!=="string"||audio.length>4000000)return json(502,"invalid_audio");
  const bytes=Uint8Array.from(atob(audio),c=>c.charCodeAt(0));if(bytes.length<44||String.fromCharCode(...bytes.slice(0,4))!=="RIFF"||String.fromCharCode(...bytes.slice(8,12))!=="WAVE")return json(502,"invalid_audio");
  return new Response(bytes,{headers:{...headers,"Content-Type":"audio/wav"}});
 }catch{return json(503,"unavailable")}
});