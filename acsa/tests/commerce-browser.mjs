import assert from "node:assert/strict";
import {existsSync,readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
const chrome=[process.env.CHROME_BIN,"/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/usr/bin/chromium","/usr/bin/chromium-browser"].filter(Boolean).find(existsSync);
if(!chrome){console.log("Commerce browser smoke: Chromium unavailable (skipped)");process.exit(0)}
const temp=mkdtempSync(join(tmpdir(),"acsa-commerce-"));
try{
const src=new URL("../assets/commerce-shell.mjs",import.meta.url).href,base=new URL("../",import.meta.url).href;
const html=readFileSync(new URL("../comercial.html",import.meta.url),"utf8").replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"").replace("<head>",'<head><base href="'+base+'">').replace("</body>",'<output id="result">RUNNING</output><script type="module">'+
`import {mountCommerce,resetCommerce} from ${JSON.stringify(src)};
const $=id=>document.getElementById(id),check=(v,m)=>{if(!v)throw Error(m)};
try{
$("panel").hidden=false;$("metrics").innerHTML="<article><strong>0</strong><p>Órdenes</p></article>";
mountCommerce({user:{email:"test@example.invalid"},prices:[],courses:[{id:"test"}],eligible:[],certificates:[]});
check(document.body.classList.contains("am-ready"),"shell mounted");
const nav=k=>document.querySelector('.am-nav [data-route="'+k+'"]');
check(nav("home").getAttribute("aria-current")==="page","home current");
if(innerWidth<=1100){const m=document.querySelector(".am-mobile-menu"),s=document.querySelector(".am-sidebar");check(getComputedStyle(m).display!=="none","mobile menu");m.click();check(s.classList.contains("am-open"),"drawer opens")}
nav("prices").click();const f=$("price-form"),d=f.closest("dialog");check(d&&!d.open,"price form hidden");d.previousElementSibling.click();check(d.open,"price dialog opens");d.close();
nav("orders").click();check(!$("orders").closest(".panel").hidden,"orders visible");check($("price-form").closest(".panel").hidden,"prices hidden");
nav("certs").click();const cert=$("cert-form").closest("dialog");cert.previousElementSibling.click();check(cert.open,"certificate dialog opens");resetCommerce();check(!cert.open,"dialog closes on reset");
check(document.documentElement.scrollWidth<=innerWidth+1,"horizontal overflow");$("result").textContent="ACSA_COMMERCE_PASS";
}catch(e){$("result").textContent="ACSA_COMMERCE_FAIL: "+e.message}
`+'</script></body>');
const file=join(temp,"commerce.html");writeFileSync(file,html);
for(const width of [390,980,1280]){const r=spawnSync(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--allow-file-access-from-files","--no-first-run","--window-size="+width+",900","--user-data-dir="+join(temp,"profile-"+width),"--virtual-time-budget=3000","--dump-dom",pathToFileURL(file).href],{encoding:"utf8",timeout:25000,maxBuffer:4*1024*1024});assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/<output id="result">ACSA_COMMERCE_PASS<\/output>/,r.stdout.match(/<output id="result">[^<]*/)?.[0]||"No result");console.log("Commerce browser smoke "+width+"px passed")}
}finally{rmSync(temp,{recursive:true,force:true})}