import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {dirname,resolve} from "node:path";
import {access,readFile,writeFile,copyFile,mkdir} from "node:fs/promises";
const root=resolve(dirname(fileURLToPath(import.meta.url)),".."),android=resolve(root,"android"),pkg=resolve(android,"app/src/main/java/ar/com/acsaedu/app");
const cap=(...args)=>execFileSync("npx",["--no-install","cap",...args],{cwd:root,stdio:"inherit"});
try{await access(resolve(android,"gradlew"))}catch{cap("add","android")}
await mkdir(pkg,{recursive:true});
for(const f of ["MainActivity.java","AcsaNativeXR.java"])await copyFile(resolve(root,"native",f),resolve(pkg,f));
const manifest=resolve(android,"app/src/main/AndroidManifest.xml");let xml=await readFile(manifest,"utf8");
for(const permission of ["android.permission.CAMERA","android.permission.RECORD_AUDIO"]){if(!xml.includes('android:name="'+permission+'"'))xml=xml.replace("</manifest>",'    <uses-permission android:name="'+permission+'" />\n</manifest>')}
if(!xml.includes('android:name="android.hardware.camera"'))xml=xml.replace("</manifest>",'    <uses-feature android:name="android.hardware.camera" android:required="false" />\n</manifest>');
await writeFile(manifest,xml);
cap("sync","android");
console.log("Android scaffold synchronized. ARCore/MediaPipe native engines are not included yet.");
