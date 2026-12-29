import {strict as assert} from "node:assert";
import {pageKey,classifyLink,classifySource,PAGES,SOURCE_CHANNELS} from "../assets/metrics-core.mjs";
const base="https://acsaedu.com.ar/formaciones/rcp-dea-primeros-auxilios.html";
assert.equal(pageKey("/"),"home");
assert.equal(pageKey("/acerca.html"),"about");
assert.equal(pageKey("/recursos-de-difusion.html"),"resources");
assert.equal(pageKey("/conocimiento/checklist-elegir-curso.html"),"guide_checklist");
assert.equal(pageKey("/conocimiento/comparador-cursos.html"),"guide_compare");
assert.equal(classifyLink("/conocimiento/comparador-cursos.html",base),"guide_click");
assert.equal(pageKey("/formaciones/rcp-dea-primeros-auxilios.html"),"course_rcp");
assert.equal(pageKey("/alumno.html"),null);
assert.equal(pageKey("/pagos.html"),null);
assert.equal(pageKey("/regisa/"),null);
assert.equal(pageKey("/constructor"),null);
assert.equal(classifySource("https://www.google.com.ar/search?q=private","",base),"search");
assert.equal(classifySource("https://gemini.google.com/app","",base),"ai");
assert.equal(classifySource("https://chatgpt.com/c/private","",base),"ai");
assert.equal(classifySource("https://l.instagram.com/","",base),"social");
assert.equal(classifySource("https://fake-google.com/","",base),"referral");
assert.equal(classifySource("https://google.com.evil.com/","",base),"referral");
assert.equal(classifySource("","?utm_source=YouTube&utm_campaign=example+secret",base),"social");
assert.equal(classifySource("","?utm_source=person@example.org",base),"direct");
assert.equal(classifySource("https://acsaedu.com.ar/","",base),"internal");
assert.equal(classifyLink("/aranceles.html?course=rcp&other=private",base),"tariff_click");
assert.equal(classifyLink("https://wa.me/12345",base),"contact_click");
assert.equal(classifyLink("/#contacto",base),"contact_click");
assert.equal(classifyLink("/conocimiento/orientacion.html",base),"orientation_click");
for (const path of ["/","/#guias-perfiles","/paramedico.html"]) assert.equal(classifyLink("https://regisa.com.ar"+path,base),"regisa_click");
for (const url of ["https://regisa.com.ar.example.org/","https://regisa.com.ar/?code=private","https://regisa.com.ar/admin"]) assert.equal(classifyLink(url,base),null);
assert.equal(classifyLink("/regisa/",base),"regisa_click");
assert.equal(classifyLink("https://example.org/aranceles.html",base),null);
assert.equal(classifyLink("/alumno.html",base),null);
assert.equal(Object.values(PAGES).includes("payments"),false);
assert.equal(SOURCE_CHANNELS.length,7);
console.log("PASS — public page taxonomy, coarse source classification, private pages excluded, click classification.");

// Exercise consent and network payload with isolated DOM/storage/fetch doubles.
class El{
 constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.attrs={};}
 append(...els){this.children.push(...els);}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,v){this.listeners[k]=v;}
}
const footer=new El("footer"),body=new El("body"),listeners={},writes=[];
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
globalThis.localStorage=storage();globalThis.sessionStorage=storage();
Object.defineProperty(globalThis,"location",{value:{pathname:"/formaciones/rcp-dea-primeros-auxilios.html",href:base,search:"?utm_source=google&utm_campaign=no-transmit",origin:"https://acsaedu.com.ar"},configurable:true});
globalThis.document={referrer:"https://www.google.com/search?q=not-transmitted",body,createElement:t=>new El(t),querySelector:selector=>selector.startsWith("footer")?footer:null,addEventListener:(k,fn)=>listeners[k]=fn};
globalThis.fetch=async(url,opts)=>{writes.push({url,opts,body:JSON.parse(opts.body)});return {ok:true,status:201}};
await import("../assets/metrics.js");
const consentButton=footer.children[0].children[0];
assert.equal(writes.length,0,"No network before explicit consent");
consentButton.listeners.click();
assert.equal(writes.length,1);
assert.equal(writes[0].body.event_key,"view");
assert.equal(writes[0].body.source_channel,"search");
assert.equal(writes[0].opts.referrerPolicy,"no-referrer");
assert.equal(JSON.stringify(writes[0].body).includes("no-transmit"),false);
assert.equal(JSON.stringify(writes[0].body).includes("not-transmitted"),false);
assert.deepEqual(Object.keys(writes[0].body).sort(),["campaign_key","event_key","page","project_key","session_id","source_channel","zone"].sort());
const a={dataset:{},closest:()=>null,matches:()=>false,getAttribute:()=>"/aranceles.html?course=rcp&secret=not-transmitted"};
listeners.click({target:{closest:()=>a}});
listeners.click({target:{closest:()=>a}});
assert.equal(writes.length,2,"deduplicates same page action");
assert.equal(writes[1].body.event_key,"tariff_click");
listeners.toggle({target:{matches:()=>true,open:true}});
assert.equal(writes[2].body.event_key,"faq_open");
consentButton.listeners.click();
listeners.click({target:{closest:()=>a}});
assert.equal(writes.length,3,"No new network after opt-out");
assert.equal(sessionStorage.getItem("acsa-metrics-session-v3"),null);
console.log("PASS — consent off by default, exact allowlisted payload, deduplication, FAQ and tariff intent, opt-out.");
