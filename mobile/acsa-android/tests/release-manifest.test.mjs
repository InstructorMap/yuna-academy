import {test} from "node:test";
import assert from "node:assert/strict";
import {criticalAssets,digest,checkManifest} from "../scripts/release-manifest.mjs";
const read=p=>Buffer.from(p),entries=criticalAssets.map(path=>({path,bytes:read(path).length,sha256:digest(read(path))}));
test("critical simulator, voices, Neuralab and editorial assets match exact build",()=>{
 assert.ok(criticalAssets.includes("neural-training.html"));
 assert.ok(criticalAssets.includes("neural-evolution.html"));
 assert.ok(criticalAssets.includes("assets/kokoro-client.mjs"));
 assert.doesNotThrow(()=>checkManifest(entries,read));
 assert.throws(()=>checkManifest(entries,p=>p==="neural-training.html"?Buffer.from("corruption"):read(p)),/APK asset differs/);
 assert.throws(()=>checkManifest(entries.slice(1),read),/manifest listing/);
 assert.throws(()=>checkManifest([...entries.slice(1),entries[1]],read),/manifest listing/);
});
