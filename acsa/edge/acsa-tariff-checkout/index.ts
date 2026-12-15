// ACSA uses ASARI PayHub for provider diagnostics; no local MP secrets or fallback.
// Contract/checkout remain fail-closed pending central order routing and authenticated reconciliation.
const base=Deno.env.get("SUPABASE_URL")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const hub="https://udvpgthitdxtkicenits.supabase.co/functions/v1/payhub-acsa-gateway";
const releaseApproved=false;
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
 if(!["diagnostic","verify_payment"].includes(b?.action))return response({error:"tariff_checkout_disabled",provider:"asari-payhub"},503);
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
 const r=await fetch(hub,{method:"POST",headers:{Authorization:bearer,"Content-Type":"application/json"},body:JSON.stringify({action:"diagnostic"}),redirect:"error",signal:AbortSignal.timeout(25000)});
 if(!r.ok)return response({error:"payhub_diagnostic_unavailable"},503);
 const d=await r.json();if(d.provider!=="asari-payhub"||d.project!=="acsa"||d.diagnosticOnly!==true)throw Error("invalid_payhub_response");
 return response({provider:"asari-payhub",configured:d.configured===true,webhook:d.webhook===true,collectorConfigured:d.collectorConfigured===true,apiReachable:d.apiReachable===true,merchantIdentified:d.merchantIdentified===true,collectorMatches:d.collectorMatches===true,liveEnabled:false,releaseApproved,checkoutReady:false});
 }catch{return response({error:"payhub_diagnostic_unavailable"},503)}
});