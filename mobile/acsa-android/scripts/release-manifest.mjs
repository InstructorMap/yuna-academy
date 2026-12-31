import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
export const criticalAssets=Object.freeze([
 "simulador.html","alumno.html","xr-team.html","neural-training.html","neural-evolution.html","assets/private-gate.mjs","assets/private-navigation.mjs",
 "assets/immersive-hud.css","assets/immersive-hud.mjs","assets/crew-practice.mjs","assets/crew-turn.mjs","assets/scene-brief.mjs","assets/sim-ui.mjs","assets/sim-engine.mjs","assets/clinical-cases.mjs","assets/clinical-context.mjs","assets/clinical-coach.mjs","assets/clinical-dialogue.mjs","assets/clinical-environments.mjs","assets/clinical-pathway.mjs","assets/xr-team.mjs","assets/xr-team-observer.mjs","assets/xr-replies.mjs","assets/render-budget.mjs","assets/accessory-layout.mjs","assets/clinical-connections.mjs","assets/mentor-team.mjs","assets/mentor-mouth.mjs","assets/apollo-estado-neutral.png","assets/sophia-estado-neutral.png","assets/experience.mjs","assets/daniel-face.mjs","assets/clinical-camera.mjs","assets/patient-runtime-rig.mjs","assets/bedside.mjs","assets/transit.mjs","assets/room-tone.mjs","assets/cabin-finish.mjs","assets/ambulance-xr.mjs","assets/night-road.mjs","assets/rain-sound.mjs","assets/profile-physiology.mjs","assets/physiology.mjs","assets/vendor/three-r186/build/three.core.js","assets/field-room.mjs","assets/field-kit.mjs","assets/case-lines.mjs","assets/event-engine.mjs","assets/sim-audio.mjs","assets/voice.js","assets/kokoro-core.mjs","assets/kokoro-client.mjs","assets/kokoro-worker.mjs","assets/vendor/three-r186/build/three.module.js","assets/daniel-lying-flat-3d-person.glb","assets/ambulance-kenney.glb","mobile-status.html","mobile-bridge.mjs",
 "assets/pantalla_de_lanzamiento_acsa_en_azul_y_oro.png","assets/lanzamiento_de_acsa_app_en_android.png","editorial/index.html","editorial/audio/capitulo-piloto-kokoro.mp3","editorial/materiales/ACSA_Manual_Capitulo_Piloto.pdf","editorial/materiales/ACSA_Pocket_10_fichas_piloto.pdf"
]);
export const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
export async function manifest(root,files=criticalAssets){const entries=[];for(const path of files){const b=await readFile(resolve(root,path));if(!b.length)throw Error("Empty critical asset: "+path);entries.push({path,bytes:b.length,sha256:digest(b)})}return entries}
export function checkManifest(entries,read){
 if(!Array.isArray(entries)||entries.length!==criticalAssets.length||new Set(entries.map(x=>x.path)).size!==entries.length)throw Error("Invalid manifest listing");
 for(const path of criticalAssets){if(!entries.some(x=>x.path===path))throw Error("Missing critical listing: "+path)}
 for(const entry of entries){if(!criticalAssets.includes(entry.path))throw Error("Unexpected manifest path");const b=read(entry.path);if(b.length!==entry.bytes||digest(b)!==entry.sha256)throw Error("APK asset differs: "+entry.path)}
}

