export async function nativeCapabilities(cap=globalThis.Capacitor){
 const fallback={schema:"acsa.native-capabilities.v1",platform:"web",nativeARCore:false,nativeMediaPipe:false,worldInteraction:false};
 if(!cap?.isNativePlatform?.())return fallback;
 const plugin=cap.registerPlugin?.("AcsaNativeXR")||cap.Plugins?.AcsaNativeXR;
 if(!plugin?.getCapabilities)throw Error("Puente nativo no disponible");
 const r=await plugin.getCapabilities();if(r?.schema!==fallback.schema)throw Error("Contrato nativo desconocido");return r;
}
if(typeof document!=="undefined"&&document.getElementById("native-status")){
 const render=async()=>{const el=document.getElementById("native-status");try{const r=await nativeCapabilities();const yes=v=>v===true?"Sí":v===false?"No":"No disponible";el.replaceChildren();for(const [k,v] of [["Plataforma",r.platform],["Android API",r.sdk??"—"],["Cámara física",yes(r.cameraHardware)],["Permiso cámara",yes(r.cameraPermission)],["Permiso micrófono",yes(r.microphonePermission)],["ARCore nativo",yes(r.nativeARCore)],["MediaPipe nativo",yes(r.nativeMediaPipe)],["Interacción espacial nativa",yes(r.worldInteraction)]]){const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=k;dd.textContent=String(v);el.append(dt,dd)}}catch(e){el.textContent=e.message}};
 document.getElementById("refresh-native").onclick=render;render();
 fetch("./mobile-build.json").then(r=>r.json()).then(d=>document.getElementById("build-status").textContent="Mobile "+d.version+" · "+d.commit.slice(0,8)).catch(()=>{});
}
