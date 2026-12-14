import assert from "node:assert/strict";
import {existsSync,readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {cardPixels} from "../assets/gda-card-png.mjs";
assert.deepEqual(cardPixels,{width:1011,height:638});
const sql=readFileSync(new URL("../database/acsa-gda-card-faces-v1.sql",import.meta.url),"utf8");
assert.equal((sql.match(/end \$\$;/g)||[]).length,2);
assert.match(sql,/jsonb_each\(p_manifest\)\)<>6/);
assert.match(sql,/card_faces_incomplete/);
const chrome=[process.env.CHROME_BIN,"/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/usr/bin/chromium","/usr/bin/chromium-browser"].filter(Boolean).find(existsSync);
if(!chrome)throw Error("Chromium required for card PNG test");
const dir=mkdtempSync(join(tmpdir(),"acsa-card-"));
try{
 const mod=new URL("../assets/gda-card-png.mjs",import.meta.url).href;
 const sample='<svg xmlns="http://www.w3.org/2000/svg" width="85.6mm" height="54mm" viewBox="0 0 242.6457 153.0709"><rect x="0" y="0" width="242.6457" height="153.0709" fill="#092b50"/><text x="10" y="25" font-family="Arial" font-size="12" fill="#fff">ACSA · Prueba sin validez</text></svg>';
 const runner="import {cardPNG,validateCardSVG} from "+JSON.stringify(mod)+";\nconst sample="+JSON.stringify(sample)+";\nconst out=document.getElementById('result');\n"+'try{const blob=await cardPNG(new Blob([sample],{type:"image/svg+xml"}));const a=new DataView(await blob.arrayBuffer());if(a.getUint32(0)!==0x89504e47||a.getUint32(16)!==1011||a.getUint32(20)!==638)throw Error("PNG dimensions");for(const attack of [sample.replace("</svg>","<script>alert(1)</script></svg>"),sample.replace("</svg>",\'<image href="https://example.invalid/leak"/></svg>\'),sample.replace("<rect ","<rect onclick=\\"alert(1)\\" "),sample.replace("#092b50","url(https://example.invalid)")]){let rejected=false;try{validateCardSVG(attack)}catch{rejected=true}if(!rejected)throw Error("unsafe SVG accepted")}out.textContent="CARD_PNG_PASS"}catch(e){out.textContent="CARD_PNG_FAIL "+e.message}';
 writeFileSync(join(dir,"test.mjs"),runner);writeFileSync(join(dir,"index.html"),'<meta charset="utf-8"><output id="result">RUNNING</output><script type="module" src="./test.mjs"></script>');
 const r=spawnSync(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--allow-file-access-from-files","--virtual-time-budget=10000","--dump-dom",pathToFileURL(join(dir,"index.html")).href],{encoding:"utf8",timeout:30000,maxBuffer:2*1024*1024});assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/<output id="result">CARD_PNG_PASS<\/output>/);
 console.log("GDA card PNG: real browser rasterization 1011×638, unsafe SVG/external resource denial passed");
}finally{rmSync(dir,{recursive:true,force:true})}
