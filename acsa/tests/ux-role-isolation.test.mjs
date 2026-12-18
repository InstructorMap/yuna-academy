import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as nav from "../assets/quote-navigation.mjs";
import * as rewards from "../assets/rewards-logic.mjs";
import {publicCourseLabel} from "../assets/public-course-labels.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const uid="11111111-1111-4111-8111-111111111111";
const U={id:uid,email_confirmed_at:"fixture",email:"fixture@example.invalid",is_anonymous:false};
let n=0;
class E {
 constructor(tag="div",text=""){this.tag=tag;this.textContent=text;this.children=[];this.hidden=false;this.value="";this.dataset={};this.classList={add(){},remove(){},toggle(){}};this.attributes={};}
 append(...a){this.children.push(...a)}
 replaceChildren(...a){this.children=a;this.value=""}
 setAttribute(k,v){this.attributes[k]=v}
 removeAttribute(k){delete this.attributes[k]}
 addEventListener(){}
 querySelector(){return null}
 get options(){return this.children}
 get isConnected(){return true}
 closest(){return new E("section")}
 scrollIntoView(){}
}
const txt=e=>[e?.textContent,...(e?.children||[]).map(txt)].join(" ");
const find=(e,p)=>p(e)?e:(e?.children||[]).map(x=>find(x,p)).find(Boolean);
async function run(page,module,config={}){
 const html=read(page),map=new Map(),calls=[],redirects=[],authEvents=[];
 for(const match of html.matchAll(/<([a-z][\w-]*)\b([^<>]*\bid="([^"]+)"[^<>]*)>/gi)){
  const node=new E(match[1]);node.hidden=/\bhidden\b/.test(match[2]);map.set(match[3],node)
 }
 const get=id=>map.get(id)||null;
 if(get("mode"))get("mode").value="monthly";
 const body=new E("body");if(/data-personal-payments="true"/.test(html))body.dataset.personalPayments="true";if(/data-gda-admin="true"/.test(html))body.dataset.gdaAdmin="true";if(/data-staff-trajectory="true"/.test(html))body.dataset.staffTrajectory="true";
 globalThis.document={getElementById:get,createElement:tag=>new E(tag),body,querySelector:()=>null,querySelectorAll:()=>[]};
 globalThis.location={search:config.search||"",hash:"",pathname:"/"+page,href:"https://acsaedu.com.ar/"+page+(config.search||""),assign:x=>redirects.push(x),replace:x=>redirects.push(x)};
 globalThis.confirm=()=>false;globalThis.fetch=async()=>({ok:false});
 globalThis.sessionStorage={getItem:()=>null,setItem(){},removeItem(){}};
 globalThis.Option=class extends E{constructor(t,v){super("option",t);this.value=v}};
 const plans=[{course_id:"paramedico",pricing_status:"approved",registration_cents:7500000,installment_cents:7500000,gda_cents:7500000,installment_count:12},{course_id:"draft",pricing_status:"proposal"}];
 const courses=[{id:"paramedico",title:"Paramédico Profesional",published:true,hours:800,units:12},{id:"draft",title:"Propuesta interna",published:false}];
 const data={acsa_admins:config.admin?{user_id:uid}:null,acsa_tariff_plans:plans,acsa_courses:courses,acsa_enrollments:config.enroll||[],acsa_tariff_contracts:config.contracts||[],acsa_tariff_charges:config.charges||[],acsa_benefit_requests:[],acsa_referral_codes:null,acsa_students:null,acsa_gda_packages:[]};
 const db={auth:{onAuthStateChange:f=>authEvents.push(f)},storage:{from(){throw Error("unexpected storage")}},functions:{invoke:async(name,{body})=>{calls.push(["function",name,body]);if(config.fn)return config.fn(name,body);throw Error("Unexpected function")}},from(table){
 const call=["table",table,[]];calls.push(call);assert(Object.hasOwn(data,table),table);
 let single=false;const query={select:()=>query,order:()=>query,limit:()=>query,eq:(k,v)=>{call[2].push([k,v]);return query},in:(k,v)=>{call[2].push([k,v]);return query},or:()=>query,maybeSingle:()=>{single=true;return query},then:resolve=>{
 let v=data[table];if(Array.isArray(v))for(const [k,x] of call[2])if(v.some(r=>Object.hasOwn(r,k)))v=v.filter(r=>Array.isArray(x)?x.includes(r[k]):r[k]===x);
 if(single&&Array.isArray(v))v=v[0]||null;resolve({data:v});
 },insert:()=>{throw Error("Unexpected write")},update:()=>{throw Error("Unexpected write")}};return query
 },rpc:async(name,args)=>{calls.push(["rpc",name,args]);if(config.rpc)return {data:config.rpc(name,args)};if(name==="acsa_tariff_quote")return {data:{...plans[0],mode:args.p_mode,discount_percent:args.p_mode==="full"?20:0,total_cents:args.p_mode==="full"?84000000:105000000}};if(name==="acsa_financial_admin_snapshot")return {data:{summary:{suspended:0,grace:0,due_soon:0,overdue_cents:0,total_rows:0},rows:[]}};if(name==="acsa_collection_admin")return {data:{metrics:{},risk:[]}};if(name==="acsa_commission_readiness")return {data:{}};if(name==="acsa_my_coin_preview")return {data:null};if(["acsa_my_financial_schedule","acsa_my_account_statement","acsa_catalog_public"].includes(name))return {data:[]};throw Error("Unexpected RPC "+name)}};
 globalThis.__fix={...nav,...rewards,publicCourseLabel,db,verifiedUser:async()=>config.anon?null:U,portalURL:"https://acsaedu.com.ar/alumno.html",capturePartnerRef(){},loginReturn:()=>null,resetStudentShell(){},restoreProspectPanels(){},refreshStudentShell(){},courseImage:()=>"",mountStudentShell(){throw Error("Prospect loaded academic UI")}};
 const src=read("assets/"+module).split("\n").filter(l=>!l.startsWith("import ")).join("\n");
 const bindings="const {"+[...read("assets/"+module).matchAll(/^import\s*\{([^}]+)\}/gm)].flatMap(m=>m[1].split(",").map(x=>x.trim())).join(",")+"}=globalThis.__fix;\n";
 await import("data:text/javascript;base64,"+Buffer.from(bindings+src+"\n// case "+(++n)).toString("base64"));
 // Some legacy entrypoints initiate boot without top-level await.
 await new Promise(r=>setTimeout(r,0));
 return {get,calls,redirects,authEvents};
}
const tables=r=>r.calls.filter(x=>x[0]==="table");
const rpc=r=>r.calls.filter(x=>x[0]==="rpc");
const anonymous=await run("aranceles.html","tariffs.mjs",{anon:true,search:"?course=paramedico"});
assert.equal(anonymous.get("workspace").hidden,true);assert.equal(anonymous.calls.length,0);
for(const admin of [false,true]){
 const r=await run("aranceles.html","tariffs.mjs",{admin,search:"?course=paramedico"});
 assert.equal(r.get("workspace").hidden,false);assert.equal(r.get("course-picker").hidden,true);assert.equal(r.get("admin"),null);assert.equal(r.get("obligations"),null);
 assert.equal(r.get("course").value,"paramedico");assert.match(txt(r.get("quote")),/A pagar hoy/);
 assert(!txt(r.get("quote")).includes("Total del plan"));assert(!tables(r).some(x=>x[1]==="acsa_admins"||x[1]==="acsa_benefit_requests"));
 assert.deepEqual(tables(r).find(x=>x[1]==="acsa_tariff_plans")[2],[["pricing_status","approved"]]);
 r.get("mode").value="full";r.get("mode").onchange();await new Promise(resolve=>setTimeout(resolve,0));
 assert.match(txt(r.get("quote")),/20%/);assert(!txt(r.get("quote")).includes("cuotas mensuales"));
 r.authEvents[0]("SIGNED_OUT");assert.equal(r.get("workspace").hidden,true);assert.equal(r.get("quote").children.length,0)
}
const adminDenied=await run("admin-aranceles.html","tariff-admin.mjs",{admin:false});
assert.equal(adminDenied.get("workspace").hidden,true);assert.deepEqual(tables(adminDenied).map(x=>x[1]),["acsa_admins"]);assert.equal(rpc(adminDenied).length,0);
const adminAllowed=await run("admin-aranceles.html","tariff-admin.mjs",{admin:true});
assert.equal(adminAllowed.get("workspace").hidden,false);assert.equal(adminAllowed.get("admin").hidden,false);assert.equal(adminAllowed.get("quote"),null);assert(rpc(adminAllowed).some(x=>x[1]==="acsa_financial_admin_snapshot"));
const existing={id:"contract-fixture",course_id:"paramedico",mode:"monthly",total_cents:105000000,discount_percent:0,user_id:uid};
const own=[{course_id:"paramedico",status:"pending",user_id:uid}];
const contracted=await run("aranceles.html","tariffs.mjs",{admin:true,search:"?course=paramedico",enroll:own,contracts:[existing]});
assert.equal(find(contracted.get("quote"),e=>e.href?.includes("./mis-pagos.html"))?.href,"./mis-pagos.html?course=paramedico");
const payment=await run("mis-pagos.html","tariffs.mjs",{admin:true,search:"?course=paramedico",enroll:own,contracts:[existing],charges:[{id:"registration",contract_id:existing.id,concept:"registration",sequence:0,status:"pending",amount_cents:7500000},{id:"installment1",contract_id:existing.id,concept:"installment",sequence:1,status:"pending",amount_cents:7500000}]});
assert.equal(payment.get("workspace").hidden,false);assert.equal(payment.get("admin"),null);assert.equal(payment.get("quote"),null);
assert.match(txt(payment.get("obligations")),/Pagar Inscripción con Mercado Pago/);assert(find(payment.get("obligations"),e=>e?.tag==="details"));assert(!find(payment.get("obligations"),e=>e.textContent==="Pagar Cuota mensual 1 con Mercado Pago"));
assert.deepEqual(tables(payment).find(x=>x[1]==="acsa_benefit_requests")[2],[["user_id",uid]]);
assert.deepEqual(tables(payment).find(x=>x[1]==="acsa_tariff_contracts")[2],[["user_id",uid]]);
assert(!rpc(payment).some(x=>x[1].includes("admin")));
const gda=await run("gda-legajo.html","gda-portal.mjs",{admin:true});assert.equal(gda.get("admin"),null);assert(!tables(gda).some(x=>x[1]==="acsa_admins"));assert.deepEqual(tables(gda).find(x=>x[1]==="acsa_students")[2],[["user_id",uid]]);
const deniedGDA=await run("admin-gda.html","gda-portal.mjs",{admin:false});assert.equal(deniedGDA.get("workspace").hidden,true);assert.equal(tables(deniedGDA).length,1);
const attendance=await run("presentismo.html","trajectory.mjs",{rpc:name=>{if(name==="acsa_trajectory_courses")return [{id:"paramedico",title:"Paramédico",staff:true,member:true}];throw Error("student route must not request privileged workspace")}});
assert.equal(attendance.get("staff"),null);assert.equal(attendance.get("workspace").hidden,true);assert.equal(rpc(attendance).length,1);
const deniedTreasury=await run("admin-rewards.html","rewards-admin.mjs",{admin:false});assert.equal(deniedTreasury.get("treasury").hidden,true);assert.equal(deniedTreasury.calls.filter(x=>x[0]==="function").length,0);
assert(!read("assets/rewards.mjs").includes('action:"treasury"'));assert(!read("rewards.html").includes('id="treasury"'));
const prospect=await run("alumno.html","student.mjs");assert.equal(prospect.get("prospect-guide").hidden,false);assert(!tables(prospect).some(x=>["acsa_course_materials","acsa_course_units","acsa_practice_attempts","acsa_calendar"].includes(x[1])));
for(const f of ["index.html","alumno.html","aranceles.html","mis-pagos.html","gda-legajo.html","presentismo.html","rewards.html"]){const h=read(f);assert(!/href="(?:\.\/|\/)admin(?:istracion|-aranceles|-gda|-presentismo|-rewards)\.html/.test(h),f);assert(!h.includes("Administración arancelaria"),f)}
assert(!read("assets/student-shell.mjs").includes('"./administracion.html"'));
for(const f of ["admin-aranceles.html","admin-gda.html","admin-presentismo.html","admin-rewards.html","mis-pagos.html"])assert.match(read(f),/name="robots" content="noindex/);
console.log("PASS — actual modules with HTML-derived DOM: public quote, superadmin-as-buyer, logout, admin denial/grant, personal charge eligibility, own benefit & GDA filters, staff attendance isolation, treasury denial and prospect campus gate. No production writes.");
