import {manifest} from "./release-manifest.mjs";
import {isPublicAppFile} from "./stage-policy.mjs";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {dirname,resolve,relative} from "node:path";
import {mkdir,rm,copyFile,readFile,writeFile,lstat} from "node:fs/promises";
const here=resolve(dirname(fileURLToPath(import.meta.url)),".."),repo=resolve(here,"../.."),dest=resolve(here,"www");
const list=execFileSync("git",["ls-files","-z","acsa"],{cwd:repo,encoding:"utf8",maxBuffer:32*1024*1024}).split("\0").filter(Boolean);
const selected=list.filter(isPublicAppFile);
await rm(dest,{recursive:true,force:true});await mkdir(dest,{recursive:true});
for(const path of selected){const source=resolve(repo,path),target=resolve(dest,path.slice(5));if(!target.startsWith(dest+"/"))throw Error("unsafe path");const st=await lstat(source);if(!st.isFile()||st.isSymbolicLink())throw Error("unexpected source "+path);await mkdir(dirname(target),{recursive:true});await copyFile(source,target)}
for(const f of ["assets/sim-ui.mjs","assets/sim-engine.mjs","assets/xr-studio.mjs","assets/xr-scenario-editor.mjs","assets/xr-replies.mjs","assets/physiology.mjs","assets/clinical-dialogue.mjs","assets/private-gate.mjs","assets/voice.js","index.html","alumno.html","simulador.html","assets/student-client.mjs","assets/private-gate.mjs","assets/vision-engine.mjs","assets/pantalla_de_lanzamiento_acsa_en_azul_y_oro.png","assets/lanzamiento_de_acsa_app_en_android.png","assets/kokoro-core.mjs","assets/kokoro-client.mjs","assets/kokoro-worker.mjs","editorial/index.html","editorial/audio/capitulo-piloto-kokoro.mp3","editorial/materiales/ACSA_Manual_Capitulo_Piloto.pdf","editorial/materiales/ACSA_Pocket_10_fichas_piloto.pdf"]){await lstat(resolve(dest,f))}
for(const f of ["mobile-status.html","mobile-bridge.mjs"])await copyFile(resolve(here,"web",f),resolve(dest,f));
if(process.env.GITHUB_ACTIONS==="true"){
 execFileSync("python3",["scripts/case-voices.py"],{cwd:here,stdio:"inherit",timeout:540000,env:{PATH:process.env.PATH,HOME:process.env.HOME,LANG:"C.UTF-8",OMP_NUM_THREADS:"2",OPENBLAS_NUM_THREADS:"1"}});
}
const cfg=process.env.ACSA_GOOGLE_SERVICES_JSON;let fcmConfigured=false;if(cfg){const json=JSON.parse(cfg);fcmConfigured=json.client?.some(c=>c.client_info?.android_client_info?.package_name==="ar.com.acsaedu.app")===true;if(!fcmConfigured)throw Error("Firebase config is not for ACSA Android");}const sha=execFileSync("git",["rev-parse","HEAD"],{cwd:repo,encoding:"utf8"}).trim();await writeFile(resolve(dest,"mobile-build.json"),JSON.stringify({version:JSON.parse(await readFile(resolve(here,"package.json"),"utf8")).version,commit:sha,files:selected.length,fcmConfigured,criticalAssets:await manifest(dest)},null,2));
console.log("ACSA frontend staged:",selected.length,"tracked files; source",sha);

