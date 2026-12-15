// Compatibility endpoint: existing ACSA admin panel uses central PayHub sandbox.
// No provider credentials, direct provider calls, webhooks or payment writes here.
const hub="https://udvpgthitdxtkicenits.supabase.co/functions/v1/payhub-acsa-sandbox";
const origins=new Set(["https://acsaedu.com.ar","https://www.acsaedu.com.ar","https://acsa-academy.vercel.app","https://yuna-academy.vercel.app","https://instructormap.github.io"]);
const ref=(v:unknown)=>typeof v==="string"&&/^acsa-test-[0-9a-f-]{36}$/.test(v);
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin");if(origin&&!origins.has(origin))return new Response(null,{status:403});
 const headers={"Access-Control-Allow-Origin":origin||"https://acsaedu.com.ar","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin","Cache-Control":"no-store","Content-Type":"application/json"};
 const out=(d:unknown,status=200)=>new Response(JSON.stringify(d),{status,headers});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});if(req.method!=="POST")return out({error:"method"},405);
 // All new test webhook delivery goes directly to PayHub. Old requests are never applied.
 if(new URL(req.url).searchParams.has("acsa_test_notify"))return out({error:"webhook_moved_to_payhub"},410);
 const auth=req.headers.get("authorization")||"";if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth))return out({error:"forbidden"},403);
 try{
 const raw=await req.text();if(raw.length>1024)return out({error:"invalid_body"},413);
 let b;try{b=JSON.parse(raw)}catch{return out({error:"invalid_body"},400)}
 let payload:Record<string,unknown>;
 if(b?.action==="diagnostic")payload={action:"diagnostic"};
 else if(b?.action==="create_preference"&&b.confirmation==="CREAR PREFERENCIA DE PRUEBA")payload={action:b.action,confirmation:b.confirmation};
 else if(b?.action==="inspect"&&ref(b.reference)&&typeof b.payment_id==="string"&&/^[0-9]{1,24}$/.test(b.payment_id))payload={action:b.action,reference:b.reference,payment_id:b.payment_id};
 else return out({error:"invalid_test_request"},400);
 const r=await fetch(hub,{method:"POST",headers:{Authorization:auth,"Content-Type":"application/json"},body:JSON.stringify(payload),redirect:"error",signal:AbortSignal.timeout(60000)});
 if(!r.ok)return out({error:"payhub_sandbox_unavailable"},[400,401,403,409,422].includes(r.status)?r.status:503);
 const d=await r.json();if(d?.test_only!==true)return out({error:"invalid_test_response"},409);
 if(b.action==="diagnostic"&&d.productionWrites!==false)return out({error:"invalid_test_response"},409);
 if(b.action==="create_preference"){
  if(d.amount_ars!==1000||!ref(d.reference)||typeof d.checkout_url!=="string")return out({error:"invalid_test_response"},409);
  const u=new URL(d.checkout_url);if(u.protocol!=="https:"||u.username||u.password||!["www.mercadopago.com.ar","mercadopago.com.ar","www.mercadopago.com","mercadopago.com"].includes(u.hostname))return out({error:"invalid_test_response"},409);
 }
 if(b.action==="inspect"&&(d.reference!==b.reference||d.payment_id!==b.payment_id||d.amount_ars!==1000))return out({error:"invalid_test_response"},409);
 return out({...d,provider:"asari-payhub"});
 }catch{return out({error:"payhub_sandbox_unavailable"},503)}
});