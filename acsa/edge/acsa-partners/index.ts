const allowed=new Set(["https://acsaedu.com.ar","https://www.acsaedu.com.ar","https://acsa-academy.vercel.app","https://yuna-academy.vercel.app","https://instructormap.github.io"]);
const base=Deno.env.get("SUPABASE_URL")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const code=(x:unknown):x is string=>typeof x==="string"&&/^[A-Z0-9]{8,24}$/.test(x);
const encoder=new TextEncoder(),ttl=30*86400000;
async function referralKey(){return crypto.subtle.importKey("raw",encoder.encode(service),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"])}
const referralMessage=(c:string,t:number)=>encoder.encode("acsa-partners-referral-v2:"+c+":"+t);
async function issueReferral(c:string){const t=Date.now();const sig=new Uint8Array(await crypto.subtle.sign("HMAC",await referralKey(),referralMessage(c,t)));return {code:c,token:c+"."+t+"."+Array.from(sig,b=>b.toString(16).padStart(2,"0")).join(""),expires_at:t+ttl}}
async function verifyReferral(token:unknown,c:string){if(typeof token!=="string"||token.length>110)return false;const m=token.match(/^([A-Z0-9]{8,24})\.(\d{13})\.([a-f0-9]{64})$/);if(!m||m[1]!==c)return false;const t=Number(m[2]),now=Date.now();if(!Number.isSafeInteger(t)||t>now||now-t>ttl)return false;const sig=Uint8Array.from(m[3].match(/../g)!,x=>parseInt(x,16));return crypto.subtle.verify("HMAC",await referralKey(),sig,referralMessage(c,t))}
// PayHub centralizes the approved fixed denomination; the existing YUNA wallet remains authoritative.
const coinHub="https://udvpgthitdxtkicenits.supabase.co/functions/v1/payhub-acsa-coins";
async function coinPolicy(auth:string,body:unknown){const r=await fetch(coinHub,{method:"POST",headers:{Authorization:auth,"Content-Type":"application/json"},body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error("payhub_unavailable");const d=await r.json();if(d.provider!=="asari-payhub"||d.version!=="ac-ars-v1"||d.currency!=="ARS"||d.unit!=="AC_CENT"||d.acCentToArsCent!==1||d.bonusBps!==2000||d.maxRedemptionBps!==2000||d.validMonths!==12||d.minimumPayoutCents!==2000000||d.holdDays!==15||d.executable!==false)throw Error("payhub_policy_mismatch");return d}
Deno.serve(async req=>{
 const origin=req.headers.get("origin");
 if(origin&&!allowed.has(origin))return new Response(null,{status:403});
 const headers={"Access-Control-Allow-Origin":origin||"https://acsaedu.com.ar","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin","Cache-Control":"no-store","Content-Type":"application/json"};
 const out=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return out({error:"method"},405);
 if(!base||!service)return out({error:"unavailable"},503);
 try{
 const raw=await req.text();if(raw.length>4096)return out({error:"invalid_body"},413);
 let b;try{b=JSON.parse(raw)}catch{return out({error:"invalid_body"},400)}
 if(b?.action==="capture_referral"){if(!code(b.code))return out({error:"invalid_referral"},400);return out(await issueReferral(b.code))}
 const auth=req.headers.get("authorization")||"";if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth))return out({error:"auth_required"},401);
 const r=await fetch(base+"/auth/v1/user",{headers:{apikey:service,Authorization:auth},signal:AbortSignal.timeout(8000)});
 if(!r.ok)return out({error:"auth_required"},401);
 const u=await r.json();if(!u.id||u.is_anonymous||!u.email_confirmed_at)return out({error:"auth_required"},401);
 let rpc="",args:Record<string,unknown>={p_actor:u.id};
 switch(b?.action){
 case "dashboard":rpc="acsa_partner_dashboard";break;
 case "wallet":rpc="acsa_partner_wallet";break;
 case "wallet_quote":if(!["convert","payout","redeem"].includes(b.kind)||!Number.isSafeInteger(b.amount_cents)||b.amount_cents<=0||b.amount_cents>100000000000||(b.kind==="redeem"&&(typeof b.course!=="string"||!/^[a-z0-9-]{1,80}$/.test(b.course))))return out({error:"invalid_quote"},400);rpc="acsa_partner_wallet_quote";args.p_kind=b.kind;args.p_amount=b.amount_cents;args.p_course=b.kind==="redeem"?b.course:null;break;
 case "finance_overview":rpc="acsa_partner_finance_overview";break;
 case "reconciliation_preview":rpc="acsa_partner_reconciliation_preview";break;
 case "payout":case "convert":if(!Number.isSafeInteger(b.amount_cents)||b.amount_cents<=0||b.amount_cents>100000000000||typeof b.request_key!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.request_key)||b.confirmation!==(b.action==="convert"?"ACEPTO CONVERSION":"SOLICITO RETIRO"))return out({error:"invalid_request"},400);if(b.action==="convert"){try{await coinPolicy(auth,{action:"conversion_preview",amount_cents:b.amount_cents})}catch{return out({error:"payhub_policy_unavailable"},503)}}rpc="acsa_partner_wallet_request";args.p_kind=b.action;args.p_amount=b.amount_cents;args.p_key=b.request_key;break;
 case "redeem":return out({error:"use_tariff_checkout"},409);
 case "register":if(b.accept!==true||b.terms!=="pilot-v1")return out({error:"terms"},400);rpc="acsa_partner_register";args.p_terms=b.terms;break;
 case "enroll":if(!code(b.code)||typeof b.course!=="string"||!/^[a-z0-9-]{1,80}$/.test(b.course)||!await verifyReferral(b.token,b.code))return out({error:"invalid_referral"},400);rpc="acsa_partner_enroll";args.p_code=b.code;args.p_course=b.course;break;
 case "admin_list":rpc="acsa_partner_admin_list";break;
 case "review":if(!code(b.code)||!["approved","suspended"].includes(b.status))return out({error:"invalid_review"},400);rpc="acsa_partner_review";args.p_code=b.code;args.p_status=b.status;break;
 default:return out({error:"invalid_action"},400)
 }
 const result=await fetch(base+"/rest/v1/rpc/"+rpc,{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify(args),signal:AbortSignal.timeout(12000)});
 if(!result.ok){const e=await result.json().catch(()=>({}));return out({error:e.message==="forbidden"?"forbidden":"operation_not_available"},e.message==="forbidden"?403:409)}
 const data=await result.json();
 // Local RPC verifies ownership and produces the authoritative read-only balance/quote.
 // Compare the central conversion preview; never forward the service key or partner identity.
 if(b.action==="wallet_quote"&&b.kind==="convert"){
  try{const central=await coinPolicy(auth,{action:"conversion_preview",amount_cents:b.amount_cents});
   if(typeof data.executable!=="boolean"||data.amount_cents!==b.amount_cents||central.principalCents!==data.amount_cents||central.creditCents!==data.credit_ac_cents||central.bonusCents!==data.credit_ac_cents-data.amount_cents)return out({error:"payhub_policy_mismatch"},409);
   return out({...data,payhub:{provider:central.provider,version:central.version,unit:central.unit,verified:true}});
  }catch{return out({error:"payhub_policy_unavailable"},503)}
 }
 // Existing wallet and all other actions remain unchanged.
 return out(data);
 }catch{return out({error:"unavailable"},503)}
});