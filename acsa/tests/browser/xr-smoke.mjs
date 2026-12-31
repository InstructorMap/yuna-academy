// Real page, real WebGL + DOM on desktop/mobile viewports. Auth/remote speech
// are deterministic test fixtures only; no production service or credentials.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {createReadStream} from "node:fs";
import {stat,mkdir,writeFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=resolve("acsa"),out=resolve("acsa-xr-browser-evidence");
await mkdir(out,{recursive:true});
const mime={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".glb":"model/gltf-binary",".wav":"audio/wav",".mp3":"audio/mpeg",".wasm":"application/wasm"};
const server=createServer(async(req,res)=>{
 try{const file=resolve(root,"."+decodeURIComponent(new URL(req.url,"http://localhost").pathname));if(!file.startsWith(root+sep))throw Error("outside");const s=await stat(file);if(!s.isFile())throw Error("not file");res.writeHead(200,{"Content-Type":mime[extname(file)]||"application/octet-stream","Content-Length":s.size});createReadStream(file).pipe(res)}
 catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const base="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true,args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"]});
const checks=[];
const mockClient=`const result={data:null,error:null};const task=()=>Object.assign(Promise.resolve(result),{abortSignal:()=>Promise.resolve(result)});export const db={rpc:task,auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),getSession:async()=>({data:{session:null}})}};export const verifiedUser=async()=>({id:"fixture-user"});`;
async function context(viewport,allowed){
 const ctx=await browser.newContext({viewport,deviceScaleFactor:viewport.width<500?2:1,hasTouch:viewport.width<500,isMobile:viewport.width<500});
 await ctx.route("**/*",async route=>{
  const url=new URL(route.request().url());if(url.origin!==base)return route.abort();
  if(url.pathname==="/assets/student-client.mjs")return route.fulfill({contentType:"text/javascript",body:mockClient});
  if(url.pathname==="/assets/private-client.mjs")return route.fulfill({contentType:"text/javascript",body:`export {db} from "./student-client.mjs?v=1";export async function access(){${allowed?'return {u:{id:"fixture-user"},admin:false,director:false,courses:[{id:"paramedico"}]}':'throw Error("signin")'}}export const bundle=async()=>({});`});
  return route.continue();
 });
 await ctx.addInitScript(()=>{window.ACSAKokoroClient={preload:async()=>true,play:async(text,who,options)=>{options.onStart?.(.15);options.onTime?.(.15,.15);return "spoken"}}});
 return ctx
}
const waitText=async(page,selector,regex)=>page.waitForFunction(({selector,source,flags})=>new RegExp(source,flags).test(document.querySelector(selector)?.textContent||""),{selector,source:regex.source,flags:regex.flags},{timeout:45000});
try{
 const denied=await context({width:390,height:844},false),p=await denied.newPage();
 await p.goto(base+"/simulador.html?practice=hemorrhage-4");
 await p.getByRole("button",{name:"Reintentar"}).waitFor({state:"visible"});
 assert.equal(await p.locator("#ux-workspace").count(),0);
 checks.push("Acceso rechazado: no se monta el simulador");await denied.close();
 for(const viewport of [{width:1280,height:800},{width:390,height:844},{width:412,height:915},{width:844,height:390}]){
  const label=String(viewport.width),ctx=await context(viewport,true),page=await ctx.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  try{
   await page.goto(base+"/simulador.html?practice=hemorrhage-4");
   await page.getByRole("button",{name:"Recibir despacho",exact:true}).click({timeout:30000});
   const dialog=page.locator(".acsa-arrival[open]");
   await dialog.getByRole("button",{name:"Explorar la escena"}).click();
   await page.locator("#ux-workspace").waitFor({state:"visible"});
   await waitText(page,"#room-status",/3\/3 · Escena 3D activa/);
   await waitText(page,"#phase",/En curso/);
   const canvas=page.locator("#room-canvas canvas[data-engine]");assert.ok(await canvas.evaluate(c=>c.width>0&&c.height>0));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"Horizontal overflow at "+label);
   const bounds=async()=>{const b=await canvas.boundingBox();assert.ok(b&&b.width>=viewport.width*.96&&b.height>=viewport.height*.94,JSON.stringify({viewport,b}));return b};
   const menu=()=>page.locator(".xr-menu summary").click(),chat=()=>page.locator(".xr-chat summary").click();
   await page.locator('#asset-patient[data-state="ready"]').waitFor({state:"attached",timeout:35000});
   await page.waitForSelector('#room-canvas canvas[data-rendered="patient"]');
   const initial=await bounds();
   async function checkScene(frame,drawer=false){
    // Examine actual composited pixels in the central scene, away from HUD bars.
    if(!frame)frame=await page.screenshot({scale:"css",type:"jpeg",quality:65});
     const spread=await page.evaluate(async ([b,drawer])=>{
      const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],{type:"image/"+(b.startsWith("iVBOR")?"png":"jpeg")}));
      const ctx=new OffscreenCanvas(64,48).getContext("2d");
      ctx.drawImage(bitmap,bitmap.width*.22,bitmap.height*.24,bitmap.width*.56,bitmap.height*(drawer ? .19 : .46),0,0,64,48);bitmap.close();
      const pixels=ctx.getImageData(0,0,64,48).data;
      let low=255,high=0;for(let k=0;k<pixels.length;k+=4){const v=(pixels[k]+pixels[k+1]+pixels[k+2])/3;low=Math.min(low,v);high=Math.max(high,v)}
      return high-low
     },[frame.toString("base64"),drawer]);
     assert.ok(spread>85,"Blank clinical scene "+label+" spread "+spread)
   }
   async function evidence(name){
    const png=await page.screenshot({path:resolve(out,label+"-"+name+".png")});
    if(name==="3d"||name==="equipment"||name==="bedside"||name==="connections"||name==="face"||name==="tutors"){
     await checkScene(png,name==="equipment");
     const jpg=await page.screenshot({type:"jpeg",quality:55,scale:"css"});
     await checkScene(jpg,name==="equipment");
     const data=jpg.toString("base64");
     for(let i=0;i<data.length;i+=5000)console.log("XRIMAGE_"+label+"_"+name+" "+data.slice(i,i+5000));
    }
   }
   if(label==="1280"){
    const samples=await page.evaluate(async()=>{
     const {roomTone}=await import("/assets/room-tone.mjs");
     const results=[];
     for(const name of ["ambulance","helicopter","hospital","street","home"]){
      const ctx=new OfflineAudioContext(1,32000,8000);
      const sound=roomTone(ctx,ctx.destination,name,1);
      const suspended=ctx.suspend(3).then(()=>{sound.priority(true);return ctx.resume()});
      const audio=await ctx.startRendering();await suspended;sound.stop();
      const a=audio.getChannelData(0),rms=(start,end)=>Math.sqrt(a.slice(start,end).reduce((sum,v)=>sum+v*v,0)/(end-start));
      const pcm=Uint8Array.from(a.slice(0,24000),x=>Math.max(0,Math.min(255,128+Math.round(115*x))));
      results.push({name,normal:rms(0,24000),quiet:rms(26400,32000),audio:btoa(String.fromCharCode(...pcm))});
     }
     return results
    });
    for(const {name,normal,quiet,audio} of samples){
     assert.ok(normal>.001&&quiet>0&&quiet<normal*.53,name+" ambient priority");
     console.log("XRLEVEL",name,normal,quiet);
     for(let k=0;k<audio.length;k+=5000)console.log("XRTONE_"+name+" "+audio.slice(k,k+5000));
    }
   }
   await evidence("3d");
   const weatherMenu=page.locator(".xr-menu");
   await weatherMenu.locator("summary").click();
   await weatherMenu.locator(".field-environment").selectOption("street");
   await weatherMenu.getByRole("button",{name:"Siniestro nocturno"}).click();
   await page.waitForTimeout(650);
   await page.screenshot({path:resolve(out,label+"-night.png")});
   await weatherMenu.locator("summary").click();
   await weatherMenu.getByRole("button",{name:"Volver a calle diurna"}).click();
   await weatherMenu.locator("summary").click();
   await weatherMenu.locator(".field-environment").selectOption("ambulance");
   await weatherMenu.locator("summary").click();
   assert.equal(await canvas.getAttribute("data-face"),"active");
   if(label==="390"||label==="844"){
    await menu();
    await page.locator(".xr-menu .ux-camera").filter({hasText:"Rostro"}).click();
    await page.waitForTimeout(750);
    await evidence("face");
    await menu();
    await page.locator(".xr-menu .ux-camera").filter({hasText:"Primera persona"}).click();
    await page.waitForSelector("canvas[data-bedside=active]");
    await evidence("bedside");
    await menu();
    await page.locator(".xr-menu .ux-camera").filter({hasText:"Tutores"}).click();
    await page.waitForSelector("#room-canvas canvas[data-tutors=ready]");
    await page.waitForTimeout(450);
    assert.equal(await canvas.getAttribute("data-bedside"),null);
    await evidence("tutors");
    await menu();
    await page.locator(".xr-menu .ux-camera").filter({hasText:"General"}).click();
   }
   await page.locator('[data-panel="equipment"]').click();
   await page.locator("#ux-pane-equipment").waitFor({state:"visible"});
   assert.deepEqual(await bounds(),initial);
   const drawer=await page.locator(".ux-side").boundingBox();
   assert.ok(drawer.width*drawer.height<viewport.width*viewport.height*.44);
   await evidence("equipment");
   await page.locator('#ux-pane-equipment [data-zone="monitor"]').click();
   await page.locator('#room-actions [data-room-action="monitor_on"]').click();
   assert.ok(await page.locator('#room-actions [data-room-action="monitor_off"]').isEnabled());
   if(label==="390"||label==="844"){
    await page.locator('#ux-pane-equipment [data-zone="oxygen"]').click();
    await page.locator('#room-actions [data-room-action="oxygen_on"]').click();
    await page.waitForSelector('canvas[data-connected="monitor oxygen"]');
    await page.locator(".ux-drawer-close").click();
    await menu();
    await page.locator(".xr-menu .ux-camera").filter({hasText:"Conexiones"}).click();
    await page.waitForTimeout(450);
    await evidence("connections");
    await page.locator('[data-panel="equipment"]').click();
    await page.locator('#ux-pane-equipment [data-zone="oxygen"]').click();
    await page.locator('#room-actions [data-room-action="oxygen_off"]').click();
    await page.waitForSelector('canvas[data-connected="monitor"]');
   }
   await page.locator(".ux-drawer-close").click();
   await menu();
   await page.locator('[data-field="360"]').click();
   await page.locator('[data-field="station-next"]').click();
   assert.equal(await page.locator('[data-field="360"]').getAttribute("aria-pressed"),"true");
   await checkScene();
   await page.screenshot({path:resolve(out,label+"-360.png")});
   await menu();
   await page.locator('[data-field="3d"]').click();
   await menu();
   await page.getByLabel("Entorno de práctica").selectOption("hospital");
   await waitText(page,".room-heading h2",/Shock room/);
   await menu();
   await waitText(page,"#phase",/En curso/);
   await page.locator('[data-field="fullscreen"]').click();
   await page.waitForFunction(()=>document.querySelector('[data-field="fullscreen"]').getAttribute("aria-pressed")==="true");
   await bounds();await page.screenshot({path:resolve(out,label+"-fullscreen.png")});
   await page.locator('[data-field="fullscreen"]').click();
   await page.locator('[data-panel="patient"]').click();
   const assessment=page.locator('[data-clinical-action="assess_a"]');
   await assessment.click();
   assert.equal(await assessment.getAttribute("data-recorded"),"true");
   await chat();
   await page.locator('[data-actor="patient"]').click();
   await chat();
   await page.locator(".ux-text").click();
   await page.locator("#case-dialogue-input").fill("¿Qué te pasó?");
   await page.locator("#case-dialogue-send").click();
   await waitText(page,"#case-dialogue-log",/Daniel/i);
   assert.equal(await page.locator("#case-dialogue-target").inputValue(),"patient");
   assert.equal(await page.locator('[data-field="vr"]').isDisabled(),true);
   const clear=await page.evaluate(()=>{
    document.documentElement.classList.add("case-native");
    try{return ["#ux-workspace",".ux-stage","#case-scene","#room-body","#room-viewport","#room-canvas"].every(sel=>{const css=getComputedStyle(document.querySelector(sel));return css.backgroundColor==="rgba(0, 0, 0, 0)"&&css.backgroundImage==="none"})}
    finally{document.documentElement.classList.remove("case-native")}
   });
   assert.ok(clear,"Native camera web layers must be transparent");
   assert.equal(errors.length,0,errors.join("\n"));
   checks.push(label+": despacho, escena, cambio de ambiente sin reinicio, 360, pantalla, valoración, Daniel y fallback VR");
  }catch(e){console.error(label,errors,await page.locator("#room-status, #asset-patient").allTextContents());await page.screenshot({path:resolve(out,label+"-failure.png")}).catch(()=>{});throw e}
  finally{await ctx.close()}
 }
}finally{await writeFile(resolve(out,"checks.json"),JSON.stringify({checks,auth:"fixture",speech:"fixture",graphics:"Chromium SwiftShader, no physical headset"},null,2));await browser.close();await new Promise(r=>server.close(r))}
console.log(checks.join("\n"));
