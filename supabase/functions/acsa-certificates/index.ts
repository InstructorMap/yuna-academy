const base=Deno.env.get("SUPABASE_URL")||"";
const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
async function call(path:string,method="GET",body?:unknown,token=service,prefer?:string){const r=await fetch(base+path,{method,headers:{apikey:service,Authorization:"Bearer "+token,"Content-Type":"application/json",...(prefer?{Prefer:prefer}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error("db_"+r.status);const text=await r.text();return text?JSON.parse(text):null}
async function user(req:Request){const bearer=req.headers.get("authorization");if(!bearer?.startsWith("Bearer "))return null;try{const u=await call("/auth/v1/user","GET",undefined,bearer.slice(7));return u?.id&&u.email_confirmed_at&&!u.is_anonymous?u:null}catch{return null}}
function uuid(s:unknown):s is string{return typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)}
function safeCourse(s:unknown):s is string{return typeof s==="string"&&/^[a-z0-9-]{1,80}$/.test(s)}
async function rpc(name:string,body:unknown){return call("/rest/v1/rpc/"+name,"POST",body)}
async function mp(path:string,method="GET",body?:unknown){const token=Deno.env.get("ACSA_MP_ACCESS_TOKEN");if(!token)throw Error("mp_unconfigured");const r=await fetch("https://api.mercadopago.com"+path,{method,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error("mp_"+r.status);return r.json()}
function paymentReady(){return Deno.env.get("ACSA_MP_LIVE_ENABLED")==="true"&&!!Deno.env.get("ACSA_MP_ACCESS_TOKEN")&&!!Deno.env.get("ACSA_MP_WEBHOOK_SECRET")&&/^[0-9]+$/.test(Deno.env.get("ACSA_MP_COLLECTOR_ID")||"")}
const allowedOrigins=new Set(["https://instructormap.github.io","https://yuna-academy.vercel.app","https://acsaedu.com.ar","https://www.acsaedu.com.ar"]);
Deno.serve(async req=>{
 const requestOrigin=req.headers.get("origin");
 if(requestOrigin!==null&&!allowedOrigins.has(requestOrigin))return new Response(null,{status:403,headers:{"Vary":"Origin","Cache-Control":"no-store"}});
 const origin=requestOrigin??"https://instructormap.github.io";
 const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
 function response(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}})}
 const official=origin==="https://acsaedu.com.ar"||origin==="https://www.acsaedu.com.ar";
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});if(req.method!=="POST")return response({error:"method"},405);
 try{const b=await req.json();
 if(b.action==="verify"){if(!uuid(b.code))return response({valid:false},400);const rows=await call("/rest/v1/acsa_certificates?code=eq."+b.code+"&select=course_title,hours,issued_at,revoked_at");const c=rows[0];return response(c?{valid:!c.revoked_at,issued:true,course:c.course_title,hours:c.hours,issued_at:c.issued_at,revoked:!!c.revoked_at}:{valid:false,issued:false})}
 const u=await user(req);if(!u)return response({error:"auth_required"},401);
 const admin=await call("/rest/v1/acsa_admins?user_id=eq."+u.id+"&select=user_id");const directors=b.action==="issue"&&!admin.length?await call("/rest/v1/acsa_staff_roles?user_id=eq."+u.id+"&role=eq.director&active=eq.true&select=user_id"):[];if(!admin.length&&!directors.length)return response({error:"forbidden"},403);
 if(b.action==="issue"&&uuid(b.user_id)&&safeCourse(b.course_id)&&typeof b.review_note==="string"&&b.review_note.trim().length>=10&&b.review_note.length<=2000){const id=await rpc("acsa_issue_certificate",{p_actor:u.id,p_user:b.user_id,p_course:b.course_id,p_note:b.review_note});return response({id})}
 if(b.action==="revoke"&&uuid(b.id)){const rows=await call("/rest/v1/acsa_certificates?id=eq."+b.id+"&revoked_at=is.null","PATCH",{revoked_at:new Date().toISOString()},service,"return=representation");return response({revoked:rows.length===1})}
 return response({error:"invalid_action"},400);
 }catch{return response({error:"certificate_unavailable"},409)}
});