import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as navigation from "../assets/quote-navigation.mjs";
import {publicCourseLabel} from "../assets/public-course-labels.mjs";
// Execute the actual browser module entry points with a synthetic DOM and read-only DB double.
// No external calls, no real sign-up, orders, payments or account data.
class Element{
 constructor(){this.value="";this.hidden=true;this.children=[];this.textContent="";this.href="";}
 append(...els){this.children.push(...els);}
 replaceChildren(...els){this.children=els;this.value="";}
 remove(){}
 addEventListener(){}
 querySelector(){return new Element()}
}
const saved={document:globalThis.document,fetch:globalThis.fetch,location:globalThis.location};
const user={id:"fixture-account",email_confirmed_at:"fixture",is_anonymous:false};
let runIndex=0;
const sourceFor=file=>readFileSync(new URL("../assets/"+file,import.meta.url),"utf8").split("\n").filter(l=>!l.startsWith("import ")).join("\n");
async function run(file,search,verified,plans=[]){
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)};
 const calls=[],redirects=[];
 globalThis.document={getElementById:get,createElement:()=>new Element(),querySelector:()=>null};
 Object.defineProperty(globalThis,"location",{configurable:true,writable:true,value:{search,replace:x=>redirects.push(x),assign:x=>redirects.push(x)}});
 globalThis.fetch=async()=>({ok:false});
 const data={acsa_admins:null,acsa_tariff_plans:plans,acsa_courses:[{id:"paramedico",title:"Paramédico Profesional"},{id:"rcp",title:"RCP, DEA y Primeros Auxilios"}],acsa_enrollments:[],acsa_benefit_requests:[],acsa_referral_codes:null,acsa_tariff_contracts:[]};
 const db={auth:{onAuthStateChange(){}},functions:{invoke:async()=>{throw Error("Unexpected function invocation")}},
 from(table){calls.push(["read",table]);if(!Object.hasOwn(data,table))throw Error("Unexpected table "+table);const query={select:()=>query,order:()=>query,eq:()=>query,limit:()=>query,maybeSingle:()=>query,then:resolve=>resolve({data:data[table]}),insert:()=>{throw Error("Unexpected insert")},update:()=>{throw Error("Unexpected update")}};return query},
 rpc:async(name,args)=>{calls.push(["rpc",name,args]);assert.equal(name,"acsa_tariff_quote");return {data:{pricing_status:"approved",registration_cents:100,installment_count:1,installment_cents:100,gda_cents:100,discount_percent:0,mode:"monthly",total_cents:300}}}};
 globalThis.__quoteFixture={...navigation,publicCourseLabel,db,verifiedUser:async()=>verified?user:null,portalURL:"https://acsaedu.com.ar/alumno.html",capturePartnerRef:()=>{},loginReturn:()=>null,resetStudentShell:()=>{}};
 const imports="const {safeCourse,quoteLoginHref,selectedQuoteCourse,quoteSupportURL,quoteReturn,accountEmailRedirect,publicCourseLabel,db,verifiedUser,portalURL,capturePartnerRef,loginReturn,resetStudentShell}=globalThis.__quoteFixture;\n";
 await import("data:text/javascript;base64,"+Buffer.from(imports+sourceFor(file)+"\n// case "+(++runIndex)).toString("base64"));
 return {nodes,get,calls,redirects};
}
try{
 const unauthorized=await run("tariffs.mjs","?course=rcp",false);
 assert.equal(unauthorized.get("denied").hidden,false);assert.equal(unauthorized.get("workspace").hidden,true);
 assert.equal(unauthorized.get("quote-login").href,"./alumno.html?intent=quote&course=rcp");
 assert(unauthorized.get("quote-course-context").textContent.includes("RCP, DEA"));
 assert.equal(unauthorized.calls.length,0);
 const verified=await run("student.mjs","?intent=quote&course=rcp",true);
 assert.deepEqual(verified.redirects,["./aranceles.html?course=rcp"]);assert.equal(verified.calls.length,0);
 const missing=await run("tariffs.mjs","?course=rcp",true,[{course_id:"paramedico",pricing_status:"approved"}]);
 assert.equal(missing.get("course").value,"");assert(missing.get("quote").children[0].textContent.includes("No cambiamos el curso"));
 assert.equal(missing.calls.some(c=>c[0]==="rpc"),false);assert.equal(missing.redirects.length,0);
 const present=await run("tariffs.mjs","?course=rcp",true,[{course_id:"paramedico",pricing_status:"approved"},{course_id:"rcp",pricing_status:"approved"}]);
 assert.equal(present.get("course").value,"rcp");
 assert.deepEqual(present.calls.filter(c=>c[0]==="rpc"),[["rpc","acsa_tariff_quote",{p_course:"rcp",p_mode:""}]]);
 assert.equal(present.redirects.length,0);
 console.log("PASS — actual module code: anonymous gate, verified quote return, unavailable course fail-safe, requested course quoted without enrollment/payment writes.");
}finally{
 globalThis.document=saved.document;globalThis.fetch=saved.fetch;globalThis.location=saved.location;delete globalThis.__quoteFixture;
}

