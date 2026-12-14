const base=Deno.env.get("SUPABASE_URL")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!;
const origins=new Set(["https://instructormap.github.io","https://yuna-academy.vercel.app","https://acsaedu.com.ar","https://www.acsaedu.com.ar"]);
const uuid=(s:unknown)=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const str=(s:unknown,min:number,max:number)=>typeof s==="string"&&s.trim().length>=min&&s.length<=max;
async function rest(path:string,body?:unknown){
 const r=await fetch(base+"/rest/v1/"+path,{method:body===undefined?"GET":"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error("database");const t=await r.text();return t?JSON.parse(t):null;
}
Deno.serve(async req=>{
 const origin=req.headers.get("origin");if(origin&&!origins.has(origin))return new Response(null,{status:403});
 const h={"Access-Control-Allow-Origin":origin||"https://acsaedu.com.ar","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin","Content-Type":"application/json"};
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:h});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:h});
 if(req.method!=="POST")return reply({error:"method"},405);
 try{
 if(!base||!service||!anon)return reply({error:"unavailable"},503);
 const auth=req.headers.get("authorization")||"";if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth))return reply({error:"signin"},401);
 const ur=await fetch(base+"/auth/v1/user",{headers:{apikey:anon,Authorization:auth},signal:AbortSignal.timeout(5000)});
 if(!ur.ok)return reply({error:"signin"},401);
 const u=await ur.json();if(!uuid(u.id)||u.is_anonymous||!u.email_confirmed_at)return reply({error:"signin"},401);
 const id=encodeURIComponent(u.id);
 const [a,d]=await Promise.all([rest("acsa_admins?select=user_id&user_id=eq."+id+"&limit=1"),rest("acsa_staff_roles?select=user_id&user_id=eq."+id+"&active=eq.true&role=eq.director&limit=1")]);
 if(!a.length&&!d.length)return reply({error:"forbidden"},403);
 const length=Number(req.headers.get("content-length"));if(length>850000)return reply({error:"too_large"},413);
 const raw=await req.text();if(raw.length>410000)return reply({error:"too_large"},413);
 const b=JSON.parse(raw);if(!b||typeof b!=="object")return reply({error:"invalid"},400);
 if(b.action==="catalog")return reply({items:await rest("rpc/acsa_neural_catalog",{})});
 if(b.action==="register"){
 if(!str(b.title,1,500)||!str(b.author,1,300)||!str(b.license,5,1000)||typeof b.sha!=="string"||!/^[a-f0-9]{64}$/.test(b.sha)||!Number.isInteger(b.pages)||b.pages<1||b.pages>5000||!["guideline","systematic_review","study","textbook","local_protocol","other"].includes(b.type)||!["prehospital","anatomy","pharmacology","resuscitation","communication","pedagogy","other"].includes(b.category)||!(b.year===null||Number.isInteger(b.year)&&b.year>=1800&&b.year<=2100)||!str(b.edition,0,150)||typeof b.provider!=="boolean")return reply({error:"invalid"},400);
 const id=await rest("rpc/acsa_neural_register",{p_user:u.id,p_title:b.title.trim(),p_author:b.author.trim(),p_edition:b.edition.trim()||null,p_year:b.year,p_type:b.type,p_category:b.category,p_license:b.license.trim(),p_sha:b.sha,p_pages:b.pages,p_provider:b.provider});
 return reply({id});
 }
 if(b.action==="ingest"&&uuid(b.id)&&Array.isArray(b.pages)&&b.pages.length>=1&&b.pages.length<=12&&b.pages.every((x:any)=>Number.isInteger(x?.page_no)&&str(x?.body,0,30000))){
 return reply({indexed:await rest("rpc/acsa_neural_ingest",{p_source:b.id,p_pages:b.pages})});
 }
 if(b.action==="page"&&uuid(b.id)&&Number.isInteger(b.page)&&b.page>=1&&b.page<=5000){
 const rows=await rest("acsa_neural_pages?select=page_no,body&source_id=eq."+b.id+"&page_no=eq."+b.page+"&limit=1");return reply({page:rows[0]||null});
 }
 if(b.action==="review"&&uuid(b.id)&&["approved","rejected","superseded"].includes(b.status)&&str(b.note,10,2000)&&b.confirm===true){
 await rest("rpc/acsa_neural_source_review",{p_source:b.id,p_actor:u.id,p_status:b.status,p_note:b.note.trim()});return reply({ok:true});
 }
 if(b.action==="search"&&str(b.query,2,400))return reply({items:await rest("rpc/acsa_neural_search",{p_query:b.query.trim(),p_limit:8,p_provider_only:false})});
 return reply({error:"invalid"},400);
 }catch{return reply({error:"operation_unavailable"},409)}
});