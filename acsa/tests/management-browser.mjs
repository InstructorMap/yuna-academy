import assert from "node:assert/strict";
import {existsSync,readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
const chrome=[process.env.CHROME_BIN,"/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/usr/bin/chromium","/usr/bin/chromium-browser"].filter(Boolean).find(existsSync);
if(!chrome){console.log("Management browser smoke: Chromium unavailable (skipped)");process.exit(0)}
const temp=mkdtempSync(join(tmpdir(),"acsa-ui-"));
try{
const shell=new URL("../assets/management-shell.mjs",import.meta.url).href+"?v=browser-test";
const css=new URL("../assets/management.css",import.meta.url).href;
const workspace=new URL("../assets/management-workspace.mjs",import.meta.url).href+"?v=1";
const original=readFileSync(new URL("../administracion.html",import.meta.url),"utf8").replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"");
const base=new URL("../",import.meta.url).href;const body=original.replace("<head>",'<head><base href="'+base+'">').replace("</head>",'<link rel="stylesheet" href="'+css+'"></head>').replace("</body>",'<output id="smoke-result">RUNNING</output><script type="module">'+
`import {mountManagement,resetManagement} from ${JSON.stringify(shell)}; import {decorateXR} from ${JSON.stringify(workspace)};
const $=id=>document.getElementById(id);const expect=(x,m)=>{if(!x)throw Error(m)};
try{
$("staff").hidden=false;$("admin-only").hidden=false;$("people-panel").hidden=false;$("super-panel").hidden=false;
$("course").innerHTML='<option value="paramedico">Paramédico Profesional</option>';$("unit").innerHTML='<option value="1">Unidad 1</option>';
$("metrics").innerHTML='<article><strong>2</strong><p>Alumnos</p></article>';
const learning=document.createElement("section");learning.id="learning-staff";learning.className="panel";learning.innerHTML='<h2>Evaluaciones</h2><form><h3>Nueva actividad evaluable</h3><input required></form><form><h3>Nuevo aviso interno</h3><input required></form>';$("admin-only").append(learning);
const xr=document.createElement("section");xr.id="xr-editor-panel";xr.className="panel";xr.innerHTML='<h2>XR Studio</h2><form>'+['Nombre','Contexto','Objetivo','Orientación','FC','PAS','PAD','SpO2','FR','EtCO2','Temperatura','Sangrado','Deterioro'].map((t,i)=>'<label>'+t+(i===11?'<input type="checkbox" checked>':'<input required value="'+(i===0?'Caso de prueba':'1')+'">')+'</label>').join("")+'<fieldset><legend>Acciones</legend><label>Evaluación<input type="checkbox" checked></label></fieldset><button type="submit">Guardar borrador</button><button type="button">Nuevo borrador</button></form>';$("staff").append(xr);
function query(){return new Proxy({then(resolve){resolve({data:[],count:0,error:null})}},{get(t,k){return k==="then"?t.then:()=>query()}})}
const ctx={db:{from:query},user:{id:"test",email:"prueba@example.invalid"},admin:true,director:false,manager:true,courses:[{id:"paramedico",title:"Paramédico Profesional",hours:1200,units:12,published:true}],studentRows:[]};
mountManagement(ctx);
expect($("finance-link").hidden===false,"admin finance");if(innerWidth<=1100){const m=document.querySelector(".am-mobile-menu"),s=document.querySelector(".am-sidebar");expect(getComputedStyle(m).display!=="none","mobile menu visible");m.click();expect(s.classList.contains("am-open"),"drawer opens");m.click();expect(!s.classList.contains("am-open"),"drawer closes")}
expect($("create-course").closest("dialog"),"course dialog");
document.querySelector('.am-nav [data-route="courses"]').click();
const trigger=$("create-course").closest(".am-form-entry").querySelector(".am-launch");trigger.click();expect($("create-course").closest("dialog").open,"course modal opens");$("create-course").closest("dialog").close();
document.querySelector('.am-nav [data-route="xr"]').click();
const form=xr.querySelector("form"),d=form.closest("dialog");expect(d&&form.querySelectorAll(".am-step").length===4,"wizard four steps");d.parentElement.querySelector(".am-launch").click();expect(d.open,"XR dialog opens");const next=[...form.querySelectorAll("button")].find(b=>b.textContent==="Siguiente");next.click();expect(!form.querySelectorAll(".am-step")[1].hidden,"wizard next");next.click();next.click();expect(!form.querySelector('button[type="submit"]').hidden,"save final step");d.close();
$("super-panel").hidden=true;mountManagement({...ctx,admin:false,director:true});expect($("finance-link").hidden,"director finance hidden");expect(!document.querySelector('.am-nav [data-route="audit"]'),"director audit hidden");
expect(document.documentElement.scrollWidth<=innerWidth+1,"no horizontal overflow");
resetManagement();expect(!document.querySelector("dialog[open]"),"dialogs closed on reset");$("smoke-result").textContent="ACSA_UI_PASS";
}catch(e){$("smoke-result").textContent="ACSA_UI_FAIL: "+e.message;console.error(e)}
`+'</script></body>');
const file=join(temp,"smoke.html");writeFileSync(file,body);
for(const width of [390,980,1280]){const r=spawnSync(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--allow-file-access-from-files","--no-first-run","--window-size="+width+",900","--user-data-dir="+join(temp,"profile-"+width),"--virtual-time-budget=4000","--dump-dom",pathToFileURL(file).href],{encoding:"utf8",timeout:25000,maxBuffer:4*1024*1024});assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/<output id="smoke-result">ACSA_UI_PASS<\/output>/,r.stdout.match(/<output id="smoke-result">[^<]*/)?.[0]||"No result");console.log("Management browser smoke "+width+"px passed")}
}finally{rmSync(temp,{recursive:true,force:true})}
