import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {PUBLIC_COURSES,courseContext,courseRoutes,mergeCourses} from "../assets/iris-course-context.mjs";
import {advisor} from "../assets/iris-acsa-commercial.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const meta=JSON.parse(read("scripts/discovery-catalog-meta.json")),catalog=JSON.parse(read("scripts/discovery-catalog.json"));
const core=vm.createContext({});vm.runInContext(read("assets/iris-core-v1.js"),core);
const engine=core.IRISCore.create({education:true,name:"ACSA"});
assert.equal(PUBLIC_COURSES.length,16);
for(const c of PUBLIC_COURSES){
 assert.equal(c.path,"/"+meta.course_paths[c.id]);
 assert.equal(c.title,catalog.find(x=>x.id===c.id).title);
 assert.equal(c.hours,catalog.find(x=>x.id===c.id).hours);
 assert.equal(courseContext(c.path,"?course=invalid","#fake"),c);
 assert.equal(courseRoutes(c.id).tariffs,"/aranceles.html?course="+c.id);
 assert.equal(courseRoutes(c.id).catalog,c.path);
 const page=read(c.path.slice(1));assert.match(page,/data-iris-course-help/);assert.match(page,/iris-acsa\.mjs\?v=21/);
 const a=advisor(),k={courses:PUBLIC_COURSES,plans:{}},r=engine.turn(c.title,engine.freshSession(),k);
 const response=a(r,c.title,k);assert.equal(response.course?.id,c.id,c.title);assert.match(response.text,/horas/);
 assert(response.choices.some(([id])=>id==="tariffs-route"));assert(response.choices.some(([id])=>id==="team-consult"));
 const next=engine.turn("Cuotas",r.session,k);
 assert.equal(a(next,"Cuotas",k).course?.id,c.id);
}
assert.equal(courseContext("/paramedico.html")?.id,"paramedico");
assert.equal(courseContext("/","?course=bad"),null);
assert.equal(courseRoutes("https://example.com").tariffs,"/aranceles.html");
assert.equal(mergeCourses(null).length,16);assert.equal(mergeCourses([{id:"bad",title:"bad",hours:2}]).length,16);
console.log("PASS — 16 course contexts, fee routing, human handoff, catalog fallback and privacy allowlist.");
