// ACSA-only settlement receiver. All payment facts are authenticated by PayHub.
const base=Deno.env.get("SUPABASE_URL")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const uuid=(x:any)=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const num=(x:any)=>typeof x==="string"&&/^[0-9]{1,24}$/.test(x);
const respond=(x:any,status=200)=>new Response(JSON.stringify(x),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
async function rpc(name:string,body:any){const r=await fetch(base+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error("rpc_"+r.status);return r.json()}
function eq(a:string,b:string){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
Deno.serve(async req=>{
 if(req.method!=="POST")return respond({error:"method"},405);
 try{
 const raw=await req.text(),t=req.headers.get("x-acsa-time")||"",sig=req.headers.get("x-acsa-signature")||"";
 if(raw.length>16000||!/^\d{13}$/.test(t)||Math.abs(Date.now()-Number(t))>=300000||!(/^[a-f0-9]{64}$/).test(sig))return respond({error:"unauthorized"},401);
 const m=await rpc("acsa_payhub_bridge_mac",{p_payload:"payhub-to-acsa\n"+t+"\n"+raw});if(typeof m!=="string"||!eq(m,sig))return respond({error:"unauthorized"},401);
 const b=JSON.parse(raw);
 if(b.action!=="settle"||!uuid(b.order_id)||!["course","tariff"].includes(b.kind)||!num(b.payment_id)||!num(b.collector)||!Number.isSafeInteger(b.amount_cents)||b.amount_cents<=0||!["approved","pending","in_process","authorized","rejected","cancelled","refunded","charged_back","in_mediation"].includes(b.status))return respond({error:"invalid"},400);
 const refund=b.refund_cents??0;if(!Number.isSafeInteger(refund)||refund<0||refund>b.amount_cents)return respond({error:"refund"},400);
 const result=await rpc(b.kind==="course"?"acsa_apply_mp_payment":"acsa_tariff_dispatch_settlement",{p_order:b.order_id,p_payment:b.payment_id,p_status:b.status,p_amount:b.amount_cents,p_currency:"ARS",p_collector:b.collector,p_live:true,...(b.kind==="tariff"?{p_refund:refund}:{})});
 if(["unknown_order","mismatch"].includes(result))return respond({error:result},409);
 if(!["activated","applied","already_applied","not_approved","review_refund","review_payment","review_enrollment"].includes(result))return respond({error:"unexpected_result"},503);
 return respond({result});
 }catch{return respond({error:"settlement_unavailable"},503)}
});