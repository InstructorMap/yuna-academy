// ACSA uses ASARI PayHub for provider diagnostics; no local MP secrets or fallback.
// Signed live checkout is isolated from the read-only evidence gateway.
const base=Deno.env.get("SUPABASE_URL")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const hub="https://udvpgthitdxtkicenits.supabase.co/functions/v1/payhub-acsa-gateway";
const releaseApproved=true;
const live="https://udvpgthitdxtkicenits.supabase.co/functions/v1/payhub-acsa-live";
const safeCourse=(s:unknown):s is string=>typeof s==="string"&&/^[a-z0-9-]{1,80}$/.test(s);
async function serviceCall(path:string,method="GET",body?:unknown,prefer?:string){
 const r=await fetch(base+path,{method,headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json",...(prefer?{Prefer:prefer}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:"error",signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error("db_"+r.status);const t=await r.text();return t?JSON.parse(t):null;
}
const rpc=(name:string,body:unknown)=>serviceCall("/rest/v1/rpc/"+name,"POST",body);
async function bridge(b:unknown){
 const raw=JSON.stringify(b),t=String(Date.now()),sig=await rpc("acsa_payhub_bridge_mac",{p_payload:"acsa-to-payhub\n"+t+"\n"+raw});
 if(typeof sig!=="string"||!(/^[a-f0-9]{64}$/).test(sig))throw Error("bridge_signature");
 const r=await fetch(live,{method:"POST",headers:{"Content-Type":"application/json","x-acsa-time":t,"x-acsa-signature":sig},body:raw,redirect:"error",signal:AbortSignal.timeout(45000)});
 if(!r.ok)throw Error("hub_"+r.status);return r.json();
}
function checkoutURL(v:unknown){if(typeof v!=="string")throw Error("checkout");const u=new URL(v);if(u.protocol!=="https:"||u.username||u.password||!["www.mercadopago.com.ar","mercadopago.com.ar","www.mercadopago.com","mercadopago.com"].includes(u.hostname))throw Error("checkout");return u.href}
async function bindCheckout(o:any){
 if(!uuid(o.id)||!Number.isSafeInteger(o.amount_cents)||o.amount_cents<=0)throw Error("order");
 const d=await bridge({action:"create",kind:"tariff",order_id:o.id,amount_cents:o.amount_cents,installments:1,expires_at:o.expires_at});
 if(d.order_id!==o.id||typeof d.collector_id!=="string"||!(/^[0-9]+$/).test(d.collector_id)||typeof d.preference_id!=="string")throw Error("preference");
 const href=checkoutURL(d.checkout_url);
 if(o.reuse){if(o.collector_id!==d.collector_id||o.preference_id!==d.preference_id||checkoutURL(o.checkout_url)!==href)throw Error("reuse_mismatch")}
 else {const rows=await serviceCall("/rest/v1/acsa_tariff_orders?id=eq."+o.id+"&status=eq.creating","PATCH",{status:"checkout",collector_id:d.collector_id,preference_id:d.preference_id,checkout_url:href},"return=representation");if(rows?.length!==1)throw Error("binding")}
 return {order_id:o.id,checkout_url:href};
}
const origins=new Set(["https://instructormap.github.io","https://yuna-academy.vercel.app","https://acsa-academy.vercel.app","https://acsaedu.com.ar","https://www.acsaedu.com.ar"]);
const uuid=(s:unknown):s is string=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
async function db(path:string,bearer:string){const r=await fetch(base+path,{method:"GET",headers:{apikey:service,Authorization:bearer},redirect:"error",signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error("db_"+r.status);return r.json()}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin");
 if(origin&&!origins.has(origin))return new Response(null,{status:403,headers:{"Cache-Control":"no-store","Vary":"Origin"}});
 const cors={"Access-Control-Allow-Origin":origin||"https://acsaedu.com.ar","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
 const response=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});if(req.method!=="POST")return response({error:"method"},405);
 const bearer=req.headers.get("authorization");if(!bearer?.startsWith("Bearer "))return response({error:"auth_required"},401);
 let u:any;try{u=await db("/auth/v1/user",bearer)}catch{return response({error:"auth_required"},401)}
 if(!uuid(u?.id)||!u.email_confirmed_at||u.is_anonymous)return response({error:"auth_required"},401);
 let b:any;try{b=await req.json()}catch{return response({error:"invalid_body"},400)}
 if(!["diagnostic","verify_payment","create_contract","checkout","mixed_checkout"].includes(b?.action))return response({error:"invalid_action"},400);
 if(b.action==="create_contract"||b.action==="checkout"||b.action==="mixed_checkout"){
  if(b.action==="create_contract"&&(!safeCourse(b.course_id)||!["monthly","full","flexible"].includes(b.mode)||(b.mode==="flexible"&&b.course_id!=="paramedico")||b.confirmation!=="ACEPTO ARANCEL"))return response({error:"invalid_contract"},400);
  if(b.action==="checkout"&&(!uuid(b.charge_id)||b.confirmation!=="CONTINUAR A MERCADO PAGO"))return response({error:"invalid_charge"},400);
  if(b.action==="mixed_checkout"&&(!uuid(b.charge_id)||!uuid(b.request_key)||!Number.isSafeInteger(b.credit_cents)||b.credit_cents<=0||b.confirmation!=="ACEPTO PAGO COMBINADO"))return response({error:"invalid_mixed_charge"},400);
  let o:any=null;
  try{
   if(b.action==="create_contract"&&b.mode==="flexible"){const q=await rpc("acsa_flex_public_plan",{});if(q?.checkout_enabled!==true)return response({error:"flex_pilot_closed"},503)}
   const d=await bridge({action:"diagnostic"});if(d.checkoutReady!==true)return response({error:"payments_not_ready"},503);
   if(b.action==="create_contract"){const id=await rpc("acsa_tariff_create_contract",{p_user:u.id,p_course:b.course_id,p_mode:b.mode});if(!uuid(id))throw Error("contract");return response({contract_id:id})}
   o=b.action==="mixed_checkout"?await rpc("acsa_mixed_checkout_start",{p_actor:u.id,p_charge:b.charge_id,p_credit:b.credit_cents,p_key:b.request_key}):await rpc("acsa_tariff_begin_order",{p_user:u.id,p_charge:b.charge_id});
   return response(await bindCheckout(o));
  }catch{if(o&&!o.reuse&&uuid(o.id))await serviceCall("/rest/v1/acsa_tariff_orders?id=eq."+o.id+"&status=eq.creating","PATCH",{status:"review"}).catch(()=>{});return response({error:"checkout_unavailable_or_review"},409)}
 }
 if(b.action==="verify_payment"&&!uuid(b.orderId))return response({error:"invalid_order"},400);
 try{
 const admins=await db("/rest/v1/acsa_admins?select=user_id&user_id=eq."+u.id,bearer);
 if(!Array.isArray(admins)||admins.length!==1||admins[0].user_id!==u.id)return response({error:"forbidden"},403);
 if(b.action==="verify_payment"){
  const r=await fetch(hub,{method:"POST",headers:{Authorization:bearer,"Content-Type":"application/json"},body:JSON.stringify({action:"verify_payment",orderId:b.orderId}),redirect:"error",signal:AbortSignal.timeout(45000)});
  if(r.status===404)return response({error:"order_not_bound"},404);if(!r.ok)return response({error:"provider_verification_unavailable"},r.status===409?409:503);
  const d=await r.json();
  if(d.provider!=="asari-payhub"||d.project!=="acsa"||d.orderId!==b.orderId||d.matched!==true||d.executable!==false||!["approved","partial_refund","refunded","charged_back","review"].includes(d.classification)||!Number.isSafeInteger(d.amountCents)||d.amountCents<=0||!Number.isSafeInteger(d.refundedCents)||d.refundedCents<0||d.refundedCents>d.amountCents||!["paid","review"].includes(d.localStatus)||typeof d.eligibleForReview!=="boolean"||(d.eligibleForReview&&(d.classification!=="approved"||d.refundedCents!==0||d.localStatus!=="paid")))return response({error:"invalid_verification"},409);
  if(!uuid(d.chargeId)||typeof d.paymentId!=="string"||!/^[0-9]{1,24}$/.test(d.paymentId)||typeof d.collectorId!=="string"||!/^[0-9]{1,24}$/.test(d.collectorId)||typeof d.checkedAt!=="string"||!Number.isFinite(Date.parse(d.checkedAt)))return response({error:"unbound_verification"},409);
  const log=await fetch(base+"/rest/v1/rpc/acsa_payhub_record_verification_v2",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify({p_actor:u.id,p_order:b.orderId,p_charge:d.chargeId,p_payment:d.paymentId,p_collector:d.collectorId,p_provider_checked_at:d.checkedAt,p_classification:d.classification,p_amount:d.amountCents,p_refunded:d.refundedCents,p_local_status:d.localStatus,p_eligible:d.eligibleForReview}),redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!log.ok)return response({error:"verification_not_recorded"},409);
  const auditId=await log.json();if(!uuid(auditId))return response({error:"verification_not_recorded"},409);
  return response({provider:"asari-payhub",orderId:b.orderId,classification:d.classification,amountCents:d.amountCents,refundedCents:d.refundedCents,eligibleForReview:d.eligibleForReview,verificationId:auditId,executable:false});
 }
 const d=await bridge({action:"diagnostic"});
 return response({provider:"asari-payhub",configured:d.configured===true,webhook:d.webhook===true,notificationMode:d.notificationMode,collectorConfigured:d.collectorConfigured===true,apiReachable:d.apiReachable===true,merchantIdentified:d.apiReachable===true,collectorMatches:d.collectorMatches===true,liveEnabled:d.checkoutReady===true,releaseApproved,checkoutReady:d.checkoutReady===true});
 }catch{return response({error:"payhub_diagnostic_unavailable"},503)}
});