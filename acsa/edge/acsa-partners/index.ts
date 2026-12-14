const allowed=new Set(["https://acsaedu.com.ar","https://www.acsaedu.com.ar","https://acsa-academy.vercel.app","https://yuna-academy.vercel.app","https://instructormap.github.io"]);
const base=Deno.env.get("SUPABASE_URL")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const code=(x:unknown):x is string=>typeof x==="string"&&/^[A-Z0-9]{8,24}$/.test(x);
Deno.serve(async req=>{
 const origin=req.headers.get("origin");
 if(origin&&!allowed.has(origin))return new Response(null,{status:403});
 const headers={"Access-Control-Allow-Origin":origin||"https://acsaedu.com.ar","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin","Cache-Control":"no-store","Content-Type":"application/json"};
 const out=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return out({error:"method"},405);
 if(!base||!service)return out({error:"unavailable"},503);
 try{
 const auth=req.headers.get("authorization")||"";if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth))return out({error:"auth_required"},401);
 const r=await fetch(base+"/auth/v1/user",{headers:{apikey:service,Authorization:auth},signal:AbortSignal.timeout(8000)});
 if(!r.ok)return out({error:"auth_required"},401);
 const u=await r.json();if(!u.id||u.is_anonymous||!u.email_confirmed_at)return out({error:"auth_required"},401);
 const raw=await req.text();if(raw.length>4096)return out({error:"invalid_body"},413);
 let b;try{b=JSON.parse(raw)}catch{return out({error:"invalid_body"},400)}
 let rpc="",args:Record<string,unknown>={p_actor:u.id};
 switch(b?.action){
 case "dashboard":rpc="acsa_partner_dashboard";break;
 case "wallet":rpc="acsa_partner_wallet";break;
 case "wallet_quote":if(!["convert","payout","redeem"].includes(b.kind)||!Number.isSafeInteger(b.amount_cents)||b.amount_cents<=0||b.amount_cents>100000000000||(b.kind==="redeem"&&(typeof b.course!=="string"||!/^[a-z0-9-]{1,80}$/.test(b.course))))return out({error:"invalid_quote"},400);rpc="acsa_partner_wallet_quote";args.p_kind=b.kind;args.p_amount=b.amount_cents;args.p_course=b.kind==="redeem"?b.course:null;break;
 case "finance_overview":rpc="acsa_partner_finance_overview";break;
 case "payout":case "convert":case "redeem":return out({error:"pilot_disabled"},409);
 case "register":if(b.accept!==true||b.terms!=="pilot-v1")return out({error:"terms"},400);rpc="acsa_partner_register";args.p_terms=b.terms;break;
 case "enroll":if(!code(b.code)||typeof b.course!=="string"||!/^[a-z0-9-]{1,80}$/.test(b.course))return out({error:"invalid_referral"},400);rpc="acsa_partner_enroll";args.p_code=b.code;args.p_course=b.course;break;
 case "admin_list":rpc="acsa_partner_admin_list";break;
 case "review":if(!code(b.code)||!["approved","suspended"].includes(b.status))return out({error:"invalid_review"},400);rpc="acsa_partner_review";args.p_code=b.code;args.p_status=b.status;break;
 default:return out({error:"invalid_action"},400)
 }
 const result=await fetch(base+"/rest/v1/rpc/"+rpc,{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify(args),signal:AbortSignal.timeout(12000)});
 if(!result.ok){const e=await result.json().catch(()=>({}));return out({error:e.message==="forbidden"?"forbidden":"operation_not_available"},e.message==="forbidden"?403:409)}
 return out(await result.json());
 }catch{return out({error:"unavailable"},503)}
});