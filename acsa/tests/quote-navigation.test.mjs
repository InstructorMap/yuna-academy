import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {safeCourse,quoteLoginHref,quoteReturn,accountEmailRedirect,selectedQuoteCourse,quoteSupportURL} from "../assets/quote-navigation.mjs";
import {COURSE_LABELS,publicCourseLabel} from "../assets/public-course-labels.mjs";
import {classifyLink,pageKey} from "../assets/metrics-core.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const catalog=JSON.parse(read("scripts/discovery-catalog.json"));
assert.deepEqual(Object.keys(COURSE_LABELS).sort(),catalog.map(c=>c.id).sort());
for(const c of catalog){
 assert.equal(publicCourseLabel(c.id),c.title);
 const relative=quoteLoginHref(c.id),p=new URL(relative,"https://acsaedu.com.ar/aranceles.html");
 assert.equal(p.pathname,"/alumno.html");assert.equal(quoteReturn(p.search),"./aranceles.html?course="+c.id);
 const redirect=new URL(accountEmailRedirect("https://acsaedu.com.ar/alumno.html",p.search));
 assert.equal(redirect.pathname,"/alumno.html");assert.equal(quoteReturn(redirect.search),"./aranceles.html?course="+c.id);
 const whatsapp=new URL(quoteSupportURL(c.title));assert.equal(whatsapp.hostname,"wa.me");
 assert.equal(whatsapp.pathname,"/5492213642475");assert(whatsapp.searchParams.get("text").includes(c.title));
 assert.equal(classifyLink(whatsapp.href,"https://acsaedu.com.ar/"),"contact_click");
 assert.equal(classifyLink("/aranceles.html?course="+c.id,"https://acsaedu.com.ar/"),"tariff_click");
}
for(const bad of ["//evil.invalid","https://evil.invalid","rcp&intent=other","../admin","x".repeat(81),"rcp<script>",""]){
 assert.equal(safeCourse(bad),null);assert.equal(quoteLoginHref(bad),"./alumno.html?intent=quote");
 assert.equal(quoteReturn("?intent=quote&course="+encodeURIComponent(bad)),"./aranceles.html");
}
assert.equal(quoteReturn("?course=rcp"),null);assert.equal(quoteReturn("?intent=checkout&course=rcp"),null);
assert.equal(accountEmailRedirect("https://acsaedu.com.ar/alumno.html","?course=rcp&return=https%3A%2F%2Fevil.invalid"),"https://acsaedu.com.ar/alumno.html?course=rcp");
const plans=[{course_id:"paramedico"},{course_id:"rcp"}];
assert.equal(selectedQuoteCourse(plans,"rcp",""),"rcp");
assert.equal(selectedQuoteCourse(plans,"unknown",""),"");
assert.equal(selectedQuoteCourse(plans,null,""),"");
assert.equal(selectedQuoteCourse(plans,"unknown","rcp"),"rcp");
assert.equal(selectedQuoteCourse(plans,null,"",true),"paramedico");
assert.equal(selectedQuoteCourse([],"rcp",""),"");
assert.equal(pageKey("/alumno.html"),null);assert.equal(pageKey("/aranceles.html"),null);
for(const name of ["alumno.html","aranceles.html"]){const txt=read(name);assert.match(txt,/name="robots" content="noindex/);assert(!txt.includes("assets/metrics.js"))}
assert(read("assets/student.mjs").includes("if(quoteDestination&&!recovering){location.replace(quoteDestination);return}"));
assert(read("assets/student.mjs").includes("emailRedirectTo:accountEmailRedirect(portalURL,location.search)"));
assert(read("assets/tariffs.mjs").includes('selectedQuoteCourse(options,requestedCourse,old,false)'));
console.log("PASS — all 16 course routes, safe signup return, explicit selection & privacy boundaries.");
