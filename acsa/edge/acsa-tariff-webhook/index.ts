const base=Deno.env.get("SUPABASE_URL")||"";
const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const origin="https://yuna-academy.vercel.app";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin","Cache-Control":"no-store"};
function response(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}})}
async function call(path:string,method="GET",body?:unknown,token=service,prefer?:string){const r=await fetch(base+path,{method,headers:{apikey:service,Authorization:"Bearer "+token,"Content-Type":"application/json",...(prefer?{Prefer:prefer}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error("db_"+r.status);const text=await r.text();return text?JSON.parse(text):null}
async function user(req:Request){const bearer=req.headers.get("authorization");if(!bearer?.startsWith("Bearer "))return null;try{const u=await call("/auth/v1/user","GET",undefined,bearer.slice(7));return u?.id&&u.email_confirmed_at&&!u.is_anonymous?u:null}catch{return null}}
function uuid(s:unknown):s is string{return typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)}
function safeCourse(s:unknown):s is string{return typeof s==="string"&&/^[a-z0-9-]{1,80}$/.test(s)}
async function rpc(name:string,body:unknown){return call("/rest/v1/rpc/"+name,"POST",body)}
async function mp(path:string,method="GET",body?:unknown){const token=Deno.env.get("ACSA_MP_ACCESS_TOKEN");if(!token)throw Error("mp_unconfigured");const r=await fetch("https://api.mercadopago.com"+path,{method,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error("mp_"+r.status);return r.json()}
function paymentReady(){return Deno.env.get("ACSA_TARIFF_LIVE_ENABLED")==="true"&&!!Deno.env.get("ACSA_MP_ACCESS_TOKEN")&&!!Deno.env.get("ACSA_MP_WEBHOOK_SECRET")&&/^[0-9]+$/.test(Deno.env.get("ACSA_MP_COLLECTOR_ID")||"")}
async function signature(req:Request,id:string){const secret=Deno.env.get("ACSA_MP_WEBHOOK_SECRET");const requestId=req.headers.get("x-request-id");if(!secret||!requestId)return false;const fields=new Map((req.headers.get("x-signature")||"").split(",").map(x=>{const i=x.indexOf("=");return [x.slice(0,i).trim(),x.slice(i+1).trim()]}));const ts=fields.get("ts"),v1=fields.get("v1");if(!ts||!/^\d+$/.test(ts)||!v1||!/^[a-f0-9]{64}$/i.test(v1))return false;
 const enc=new TextEncoder(),key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);const sig=Uint8Array.from(v1.match(/../g)!.map(x=>parseInt(x,16)));return crypto.subtle.verify("HMAC",key,sig,enc.encode("id:"+id.toLowerCase()+";request-id:"+requestId+";ts:"+ts+";"))}
Deno.serve(async req=>{
 if(req.method!=="POST")return response({error:"method"},405);
 if(!paymentReady())return response({error:"not_configured"},503);
 const url=new URL(req.url),id=url.searchParams.get("data.id");
 if(!id||!/^\d+$/.test(id)||!await signature(req,id))return response({error:"invalid_signature"},401);
 try{const body=await req.json();if(body.type!=="payment")return response({received:true});if(String(body.data?.id)!==id)return response({error:"invalid_id"},400);
 const p=await mp("/v1/payments/"+id);
 if(String(p.id)!==id||p.live_mode!==true||p.currency_id!=="ARS"||String(p.collector_id)!==Deno.env.get("ACSA_MP_COLLECTOR_ID"))return response({error:"payment_mismatch"},400);
 if(!uuid(p.external_reference))return response({received:true});
 const amount=Number(p.transaction_amount),cents=Math.round(amount*100);
 if(!Number.isSafeInteger(cents)||Math.abs(amount*100-cents)>0.001||cents<=0)return response({error:"invalid_amount"},400);
 const refunded=Number(p.transaction_amount_refunded??0);if(!Number.isFinite(refunded)||refunded<0||refunded>amount)return response({error:"invalid_refund"},400);
 const status=refunded>0?"refunded":String(p.status);
 const result=await rpc("acsa_tariff_apply_payment",{p_order:p.external_reference,p_payment:id,p_status:status,p_amount:cents,p_currency:String(p.currency_id),p_collector:String(p.collector_id),p_live:true});
 if(result==="mismatch")return response({error:"payment_mismatch"},409);
 return response({received:true,result});
 }catch{return response({error:"retry"},500)}
});