const base=Deno.env.get("SUPABASE_URL")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
async function call(path:string,method="GET",body?:unknown,token=service){const r=await fetch(base+path,{method,headers:{apikey:service,Authorization:"Bearer "+token,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error("upstream_"+r.status);const t=await r.text();return t?JSON.parse(t):null}
const rpc=(name:string,body:unknown)=>call("/rest/v1/rpc/"+name,"POST",body);
const validEmail=(s:unknown):s is string=>typeof s==="string"&&s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const allowedOrigins=new Set(["https://instructormap.github.io","https://yuna-academy.vercel.app","https://acsaedu.com.ar","https://www.acsaedu.com.ar"]);
Deno.serve(async req=>{
 const requestOrigin=req.headers.get("origin");
 if(requestOrigin!==null&&!allowedOrigins.has(requestOrigin))return new Response(null,{status:403,headers:{"Vary":"Origin","Cache-Control":"no-store"}});
 const origin=requestOrigin??"https://instructormap.github.io";
 const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
 const res=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
 const official=origin==="https://acsaedu.com.ar"||origin==="https://www.acsaedu.com.ar";
 const invitePage=official?"https://acsaedu.com.ar/activar-personal.html":origin==="https://yuna-academy.vercel.app"?"https://yuna-academy.vercel.app/acsa/activar-personal.html":"https://instructormap.github.io/yuna-academy/acsa/activar-personal.html";
if(req.method==="OPTIONS")return new Response(null,{headers:cors});if(req.method!=="POST")return res({error:"method"},405);
const bearer=req.headers.get("authorization");if(!bearer?.startsWith("Bearer "))return res({error:"auth_required"},401);
let u;try{u=await call("/auth/v1/user","GET",undefined,bearer.slice(7))}catch{return res({error:"auth_required"},401)}
if(!u?.id||!u.email_confirmed_at||u.is_anonymous)return res({error:"auth_required"},401);
try{
const raw=await req.text();if(raw.length>20000)return res({error:"invalid_input"},400);const b=JSON.parse(raw);
if(b.action==="support"){try{return res(await rpc("acsa_support_snapshot",{p_actor:u.id}))}catch{return res({error:"forbidden"},403)}}
const admins=await call("/rest/v1/acsa_admins?user_id=eq."+encodeURIComponent(u.id)+"&select=user_id");if(!admins.length)return res({error:"forbidden"},403);
if(b.action==="list")return res({people:await rpc("acsa_personnel_directory_v2",{p_actor:u.id,p_email:null})});
if(!validEmail(b.email))return res({error:"invalid_email"},400);const email=b.email.trim().toLowerCase();
const lookup=async()=>{const rows=await rpc("acsa_personnel_directory_v2",{p_actor:u.id,p_email:email});return rows[0]||null};
let person=await lookup();
if(b.action==="lookup")return res({person});
if(b.action==="renew"){if(!person||person.superadmin||person.id===u.id||!(person.director||person.coordinator||person.courses?.length||person.tutor_courses?.length))return res({error:"invalid_personnel"},400);const generated=await call("/auth/v1/admin/generate_link","POST",{type:person.confirmed?"recovery":"invite",email,options:{redirect_to:invitePage}});const token=generated.hashed_token||generated.properties?.hashed_token;if(typeof token!=="string"||!/^[a-zA-Z0-9_-]{20,256}$/.test(token))return res({error:"link_unavailable"},409);return res({invite:invitePage+"#token="+encodeURIComponent(token)+"&type="+(person.confirmed?"recovery":"invite")})}
if(b.action!=="save")return res({error:"invalid_action"},400);
if(typeof b.name!=="string"||b.name.trim().length<2||b.name.trim().length>120||typeof b.director!=="boolean"||!Array.isArray(b.courses)||b.courses.length>100||!b.courses.every((c:unknown)=>typeof c==="string"&&/^[a-z0-9-]{1,80}$/.test(c)))return res({error:"invalid_input"},400);
if(person?.superadmin||person?.id===u.id)return res({error:"protected_superadmin"},403);
const coordinator=b.coordinator===undefined?!!person?.coordinator:b.coordinator;const tutorCourses=b.tutor_courses===undefined?(person?.tutor_courses||[]):b.tutor_courses;if(typeof coordinator!=="boolean"||!Array.isArray(tutorCourses)||tutorCourses.length>100||!tutorCourses.every((c:unknown)=>typeof c==="string"&&/^[a-z0-9-]{1,80}$/.test(c)))return res({error:"invalid_input"},400);const courses=[...new Set(b.courses)] as string[];
const valid=await call("/rest/v1/acsa_courses?select=id");if([...courses,...tutorCourses].some(c=>!valid.some((v:{id:string})=>v.id===c)))return res({error:"invalid_course"},400);
let invite:string|null=null,created=false;
if(!person){
if(!b.director&&!coordinator&&!courses.length&&!tutorCourses.length)return res({error:"role_required"},400);
if(b.create!==true)return res({error:"lookup_required"},409);
const generated=await call("/auth/v1/admin/generate_link","POST",{type:"invite",email,data:{display_name:b.name.trim()}});
const token=generated.hashed_token||generated.properties?.hashed_token;
person=await lookup();if(!person)return res({error:"account_created_verify"},409);
created=true;
if(typeof token==="string"&&/^[a-zA-Z0-9_-]{20,256}$/.test(token))invite=invitePage+"#token="+encodeURIComponent(token);
}else if(b.create===true)return res({error:"account_exists_lookup_again"},409);
if(b.expected_id&&b.expected_id!==person.id)return res({error:"account_changed"},409);
try{await rpc("acsa_personnel_save_v2",{p_actor:u.id,p_user:person.id,p_name:b.name.trim(),p_director:b.director,p_courses:courses,p_coordinator:coordinator,p_tutor_courses:tutorCourses})}catch{return res({error:created?"account_created_roles_pending":"save_failed",created,invite},409)}
return res({person:await lookup(),created,invite,activation_pending:created&&!invite});
}catch{return res({error:"personnel_unavailable"},409)}
});