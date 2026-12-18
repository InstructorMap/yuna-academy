import {installBranding} from "./branding.mjs";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {dirname,resolve} from "node:path";
import {access,readFile,writeFile,copyFile,mkdir} from "node:fs/promises";
const root=resolve(dirname(fileURLToPath(import.meta.url)),".."),android=resolve(root,"android"),pkg=resolve(android,"app/src/main/java/ar/com/acsaedu/app");
const cap=(...args)=>execFileSync("npx",["--no-install","cap",...args],{cwd:root,stdio:"inherit"});
try{await access(resolve(android,"gradlew"))}catch{cap("add","android")}
const vars=resolve(android,"variables.gradle");let levels=await readFile(vars,"utf8");if(!/minSdkVersion\s*=\s*\d+/.test(levels))throw Error("Unexpected Android SDK configuration");levels=levels.replace(/minSdkVersion\s*=\s*(\d+)/,(_,v)=>"minSdkVersion = "+Math.max(24,Number(v)));await writeFile(vars,levels);
await mkdir(pkg,{recursive:true});
for(const f of ["MainActivity.java","ClinicalSurface.java","AcsaNativeXR.java","NativeARActivity.java","AcsaNativeVoice.java"])await copyFile(resolve(root,"native",f),resolve(pkg,f));
const manifest=resolve(android,"app/src/main/AndroidManifest.xml");let xml=await readFile(manifest,"utf8");
for(const permission of ["android.permission.CAMERA","android.permission.RECORD_AUDIO","android.permission.POST_NOTIFICATIONS"]){if(!xml.includes('android:name="'+permission+'"'))xml=xml.replace("</manifest>",'    <uses-permission android:name="'+permission+'" />\n</manifest>')}
if(!xml.includes('android:name="android.hardware.camera"'))xml=xml.replace("</manifest>",'    <uses-feature android:name="android.hardware.camera" android:required="false" />\n</manifest>');
if(!xml.includes('android:name=".NativeARActivity"'))xml=xml.replace("</application>",'    <activity android:name=".NativeARActivity" android:exported="false" />\n        <meta-data android:name="com.google.ar.core" android:value="optional" />\n    </application>');
if(!xml.includes('android:name="android.hardware.camera.ar"'))xml=xml.replace("</manifest>",'    <uses-feature android:name="android.hardware.camera.ar" android:required="false" />\n</manifest>');
for(const action of ["android.speech.RecognitionService","android.intent.action.TTS_SERVICE"]){if(!xml.includes(action)){const query='<intent><action android:name="'+action+'" /></intent>';if(xml.includes("</queries>"))xml=xml.replace("</queries>",query+"</queries>");else xml=xml.replace("</manifest>","<queries>"+query+"</queries>\n</manifest>");}}
await writeFile(manifest,xml);
const fcm=process.env.ACSA_GOOGLE_SERVICES_JSON;if(fcm){const config=JSON.parse(fcm);if(!config.client?.some(x=>x.client_info?.android_client_info?.package_name==="ar.com.acsaedu.app"))throw Error("Invalid ACSA Firebase package");await writeFile(resolve(android,"app/google-services.json"),fcm,{mode:0o600})}
cap("sync","android");
await installBranding(android,root);
const gradle=resolve(android,"app/build.gradle");let grad=await readFile(gradle,"utf8");
if(!grad.includes("com.google.ar:core:1.48.0"))grad+='\ndependencies {\n    implementation "com.google.ar:core:1.48.0"\n    implementation "com.google.mediapipe:tasks-vision:0.10.21"\n}\n';
const version=JSON.parse(await readFile(resolve(root,"package.json"),"utf8")).version;
const code=40000+Number(process.env.GITHUB_RUN_NUMBER||1);
if(!Number.isSafeInteger(code)||code<1||code>2100000000)throw Error("Invalid version code");
grad=grad.replace(/\bversionCode\s+\d+/,"versionCode "+code).replace(/\bversionName\s+["'][^"']+["']/,'versionName "'+version+'"');
await writeFile(gradle,grad);
const assets=resolve(android,"app/src/main/assets");await mkdir(assets,{recursive:true});
const model=resolve(assets,"hand_landmarker.task");
try{await access(model)}catch{execFileSync("curl",["--fail","--location","--retry","3","--output",model,"https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"],{stdio:"inherit"})}
const bytes=await readFile(model);if(bytes.length<1000000||bytes.length>20000000)throw Error("Unexpected model size");
console.log("Android scaffold synchronized. ARCore and MediaPipe native diagnostic dependencies staged.");

