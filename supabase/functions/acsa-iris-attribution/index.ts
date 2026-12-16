// No conversation text or account credentials leave ACSA.
Deno.serve(async req=>{
 const origin=req.headers.get("origin")||"";
 if(!["https://acsaedu.com.ar","https://www.acsaedu.com.ar"].includes(origin))return new Response(null,{status:403});
 const headers={"Access-Control-Allow-Origin":origin,"Vary":"Origin","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
 const reply=(state:string)=>new Response(JSON.stringify({state}),{headers});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST"||!req.headers.get("content-type")?.includes("application/json")||Number(req.headers.get("content-length"))>1024)return reply("invalid");
 try{
 const {action,ref,course,consent}=await req.json();
 if(typeof ref!=="string"||!/^[a-f0-9]{64}$/.test(ref)||!["link","withdraw"].includes(action))return reply("invalid");
 const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!base||!key)return reply("unavailable");
 const params:any={p_ref:ref,p_op:action,p_user:null,p_course:null,p_created:null,p_expires:null};
 // Possession of the opaque reference only allows erasure. Linking also requires a verified user and a live inquiry.
 if(action==="link"){
 const auth=req.headers.get("authorization");
 if(!auth||consent!==true||typeof course!=="string"||!/^[a-z0-9-]{1,80}$/.test(course))return reply("invalid");
 const user=await fetch(base+"/auth/v1/user",{headers:{apikey:key,Authorization:auth},redirect:"error",signal:AbortSignal.timeout(6500)});
 if(!user.ok)return reply("login");
 const u=await user.json();if(!u.id||!u.email_confirmed_at||u.is_anonymous)return reply("login");
 const proof=await fetch("https://udvpgthitdxtkicenits.supabase.co/functions/v1/asari-arm-iris-web",{method:"POST",headers:{"content-type":"application/json",Origin:"https://acsaedu.com.ar"},body:JSON.stringify({action:"proof",project:"acsa",ref}),redirect:"error",signal:AbortSignal.timeout(9000)});
 if(!proof.ok)return reply("unavailable");
 const x=await proof.json();if(!x.created||!x.expires)return reply("expired");
 Object.assign(params,{p_user:u.id,p_course:course,p_created:x.created,p_expires:x.expires});
 }
 const result=await fetch(base+"/rest/v1/rpc/acsa_iris_link",{method:"POST",headers:{Authorization:"Bearer "+key,apikey:key,"Content-Type":"application/json"},body:JSON.stringify(params),redirect:"error",signal:AbortSignal.timeout(7500)});
 return reply(result.ok?await result.json():"unavailable");
 }catch{return reply("unavailable")}
});