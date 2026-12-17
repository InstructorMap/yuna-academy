import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {dirname,resolve,relative} from "node:path";
import {mkdir,rm,copyFile,readFile,writeFile,lstat} from "node:fs/promises";
const here=resolve(dirname(fileURLToPath(import.meta.url)),".."),repo=resolve(here,"../.."),dest=resolve(here,"www");
const list=execFileSync("git",["ls-files","-z","acsa"],{cwd:repo,encoding:"utf8",maxBuffer:32*1024*1024}).split("\0").filter(Boolean);
const allowed=/\.(?:html|js|mjs|css|svg|png|jpe?g|webp|avif|gif|ico|woff2?|ttf|glb|gltf|bin|ktx2|wasm|mp3|ogg|wav|webm|mp4)$/i;
const selected=list.filter(p=>(/^acsa\/[^/]+\.html$/i.test(p)||p.startsWith("acsa/assets/"))&&allowed.test(p)&&!/(^|\/)(?:\.|private[-_]data|private[-_]materials|secrets?|credentials?|backups?|tests?)(?:\/|$)/i.test(p));
await rm(dest,{recursive:true,force:true});await mkdir(dest,{recursive:true});
for(const path of selected){const source=resolve(repo,path),target=resolve(dest,path.slice(5));if(!target.startsWith(dest+"/"))throw Error("unsafe path");const st=await lstat(source);if(!st.isFile()||st.isSymbolicLink())throw Error("unexpected source "+path);await mkdir(dirname(target),{recursive:true});await copyFile(source,target)}
for(const f of ["index.html","alumno.html","simulador.html","assets/student-client.mjs","assets/private-gate.mjs","assets/vision-engine.mjs","assets/pantalla_de_lanzamiento_acsa_en_azul_y_oro.png","assets/lanzamiento_de_acsa_app_en_android.png"]){await lstat(resolve(dest,f))}
for(const f of ["mobile-status.html","mobile-bridge.mjs"])await copyFile(resolve(here,"web",f),resolve(dest,f));
for(const f of ["index.html","simulador.html"]){const p=resolve(dest,f),s=await readFile(p,"utf8");if(!s.includes("</body>"))throw Error("HTML changed "+f);await writeFile(p,s.replace("</body>",'<aside style="position:fixed;right:12px;bottom:12px;z-index:60"><a href="./mobile-status.html" style="display:inline-block;background:#102e4b;color:#fff;border:1px solid #d8b873;border-radius:8px;padding:8px 12px;font:13px system-ui;text-decoration:none">ACSA Android · diagnóstico</a></aside></body>'))}
const cfg=process.env.ACSA_GOOGLE_SERVICES_JSON;let fcmConfigured=false;if(cfg){const json=JSON.parse(cfg);fcmConfigured=json.client?.some(c=>c.client_info?.android_client_info?.package_name==="ar.com.acsaedu.app")===true;if(!fcmConfigured)throw Error("Firebase config is not for ACSA Android");}const sha=execFileSync("git",["rev-parse","HEAD"],{cwd:repo,encoding:"utf8"}).trim();await writeFile(resolve(dest,"mobile-build.json"),JSON.stringify({version:JSON.parse(await readFile(resolve(here,"package.json"),"utf8")).version,commit:sha,files:selected.length,fcmConfigured},null,2));
console.log("ACSA frontend staged:",selected.length,"tracked files; source",sha);

