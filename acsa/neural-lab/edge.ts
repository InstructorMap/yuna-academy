const base=Deno.env.get("SUPABASE_URL")!, key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, anon=Deno.env.get("SUPABASE_ANON_KEY")!;
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const profiles=["medico","enfermero","tem_paramedico","instructor","estudiante_avanzado"];
async function rest(path:string,method="GET",body?:unknown){
 const r=await fetch(base+"/rest/v1/"+path,{method,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",...(method==="PATCH"?{Prefer:"return=minimal"}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 if(!r.ok)throw Error("db");const t=await r.text();return t?JSON.parse(t):null;
}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});
 if(req.method!=="POST")return json({error:"method"},405);
 try{
 if(!base||!key||!anon)return json({error:"unavailable"},503);
 const auth=req.headers.get("Authorization")||"";
 if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth))return json({error:"signin"},401);
 const ar=await fetch(base+"/auth/v1/user",{headers:{apikey:anon,Authorization:auth}});
 if(!ar.ok)return json({error:"signin"},401);
 const u=await ar.json();if(!u.id||u.is_anonymous||!u.email_confirmed_at)return json({error:"signin"},401);
 const id=encodeURIComponent(u.id);
 const [admins,staff]=await Promise.all([rest("acsa_admins?select=user_id&user_id=eq."+id+"&limit=1"),rest("acsa_staff_roles?select=user_id&user_id=eq."+id+"&active=eq.true&role=eq.director&limit=1")]);
 const director=admins.length>0||staff.length>0;
 const raw=await req.text();if(raw.length>7000)return json({error:"invalid"},400);
 let b;try{b=JSON.parse(raw)}catch{return json({error:"invalid"},400)}
 if(b.action==="overview"){
  const overview=await rest("rpc/acsa_neural_overview","POST",{});
  const own=await rest("acsa_neural_applications?select=profile,status,created_at&user_id=eq."+id+"&limit=1");
  if(!director)return json({director:false,applications_open:overview.applications_open,slots:overview.slots,own:own[0]||null});
  const applications=await rest("acsa_neural_applications?select=user_id,display_name,profile,motivation,status,created_at&status=eq.submitted&order=created_at.asc&limit=100");
  let evolution=null;try{evolution=await rest("rpc/acsa_neural_evolution","POST",{});}catch{/* preserve the existing admissions module */}return json({director:true,...overview,evolution,applications,own:own[0]||null});
 }
 if(b.action==="apply"){
  if(b.consent!==true||!profiles.includes(b.profile)||typeof b.name!=="string"||b.name.trim().length<2||b.name.length>120||typeof b.motivation!=="string"||b.motivation.trim().length<10||b.motivation.length>1200)return json({error:"invalid"},400);
  await rest("rpc/acsa_neural_submit","POST",{p_user:u.id,p_name:b.name.trim(),p_profile:b.profile,p_motivation:b.motivation.trim()});return json({ok:true});
 }
 if(!director)return json({error:"forbidden"},403);
 if(b.action==="set_open"&&typeof b.open==="boolean"){
  await rest("acsa_neural_settings?singleton=eq.true","PATCH",{applications_open:b.open,updated_at:new Date().toISOString()});return json({ok:true});
 }
 if(b.action==="review"&&typeof b.accept==="boolean"&&typeof b.user==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.user)){
  await rest("rpc/acsa_neural_review","POST",{p_actor:u.id,p_user:b.user,p_accept:b.accept});return json({ok:true});
 }
 return json({error:"invalid"},400);
 }catch{return json({error:"operation_unavailable"},409)}
});