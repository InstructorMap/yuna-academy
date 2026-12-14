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
 const u=await user(req);if(!u)return response({error:"auth_required"},401);
 let b:any;try{b=await req.json()}catch{return response({error:"invalid_body"},400)}
 if(b?.action==="diagnostic"){
  try{const admins=await call("/rest/v1/acsa_admins?select=user_id&user_id=eq."+encodeURIComponent(u.id));if(!Array.isArray(admins)||admins.length!==1)return response({error:"forbidden"},403);
   const configured=!!Deno.env.get("ACSA_MP_ACCESS_TOKEN"),webhook=!!Deno.env.get("ACSA_MP_WEBHOOK_SECRET"),collector=Deno.env.get("ACSA_MP_COLLECTOR_ID")||"",collectorConfigured=/^[0-9]+$/.test(collector),liveEnabled=Deno.env.get("ACSA_MP_LIVE_ENABLED")==="true";let apiReachable=false,collectorMatches=false;
   if(configured){try{const account=await mp("/users/me");apiReachable=!!account?.id;collectorMatches=apiReachable&&collectorConfigured&&String(account.id)===collector}catch{}}
   return response({configured,webhook,collectorConfigured,liveEnabled,apiReachable,collectorMatches,checkoutReady:configured&&webhook&&collectorConfigured&&liveEnabled&&apiReachable&&collectorMatches});
  }catch{return response({error:"diagnostic_unavailable"},503)}
 }
 if(!paymentReady())return response({error:"payments_not_configured"},503);
 let o:any=null;
 try{if(!safeCourse(b?.course_id))return response({error:"invalid_course"},400);
 o=await rpc("acsa_begin_order",{p_user:u.id,p_course:b.course_id});
 if(o.reuse){const url=new URL(o.checkout_url);if(url.protocol!=="https:"||!["www.mercadopago.com.ar","www.mercadopago.com","mercadopago.com.ar","mercadopago.com"].includes(url.hostname))throw Error("invalid_checkout");return response({order_id:o.id,checkout_url:url.href})}
 const collector=Deno.env.get("ACSA_MP_COLLECTOR_ID")!;
 // Bind merchant before creating preference. Fail closed on ambiguity, do not auto-retry a charge.
 await call("/rest/v1/acsa_orders?id=eq."+o.id+"&status=eq.creating","PATCH",{collector_id:collector});
 const back=official?"https://acsaedu.com.ar/pagos.html":origin==="https://yuna-academy.vercel.app"?"https://yuna-academy.vercel.app/acsa/pagos.html":"https://instructormap.github.io/yuna-academy/acsa/pagos.html";
 const pref=await mp("/checkout/preferences","POST",{items:[{id:o.course_id,title:"ACSA - "+o.course_id,quantity:1,currency_id:"ARS",unit_price:o.amount_cents/100}],external_reference:o.id,notification_url:base+"/functions/v1/acsa-mp-webhook",back_urls:{success:back,pending:back,failure:back},auto_return:"approved",expires:true,expiration_date_from:new Date().toISOString(),expiration_date_to:o.expires_at,payment_methods:{installments:o.max_installments}});
 if(String(pref.collector_id)!==collector||typeof pref.id!=="string"||typeof pref.init_point!=="string")throw Error("merchant_mismatch");
 const url=new URL(pref.init_point);if(url.protocol!=="https:"||!["www.mercadopago.com.ar","www.mercadopago.com","mercadopago.com.ar","mercadopago.com"].includes(url.hostname))throw Error("invalid_checkout");
 const rows=await call("/rest/v1/acsa_orders?id=eq."+o.id+"&status=eq.creating","PATCH",{status:"checkout",preference_id:pref.id,checkout_url:url.href},service,"return=representation");if(rows?.length!==1)throw Error("order_state");
 return response({order_id:o.id,checkout_url:url.href});
 }catch(e){if(o&&!o.reuse){try{await call("/rest/v1/acsa_orders?id=eq."+o.id+"&status=eq.creating","PATCH",{status:"review"})}catch{}}return response({error:"checkout_unavailable_or_review"},409)}
});