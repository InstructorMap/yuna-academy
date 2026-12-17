// REGISA isolated checkout and provider event receiver. Uses the established PayHub MAC with REGISA-specific namespaces.
const base=Deno.env.get("SUPABASE_URL")||"", service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const hub="https://udvpgthitdxtkicenits.supabase.co/functions/v1/payhub-regisa";
const uuid=(s:any)=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const num=(s:any)=>typeof s==="string"&&/^[0-9]{1,24}$/.test(s);
const eq=(a:string,b:string)=>{if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0};
async function call(path:string,method="GET",body?:any,bearer=service,prefer?:string){const r=await fetch(base+path,{method,headers:{apikey:service,Authorization:"Bearer "+bearer,"Content-Type":"application/json",...(prefer?{Prefer:prefer}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:"error",signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error("db_"+r.status);const t=await r.text();return t?JSON.parse(t):null}
const rpc=(name:string,data:any,bearer=service)=>call("/rest/v1/rpc/"+name,"POST",data,bearer);
async function mac(s:string){const x=await rpc("acsa_payhub_bridge_mac",{p_payload:s});if(typeof x!=="string"||!(/^[0-9a-f]{64}$/).test(x))throw Error("mac");return x}
async function bridge(data:any){const raw=JSON.stringify(data),t=String(Date.now()),signature=await mac("regisa-to-payhub\n"+t+"\n"+raw);const r=await fetch(hub,{method:"POST",headers:{"Content-Type":"application/json","x-regisa-time":t,"x-regisa-signature":signature},body:raw,redirect:"error",signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error("provider");return r.json()}
function checkout(v:string){const u=new URL(v);if(u.protocol!=="https:"||u.username||u.password||!["www.mercadopago.com.ar","mercadopago.com.ar","www.mercadopago.com","mercadopago.com"].includes(u.hostname))throw Error("url");return u.href}
Deno.serve(async req=>{
 const origin=req.headers.get("origin");
 const allowed=["https://acsaedu.com.ar","https://www.acsaedu.com.ar","https://yuna-academy.vercel.app","https://acsa-academy.vercel.app"];
 const headers={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Origin":origin&&allowed.includes(origin)?origin:"https://acsaedu.com.ar","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS"};
 const answer=(x:any,status=200)=>new Response(JSON.stringify(x),{status,headers});
 if(origin&&!allowed.includes(origin))return answer({error:"origin"},403);
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST")return answer({error:"method"},405);
 try{
 const raw=await req.text();if(raw.length>16000)return answer({error:"size"},413);
 const b=JSON.parse(raw);
 if(b.action==="settle"){
  const t=req.headers.get("x-regisa-time")||"",sig=req.headers.get("x-regisa-signature")||"";
  if(!/^\d{13}$/.test(t)||Math.abs(Date.now()-Number(t))>300000||!eq(sig,await mac("payhub-to-regisa\n"+t+"\n"+raw)))return answer({error:"auth"},401);
  if(!uuid(b.order_id)||!num(b.payment_id)||!num(b.collector_id)||!Number.isSafeInteger(b.amount_cents)||!Number.isSafeInteger(b.refund_cents))return answer({error:"payload"},400);
  const result=await rpc("regisa_provider_event",{p_order:b.order_id,p_payment:b.payment_id,p_amount:b.amount_cents,p_collector:b.collector_id,p_state:b.status,p_refund:b.refund_cents});
  return answer({result});
 }
 const bearer=(req.headers.get("authorization")||"").replace(/^Bearer /,"");
 if(!bearer||bearer===service)return answer({error:"auth"},401);
 const u=await call("/auth/v1/user","GET",undefined,bearer).catch(()=>null);
 if(!uuid(u?.id)||!u.email_confirmed_at||u.is_anonymous)return answer({error:"auth"},401);
 if(b.action==="diagnostic"){
  const staff=await call("/rest/v1/regisa_staff?select=role,active&user_id=eq."+u.id,"GET",undefined,bearer);
  if(staff?.[0]?.role!=="admin"||!staff[0].active)return answer({error:"forbidden"},403);
  return answer(await bridge({action:"diagnostic"}));
 }
 if(b.action!=="checkout"||!uuid(b.order_id)||!Number.isSafeInteger(b.amount_cents)||b.confirmation!=="CONTINUAR A MERCADO PAGO")return answer({error:"invalid"},400);
 const rows=await call("/rest/v1/regisa_orders?id=eq."+b.order_id+"&user_id=eq."+u.id);
 const o=rows?.[0];
 if(!o||o.amount_cents!==b.amount_cents||!["creating","checkout"].includes(o.status)||Date.parse(o.expires_at)<=Date.now())return answer({error:"order_not_available"},409);
 // Revalidate the applicant, tariff and question readiness; the server-derived order must match.
 const current=await rpc("regisa_commercial",{p_action:"order",p_data:{application_id:o.application_id}},bearer);
 if(current.id!==o.id||current.amount_cents!==o.amount_cents||!["creating","checkout"].includes(current.status))return answer({error:"order_not_available"},409);
 const d=await bridge({action:"create",order_id:o.id,amount_cents:o.amount_cents,expires_at:o.expires_at});
 if(d.order_id!==o.id||!num(d.collector_id)||typeof d.preference_id!=="string")throw Error("binding");
 const href=checkout(d.checkout_url);
 if(o.status==="checkout"){if(o.collector_id!==d.collector_id||o.preference_id!==d.preference_id||o.checkout_url!==href)throw Error("mismatch")}
 else {const data=await call("/rest/v1/regisa_orders?id=eq."+o.id+"&status=eq.creating","PATCH",{status:"checkout",collector_id:d.collector_id,preference_id:d.preference_id,checkout_url:href},service,"return=representation");if(data?.length!==1)throw Error("binding")}
 return answer({order_id:o.id,checkout_url:href});
 }catch{return answer({error:"regisa_payment_unavailable"},409)}
});
