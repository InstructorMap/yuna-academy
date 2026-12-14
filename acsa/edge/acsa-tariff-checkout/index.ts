const base=Deno.env.get("SUPABASE_URL")||"";
const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
async function call(path:string,method="GET",body?:unknown,token=service,prefer?:string){const r=await fetch(base+path,{method,headers:{apikey:service,Authorization:"Bearer "+token,"Content-Type":"application/json",...(prefer?{Prefer:prefer}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error("db_"+r.status);const text=await r.text();return text?JSON.parse(text):null}
async function user(req:Request){const bearer=req.headers.get("authorization");if(!bearer?.startsWith("Bearer "))return null;try{const u=await call("/auth/v1/user","GET",undefined,bearer.slice(7));return u?.id&&u.email_confirmed_at&&!u.is_anonymous?u:null}catch{return null}}
function uuid(s:unknown):s is string{return typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)}
function safeCourse(s:unknown):s is string{return typeof s==="string"&&/^[a-z0-9-]{1,80}$/.test(s)}
async function rpc(name:string,body:unknown){return call("/rest/v1/rpc/"+name,"POST",body)}
async function mp(path:string,method="GET",body?:unknown){const token=Deno.env.get("ACSA_MP_ACCESS_TOKEN");if(!token)throw Error("mp_unconfigured");const r=await fetch("https://api.mercadopago.com"+path,{method,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error("mp_"+r.status);return r.json()}
function paymentReady(){return Deno.env.get("ACSA_TARIFF_LIVE_ENABLED")==="true"&&!!Deno.env.get("ACSA_MP_ACCESS_TOKEN")&&!!Deno.env.get("ACSA_MP_WEBHOOK_SECRET")&&/^[0-9]+$/.test(Deno.env.get("ACSA_MP_COLLECTOR_ID")||"")}

// Independent tariff path. Production is disabled until an explicit deployment review.
const releaseApproved=false;
function allowedUrl(value:string){const u=new URL(value);if(u.protocol!=="https:"||!["www.mercadopago.com.ar","www.mercadopago.com","mercadopago.com.ar","mercadopago.com"].includes(u.hostname)||u.username||u.password)throw Error("invalid_checkout");return u.href}
const allowedOrigins=new Set(["https://instructormap.github.io","https://yuna-academy.vercel.app","https://acsaedu.com.ar","https://www.acsaedu.com.ar"]);
Deno.serve(async req=>{
 const requestOrigin=req.headers.get("origin");
 if(requestOrigin!==null&&!allowedOrigins.has(requestOrigin))return new Response(null,{status:403,headers:{"Vary":"Origin","Cache-Control":"no-store"}});
 const origin=requestOrigin??"https://yuna-academy.vercel.app";
 const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
 function response(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}})}
 const official=origin==="https://acsaedu.com.ar"||origin==="https://www.acsaedu.com.ar";
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});if(req.method!=="POST")return response({error:"method"},405);
 const u=await user(req);if(!u)return response({error:"auth_required"},401);
 let b:any;try{b=await req.json()}catch{return response({error:"invalid_body"},400)}
 if(b?.action==="diagnostic"){
  try{const admins=await call("/rest/v1/acsa_admins?select=user_id&user_id=eq."+encodeURIComponent(u.id));if(!Array.isArray(admins)||admins.length!==1)return response({error:"forbidden"},403);
   const configured=!!Deno.env.get("ACSA_MP_ACCESS_TOKEN"),webhook=!!Deno.env.get("ACSA_MP_WEBHOOK_SECRET"),collector=Deno.env.get("ACSA_MP_COLLECTOR_ID")||"",collectorConfigured=/^[0-9]+$/.test(collector),liveEnabled=Deno.env.get("ACSA_TARIFF_LIVE_ENABLED")==="true";let apiReachable=false,collectorMatches=false;
   if(configured){try{const a=await mp("/users/me");apiReachable=!!a?.id;collectorMatches=apiReachable&&collectorConfigured&&String(a.id)===collector}catch{}}
   return response({configured,webhook,collectorConfigured,liveEnabled,apiReachable,collectorMatches,releaseApproved,checkoutReady:releaseApproved&&paymentReady()&&collectorMatches});
  }catch{return response({error:"diagnostic_unavailable"},503)}
 }
 if(!releaseApproved||!paymentReady())return response({error:"tariff_checkout_disabled"},503);
 let o:any=null;
 try{
  if(b?.action==="contract"){if(!safeCourse(b.course_id)||!["monthly","full"].includes(b.mode))return response({error:"invalid_contract"},400);
   const id=await rpc("acsa_tariff_create_contract",{p_user:u.id,p_course:b.course_id,p_mode:b.mode});return response({contract_id:id});}
  if(b?.action!=="checkout"||!uuid(b.charge_id))return response({error:"invalid_charge"},400);
  const collector=Deno.env.get("ACSA_MP_COLLECTOR_ID")!;
  const account=await mp("/users/me");if(String(account?.id)!==collector)throw Error("merchant_mismatch");
  o=await rpc("acsa_tariff_begin_order",{p_user:u.id,p_charge:b.charge_id});
  if(!uuid(o.id)||!Number.isSafeInteger(Number(o.amount_cents))||Number(o.amount_cents)<=0)throw Error("invalid_order");
  if(o.reuse)return response({order_id:o.id,checkout_url:allowedUrl(o.checkout_url)});
  const path="/rest/v1/acsa_tariff_orders?id=eq."+o.id+"&status=eq.creating";
  const bound=await call(path,"PATCH",{collector_id:collector},service,"return=representation");if(bound?.length!==1)throw Error("order_state");
  const concept=({registration:"Inscripción",installment:"Cuota académica",gda:"GDA",full:"Pago total"} as Record<string,string>)[o.concept];if(!concept)throw Error("concept");
  const back=official?"https://acsaedu.com.ar/aranceles.html":origin==="https://instructormap.github.io"?"https://instructormap.github.io/yuna-academy/acsa/aranceles.html":"https://yuna-academy.vercel.app/acsa/aranceles.html";
  const pref=await mp("/checkout/preferences","POST",{items:[{id:o.id,title:"ACSA - "+o.course_id+" - "+concept+(o.concept==="installment"?" "+o.sequence:""),quantity:1,currency_id:"ARS",unit_price:Number(o.amount_cents)/100}],external_reference:o.id,notification_url:base+"/functions/v1/acsa-tariff-webhook",back_urls:{success:back,pending:back,failure:back},auto_return:"approved",expires:true,expiration_date_from:new Date().toISOString(),expiration_date_to:o.expires_at,payment_methods:{installments:1}});
  if(String(pref.collector_id)!==collector||typeof pref.id!=="string")throw Error("merchant_mismatch");const href=allowedUrl(pref.init_point);
  const rows=await call(path,"PATCH",{status:"checkout",preference_id:pref.id,checkout_url:href},service,"return=representation");if(rows?.length!==1)throw Error("order_state");
  return response({order_id:o.id,checkout_url:href});
 }catch{if(o&&!o.reuse&&uuid(o.id)){try{await call("/rest/v1/acsa_tariff_orders?id=eq."+o.id+"&status=eq.creating","PATCH",{status:"review"})}catch{}}return response({error:"tariff_checkout_unavailable_or_review"},409)}
});