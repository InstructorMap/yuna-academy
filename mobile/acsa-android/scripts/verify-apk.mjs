import {execFileSync} from "node:child_process";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {checkManifest} from "./release-manifest.mjs";
const apk=resolve(process.argv[2]||""),root=resolve(process.argv[3]||"www");
const expected=await readFile(resolve(root,"mobile-build.json"));
const read=path=>execFileSync("unzip",["-p",apk,"assets/public/"+path],{maxBuffer:128*1024*1024});
const actual=read("mobile-build.json");
if(!expected.equals(actual))throw Error("APK build metadata does not match staged commit");
const data=JSON.parse(actual);checkManifest(data.criticalAssets,read);
const names=execFileSync("unzip",["-Z1",apk],{encoding:"utf8",maxBuffer:16*1024*1024}).split("\n").filter(n=>n.startsWith("assets/public/"));
if(names.some(n=>/(?:^|\/)\.env(?:\.[^/]*)?$/i.test(n)||/\/(?:\.env(?:\.|$)|private[-_](?:data|materials)|secrets?|credentials?|tests?|database)\/|\.(?:sql|p12|keystore|jks)$/i.test(n)))throw Error("Unexpected private or build-only file in APK");
for(const name of ["assets/public/assets/case-voice/helloPatient.wav","assets/public/assets/case-voice/helloApollo.wav","assets/public/assets/case-voice/helloSophia.wav"]){if(!names.includes(name))throw Error("Missing bundled institutional voice clip "+name)}
const {LINES}=await import("../www/assets/case-lines.mjs");
for(const key of Object.keys(LINES)){
 const file="assets/case-voice/"+key+".wav",bytes=read(file);
 if(bytes.length<12000||bytes.toString("ascii",0,4)!=="RIFF"||!bytes.equals(await readFile(resolve(root,file))))throw Error("Invalid bundled voice "+key);
}
console.log("Verified voice clips",Object.keys(LINES).length);
console.log("Verified APK commit",data.commit,"version",data.version,"critical assets",data.criticalAssets.length);
