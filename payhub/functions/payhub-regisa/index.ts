// REGISA only: no writes to the existing ACSA/REMAEP payment flows.
const base=Deno.env.get("SUPABASE_URL")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const token=Deno.env.get("MP_ACCESS_TOKEN")||"",sellerConfig=Deno.env.get("MP_COLLECTOR_ID")||"",webhook=Deno.env.get("MP_WEBHOOK_SECRET")||"";
const receiver="https://mlqnagmbbtmcounefmvz.supabase.co/functions/v1/regisa-checkout";
const uuid=(s:any)=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const num=(s:any)=>typeof s==="string"&&/^[0-9]{1,24}$/.test(s);
const eq=(a:string,b:string)=>{if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0};
const answer=(x:any,status=200)=>new Response(JSON.stringify(x),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
async function json(url:string,auth:string,method="GET",body?:any,headers:Record<string,string>={}){const r=await fetch(url,{method,headers:{Authorization:"Bearer "+auth,"Content-Type":"application/json",...headers},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:"error",signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error("upstream_"+r.status);const t=await r.text();return t?JSON.parse(t):null}
const db=(path:string,method="GET",body?:any,prefer?:string)=>json(base+"/rest/v1/"+path,service,method,body,{apikey:service,...(prefer?{Prefer:prefer}:{})});
const mp=(path:string,method="GET",body?:any)=>json("https://api.mercadopago.com"+path,token,method,body);
async function mac(s:string){const m=await db("rpc/acsa_payhub_bridge_mac","POST",{p_payload:s});if(typeof m!=="string"||!(/^[0-9a-f]{64}$/).test(m))throw Error("bridge");return m}
const table="payhub_regisa_orders";
const read=async(id:string)=>{const a=await db(table+"?order_id=eq."+id);return a.length===1?a[0]:null};
const patch=(id:string,b:any)=>db(table+"?order_id=eq."+id,"PATCH",b,"return=representation");
async function merchant(){if(!token||token.startsWith("TEST-"))return null;const u=await mp("/users/me"),id=String(u?.id??"");return num(id)&&u?.site_id==="MLA"&&!(Array.isArray(u?.tags)&&u.tags.includes("test_user"))&&(!sellerConfig||sellerConfig===id)?id:null}
function checkout(v:string){const u=new URL(v);if(u.protocol!=="https:"||u.username||u.password||!["www.mercadopago.com.ar","mercadopago.com.ar","www.mercadopago.com","mercadopago.com"].includes(u.hostname))throw Error("url");return u.href}
async function settle(b:any){const raw=JSON.stringify(b),t=String(Date.now()),sig=await mac("payhub-to-regisa\n"+t+"\n"+raw);const r=await fetch(receiver,{method:"POST",headers:{"Content-Type":"application/json","x-regisa-time":t,"x-regisa-signature":sig},body:raw,redirect:"error",signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error("settlement");return r.json()}
async function validWebhook(req:Request,pid:string){const rid=req.headers.get("x-request-id")||"",parts=new Map((req.headers.get("x-signature")||"").split(",").map(s=>{const i=s.indexOf("=");return [s.slice(0,i).trim(),s.slice(i+1).trim()]}));const ts=parts.get("ts")||"",sig=parts.get("v1")||"";if(!webhook||!rid||!/^\d+$/.test(ts)||!(/^[0-9a-f]{64}$/i.test(sig)))return false;const enc=new TextEncoder(),key=await crypto.subtle.importKey("raw",enc.encode(webhook),{name:"HMAC",hash:"SHA-256"},false,["verify"]);return crypto.subtle.verify("HMAC",key,Uint8Array.from(sig.match(/../g)!.map(s=>parseInt(s,16))),enc.encode("id:"+pid+";request-id:"+rid+";ts:"+ts+";"))}
Deno.serve(async req=>{
 if(req.method!=="POST")return answer({error:"method"},405);
 try{
 const url=new URL(req.url),raw=await req.text();if(raw.length>16000)return answer({error:"size"},413);
 if(url.searchParams.get("regisa_notify")==="1"){
  const id=url.searchParams.get("order")||"",cap=url.searchParams.get("key")||"";
  if(!uuid(id)||!eq(cap,await mac("regisa-notify-v1:"+id)))return answer({error:"auth"},401);
  const b=JSON.parse(raw||"{}"),topic=String(b.type||url.searchParams.get("type")||url.searchParams.get("topic")||"");
  if(topic!=="payment")return answer({received:true});
  const pid=String(url.searchParams.get("data.id")||b.data?.id||url.searchParams.get("id")||"");
  if(!num(pid)||(b.data?.id!=null&&String(b.data.id)!==pid))return answer({error:"payment"},400);
  if(webhook&&!await validWebhook(req,pid))return answer({error:"signature"},401);
  const o=await read(id);if(!o?.preference_id)return answer({error:"not_bound"},503);
  const p=await mp("/v1/payments/"+pid),amount=Math.round(Number(p.transaction_amount)*100),refund=Math.round(Number(p.transaction_amount_refunded??0)*100);
  if(String(p.id)!==pid||p.external_reference!=="regisa-live-"+id||p.live_mode!==true||p.currency_id!=="ARS"||String(p.collector_id)!==o.collector_id||(sellerConfig&&sellerConfig!==o.collector_id)||amount!==o.amount_cents||!Number.isSafeInteger(refund)||refund<0||refund>amount)return answer({error:"mismatch"},409);
  const status=String(p.status);if(!["approved","pending","in_process","authorized","rejected","cancelled","refunded","charged_back","in_mediation"].includes(status))return answer({error:"status"},409);
  const r=await settle({action:"settle",order_id:id,payment_id:pid,collector_id:o.collector_id,amount_cents:amount,refund_cents:refund,status});
  return answer({received:true,result:r.result});
 }
 const t=req.headers.get("x-regisa-time")||"",sig=req.headers.get("x-regisa-signature")||"";
 if(!/^\d{13}$/.test(t)||Math.abs(Date.now()-Number(t))>300000||!eq(sig,await mac("regisa-to-payhub\n"+t+"\n"+raw)))return answer({error:"auth"},401);
 const b=JSON.parse(raw);
 if(b.action==="diagnostic"){const s=await merchant().catch(()=>null);return answer({provider:"asari-payhub",configured:!!token,collectorMatches:!!s,checkoutReady:!!s,webhook:!!webhook})}
 if(b.action!=="create"||!uuid(b.order_id)||!Number.isSafeInteger(b.amount_cents)||b.amount_cents<=0||b.amount_cents>100000000||Date.parse(b.expires_at)<=Date.now()||Date.parse(b.expires_at)>Date.now()+3600000)return answer({error:"invalid_order"},400);
 const seller=await merchant();if(!seller)return answer({error:"merchant"},503);
 let o=await read(b.order_id);
 if(o){if(o.amount_cents!==b.amount_cents||o.collector_id!==seller||o.status!=="checkout"||!o.preference_id||Date.parse(o.expires_at)<=Date.now())return answer({error:"review"},409);return answer({order_id:b.order_id,collector_id:seller,preference_id:o.preference_id,checkout_url:checkout(o.checkout_url)})}
 await db(table,"POST",{order_id:b.order_id,amount_cents:b.amount_cents,collector_id:seller,expires_at:b.expires_at});
 try{const cap=await mac("regisa-notify-v1:"+b.order_id),ref="regisa-live-"+b.order_id,back="https://acsaedu.com.ar/regisa/";
 const pref=await mp("/checkout/preferences","POST",{items:[{id:b.order_id,title:"REGISA - Evaluación de competencias",quantity:1,currency_id:"ARS",unit_price:b.amount_cents/100}],external_reference:ref,notification_url:base+"/functions/v1/payhub-regisa?regisa_notify=1&source_news=webhooks&order="+b.order_id+"&key="+cap,back_urls:{success:back+"?payment_return=success#cuenta",pending:back+"?payment_return=pending#cuenta",failure:back+"?payment_return=failure#cuenta"},auto_return:"approved",expires:true,expiration_date_from:new Date().toISOString(),expiration_date_to:b.expires_at,payment_methods:{installments:1}});
 if(String(pref.collector_id)!==seller||pref.external_reference!==ref||typeof pref.id!=="string")throw Error("preference");
 const href=checkout(pref.init_point);await patch(b.order_id,{status:"checkout",preference_id:pref.id,checkout_url:href});return answer({order_id:b.order_id,collector_id:seller,preference_id:pref.id,checkout_url:href});
 }catch{await patch(b.order_id,{status:"review"}).catch(()=>{});return answer({error:"review"},409)}
 }catch{return answer({error:"operation_unavailable"},503)}
});
