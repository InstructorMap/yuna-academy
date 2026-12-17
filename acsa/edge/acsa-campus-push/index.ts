// Dispatch authenticates a dedicated worker secret; service role is internal only.
// The database gate must stay disabled until Firebase credentials and scheduling are configured.
const env=(key:string)=>Deno.env.get(key)||"";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
const b64=(b:Uint8Array)=>btoa(String.fromCharCode(...b)).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const enc=(v:unknown)=>b64(new TextEncoder().encode(JSON.stringify(v)));
async function accessToken(sa:{client_email:string,private_key:string,project_id:string}){
 const now=Math.floor(Date.now()/1000),input=enc({alg:"RS256",typ:"JWT"})+"."+enc({iss:sa.client_email,scope:"https://www.googleapis.com/auth/firebase.messaging",aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3300});
 const pem=sa.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");
 const key=await crypto.subtle.importKey("pkcs8",Uint8Array.from(atob(pem),c=>c.charCodeAt(0)),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
 const signature=b64(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(input))));
 const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:input+"."+signature}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("oauth_error");const token=(await r.json()).access_token;if(!token)throw Error("oauth_error");return token;
}
async function rpc(name:string,args:unknown){
 const key=env("SUPABASE_SERVICE_ROLE_KEY"),r=await fetch(env("SUPABASE_URL")+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(args),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("rpc_error");return r.json();
}
Deno.serve(async req=>{
 if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 const key=env("ACSA_PUSH_WORKER_SECRET"),provided=req.headers.get("Authorization")||"";
 if(key.length<32)return json({error:"forbidden"},403);
 const expected="Bearer "+key;let diff=provided.length^expected.length;for(let i=0;i<expected.length;i++)diff|=(provided.charCodeAt(i)||0)^expected.charCodeAt(i);if(diff!==0)return json({error:"forbidden"},403);
 const raw=env("ACSA_FCM_SERVICE_ACCOUNT");if(!raw)return json({status:"firebase_not_configured"},503);
 try{
 const sa=JSON.parse(raw);if(!sa.private_key||!sa.client_email||!/^[a-z0-9-]{4,40}$/.test(sa.project_id))return json({status:"firebase_invalid_configuration"},503);
 // Obtain a valid OAuth access token before claiming jobs.
 const access=await accessToken(sa),jobs=await rpc("acsa_push_claim",{});let sent=0,failed=0;
 for(let i=0;i<jobs.length;i+=5)await Promise.all(jobs.slice(i,i+5).map(async(job:{job_id:string,token:string})=>{
 let result="retry";try{
 const r=await fetch("https://fcm.googleapis.com/v1/projects/"+sa.project_id+"/messages:send",{method:"POST",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify({message:{token:job.token,notification:{title:"ACSA",body:"Tenés novedades en tu campus."},android:{restricted_package_name:"ar.com.acsaedu.app",priority:"high",ttl:"3600s",notification:{tag:"acsa-campus"}},data:{route:"campus"}}}),signal:AbortSignal.timeout(10000)});
 if(r.ok)result="sent";else{const e=await r.json().catch(()=>({}));const code=e.error?.details?.find((x:{errorCode?:string})=>x.errorCode)?.errorCode;result=code==="UNREGISTERED"?"invalid":r.status===429||r.status>=500?"retry":"failed"}
 }catch{}
 await rpc("acsa_push_finish",{p_job:job.job_id,p_result:result});if(result==="sent")sent++;else failed++;
 }));
 return json({status:"processed",sent,failed});
 }catch{return json({status:"dispatch_unavailable"},503)}
});
