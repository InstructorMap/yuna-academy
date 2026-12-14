// Private evidence lookup used by PayHub. Verified administrator session, no writes.
const base=Deno.env.get("SUPABASE_URL")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const uuid=(x:unknown):x is string=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const out=(d:unknown,status=200)=>new Response(JSON.stringify(d),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return out({error:"method"},405);
 const auth=req.headers.get("authorization")||"";if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth))return out({error:"auth_required"},401);
 try{
 const r=await fetch(base+"/auth/v1/user",{headers:{apikey:service,Authorization:auth},redirect:"error",signal:AbortSignal.timeout(7000)});
 if(!r.ok)return out({error:"auth_required"},401);const u=await r.json();if(!uuid(u?.id)||u.is_anonymous||!u.email_confirmed_at)return out({error:"auth_required"},401);
 const raw=await req.text();if(raw.length>512)return out({error:"invalid_body"},413);
 let b;try{b=JSON.parse(raw)}catch{return out({error:"invalid_body"},400)}
 if(b?.action!=="order_evidence"||!uuid(b.orderId))return out({error:"invalid_order"},400);
 const a=await fetch(base+"/rest/v1/acsa_admins?select=user_id&user_id=eq."+u.id,{headers:{apikey:service,Authorization:auth},redirect:"error",signal:AbortSignal.timeout(7000)});
 if(!a.ok)return out({error:"forbidden"},403);const admins=await a.json();if(!Array.isArray(admins)||admins.length!==1||admins[0].user_id!==u.id)return out({error:"forbidden"},403);
 const e=await fetch(base+"/rest/v1/rpc/acsa_payhub_order_evidence",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify({p_actor:u.id,p_order:b.orderId}),redirect:"error",signal:AbortSignal.timeout(7000)});
 if(!e.ok)return out({error:"evidence_unavailable"},503);const d=await e.json();if(!d)return out({error:"order_not_bound"},404);return out(d);
 }catch{return out({error:"evidence_unavailable"},503)}
});