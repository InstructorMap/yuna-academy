import {loginReturn} from "./private-navigation.mjs?v=5";
// Narrow, same-site navigation for the public course -> verified account -> quotation flow.
// This module never creates enrollment, contracts, orders or payments.
export function safeCourse(value){
 return typeof value==="string"&&/^[a-z0-9-]{1,80}$/.test(value)?value:null;
}
export function quoteLoginHref(course){
 const p=new URLSearchParams({intent:"quote"}),id=safeCourse(course);
 if(id)p.set("course",id);
 return "./alumno.html?"+p.toString();
}
export function quoteReturn(search){
 const p=new URLSearchParams(search);
 if(p.get("intent")!=="quote")return null;
 const id=safeCourse(p.get("course"));
 return "./aranceles.html"+(id?"?course="+encodeURIComponent(id):"");
}
export function accountEmailRedirect(portalURL,search){
 const p=new URLSearchParams(search),u=new URL(portalURL),id=safeCourse(p.get("course"));
 if(id)u.searchParams.set("course",id);
 if(p.get("intent")==="quote")u.searchParams.set("intent","quote");
 const ret=loginReturn(p.get("return"));if(ret)u.searchParams.set("return",ret);
 return u.href;
}
// No silent fallback to a different course for a student. Admin keeps its usual default.
export function selectedQuoteCourse(plans,requested,current,admin=false){
 const has=id=>!!id&&plans.some(p=>p.course_id===id);
 if(has(current))return current;
 if(has(requested))return requested;
 if(admin&&!requested)return has("paramedico")?"paramedico":plans[0]?.course_id||"";
 return "";
}
export function quoteSupportURL(title){
 const subject=typeof title==="string"&&title.trim()? " sobre "+title.trim():" sobre una formación";
 return "https://wa.me/5492213642475?text="+encodeURIComponent("Hola, quisiera consultar el arancel, la modalidad y los requisitos de inscripción"+subject+" de ACSA. Gracias.");
}
