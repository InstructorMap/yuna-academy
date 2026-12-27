// Runs only against an isolated static fixture. Never calls the production campus or a real microphone.
import {createServer} from "node:http";
import {existsSync,readFileSync,mkdtempSync,rmSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {join,resolve,extname} from "node:path";
import {tmpdir} from "node:os";
import {spawn} from "node:child_process";
const chrome=[process.env.CHROME_BIN,"/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/opt/google/chrome/chrome","/usr/lib/chromium/chromium"].filter(Boolean).find(existsSync);
if(!chrome){console.log("Case browser: Chromium unavailable in this runner");process.exit(0)}
const base=fileURLToPath(new URL("../",import.meta.url));
async function exercise(){
 const received=[],errors=[];
 const milestone=name=>fetch("/progress?step="+name);
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const el=s=>document.querySelector(s),click=s=>{check(el(s),"missing "+s);el(s).click()};
 const wait=async test=>{for(let i=0;i<250;i++){if(test())return;await new Promise(r=>setTimeout(r,60))}throw Error("timeout "+test+" / "+(el("#room-status")?.textContent||"")+" / "+JSON.stringify([el(".field-status")?.innerText,el("[data-field=vr]")?.disabled,el("#phase")?.textContent])+" / "+errors.join(" "))};
 window.addEventListener("error",e=>errors.push(e.message));
 window.addEventListener("unhandledrejection",e=>errors.push(String(e.reason)));
 Object.defineProperty(navigator,"xr",{configurable:true,value:undefined});
 window.ACSAKokoroClient={play:async(t,w,o)=>{received.push(w);o.onStart(1)}};
 let rec;
 window.SpeechRecognition=class{start(){rec=this;this.onstart()}stop(){this.onend()}abort(){}};
 try{
  await wait(()=>el(".ux-primary"));
  click(".ux-brief-copy .check-sound");
  await wait(()=>el(".case-check").open);
  click("[data-preview=apollo]");await wait(()=>received.at(-1)==="apollo");
  click(".case-check [data-mic]");await wait(()=>el(".case-check [data-stt]").textContent.includes("Escuchando"));
  rec.onresult({results:[Object.assign([{transcript:"¿Me escuchás, Sofía?"}],{isFinal:true})],resultIndex:0});
  await wait(()=>received.at(-1)==="sophia");
  check(el("#phase").textContent==="Preparado","device check changed case");
  click(".case-check [data-close]");
  check(!el(".case-check [data-heard]").textContent,"check retained transcript");
  await milestone("preflight");
  click(".ux-primary");click("[data-actions] button:last-child");
  check(el("[data-notice]").textContent,"missed safety check");
  el("[data-options] select").selectedIndex=2;click(".dispatch-primary");click(".dispatch-primary");
  await wait(()=>el("#phase").textContent==="En curso");
  check(el("#room-canvas canvas"),"No 3D canvas");
  await milestone("scene");
  click(".ux-mic");click(".ux-mic-permission button");
  for(const transcript of ["Daniel, qué te pasó","Apolo cómo empiezo","Sofía me escuchás","Apollo y Sofía qué opinan"]){
   await wait(()=>el(".ux-mic").dataset.active==="true");
   rec.onresult({results:[Object.assign([{transcript}],{isFinal:true})],resultIndex:0});rec.onend();
  }
  await wait(()=>el(".ux-mic").dataset.active==="true");
  await milestone("actors");
  check(received.slice(-5).join()==="patient,apollo,sophia,apollo,sophia","wrong order "+received.join());
  rec.onresult({results:[Object.assign([{transcript:"finalizar caso"}],{isFinal:false})],resultIndex:0});rec.onend();
  await wait(()=>el("#case-dialogue-input").value==="finalizar caso");
  check(el("#phase").textContent==="En curso","partial command executed");
  el("#case-dialogue-input").value="";click(".ux-text");click(".ux-mic");
  await wait(()=>el(".ux-mic").dataset.active==="true");
  rec.onresult({results:[Object.assign([{transcript:"Hola, Daniel, ¿me escuchás? ¿Dónde te duele?"}],{isFinal:true})],resultIndex:0});rec.onend();
  await wait(()=>el(".ux-feedback").textContent.includes("en la pierna"));
  await wait(()=>el(".ux-mic").dataset.active==="true");
  click(".ux-end-voice");
  check(el(".ux-stage").clientHeight>100,"stage too small");
  check(el(".ux-workspace").scrollWidth<=innerWidth+3,"horizontal overflow");
  const mode=k=>click('[data-field="'+k+'"]');
  await milestone("conversation");
  mode("360");await wait(()=>el('[data-field="360"]').getAttribute('aria-pressed')==="true");
  mode("center");mode("3d");
  mode("gear");mode("take-gauze");
  check(!el('[data-field="cancel"]').hidden,"supply not available");
  mode("cancel");mode("gear");mode("take-radio");mode("cancel");
  await wait(()=>el('[data-field="vr"]').disabled&&!el(".field-status").hidden&&!el("[data-vr-fallback]").hidden&&el("[data-vr-fallback]").textContent.includes("360"));
  check(!el('[data-field="360"]').disabled,"fallback unavailable after using equipment");
  mode("ar");check(el(".field-modal").open,"missing AR selection");el(".field-modal").close();
  check(el("#phase").textContent==="En curso","mode switch reset case");
  check(el("#events").textContent.includes("DANIEL")||el("#events").textContent.includes("PATIENT"),"lost interview");
  check(!el("#events").textContent.includes("Control simulado"),"moving an object mutated the case");
  click("#finish");
  check(el("#review-observations").textContent.includes("Tránsito"),"safety missing from debrief");
  check(errors.length===0,errors.join(","));
  await fetch("/complete",{method:"POST",body:"passed"});
 }catch(e){await fetch("/complete",{method:"POST",body:String(e).slice(0,500)})}
}
let finish;
const done=new Promise(r=>finish=r);
const started=Date.now();let step="start",timer;
function watch(){
 clearTimeout(timer);
 timer=setTimeout(()=>finish("Browser stalled after "+step),40000);
}
const server=createServer((req,res)=>{
 const path=new URL(req.url,"http://localhost").pathname;
 if(path==="/progress"){
  step=new URL(req.url,"http://localhost").searchParams.get("step");
  console.log("Case milestone",step,Date.now()-started);watch();res.end();return
 }
 if(path==="/complete"){let body="";req.on("data",d=>body+=d);req.on("end",()=>{res.end();finish(body)});return}
 const src=resolve(base,"."+path);
 if(!src.startsWith(base)||!existsSync(src)||path.endsWith("/")){res.writeHead(404);res.end();return}
 let data=readFileSync(src);
 if(path==="/simulador.html")data=data.toString().replace("</body>","<script>("+exercise.toString()+")()</script></body>");
 if(path==="/assets/private-client.mjs")data="export const db={auth:{onAuthStateChange(){}}},access=async()=>({courses:[{id:'paramedico'}]}),bundle=async()=>({});";
 if(path==="/assets/student-client.mjs")data="export const db={auth:{getSession:async()=>({data:{}})}},verifiedUser=async()=>null;";
 const type=({".mjs":"text/javascript",".js":"text/javascript",".html":"text/html",".css":"text/css",".glb":"model/gltf-binary"})[extname(src)];
 res.writeHead(200,{"Content-Type":type||"application/octet-stream","Content-Security-Policy":"connect-src 'self'; img-src 'self' blob: data:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:"});res.end(data);
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const profile=mkdtempSync(join(tmpdir(),"acsa-case-"));
const child=spawn(chrome,["--headless","--no-sandbox","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader","--no-first-run","--window-size=420,880","--user-data-dir="+profile,"http://127.0.0.1:"+server.address().port+"/simulador.html"],{stdio:"ignore"});
child.on("error",e=>finish(String(e)));child.on("exit",()=>finish("Browser exited"));
watch();const limit=setTimeout(()=>finish("Browser time limit after "+step),105000);
try{const result=await done;if(result!=="passed")throw Error(result);console.log("Chromium: preflight, interrupted speech, mixed greeting, dispatch, 3D, 360, actor switching, debrief OK")}
finally{clearTimeout(limit);clearTimeout(timer);child.kill();server.closeAllConnections();server.close();await new Promise(r=>setTimeout(r,400));rmSync(profile,{force:true,recursive:true,maxRetries:4})}
