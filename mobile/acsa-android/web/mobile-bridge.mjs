export async function nativeCapabilities(cap=globalThis.Capacitor){
 const fallback={schema:"acsa.native-capabilities.v1",platform:"web",nativeARCore:false,nativeMediaPipe:false,clinicalAR:false,worldInteraction:false};
 if(!cap?.isNativePlatform?.())return fallback;
 const plugin=cap.registerPlugin?.("AcsaNativeXR")||cap.Plugins?.AcsaNativeXR;
 if(!plugin?.getCapabilities)throw Error("Puente nativo no disponible");
 const r=await plugin.getCapabilities();if(r?.schema!==fallback.schema)throw Error("Contrato nativo desconocido");return r;
}
if(typeof document!=="undefined"&&document.getElementById("native-status")){
 const render=async()=>{const el=document.getElementById("native-status");try{const r=await nativeCapabilities();const yes=v=>v===true?"Sí":v===false?"No":"No disponible";el.replaceChildren();for(const [k,v] of [["Plataforma",r.platform],["Android API",r.sdk??"—"],["Cámara física",yes(r.cameraHardware)],["Permiso cámara",yes(r.cameraPermission)],["Permiso micrófono",yes(r.microphonePermission)],["ARCore nativo",yes(r.nativeARCore)],["Estado ARCore",r.arCoreAvailability??"—"],["MediaPipe nativo",yes(r.nativeMediaPipe)],["Compatibilidad con RA clínica",yes(r.clinicalAR)],["Sesión espacial en curso",yes(r.worldInteraction)],["Reconocimiento de voz",yes(r.recognizer)],["Reconocedor sin conexión en el equipo",yes(r.offlineRecognizer)]]){const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=k;dd.textContent=String(v);el.append(dt,dd)}}catch(e){el.textContent=e.message}};
 document.getElementById("refresh-native").onclick=render;render();
 const open=document.getElementById("open-native"),result=document.getElementById("native-observation");
 if(open)open.onclick=async()=>{open.disabled=true;try{const cap=globalThis.Capacitor;if(!cap?.isNativePlatform?.())throw Error("Disponible solo dentro de la APK");const plugin=cap.registerPlugin?.("AcsaNativeXR")||cap.Plugins?.AcsaNativeXR;const r=await plugin.openDiagnostic();const obs=r?.observation;result.textContent=obs?.schema==="acsa.hand-observation.v1"?obs.hands.length+" manos en la última observación nativa · sin profundidad métrica ni contacto clínico":"Prueba cerrada sin observación válida.";await render()}catch(e){result.textContent=e.message||"No se pudo iniciar RA nativa."}finally{open.disabled=false}};
 fetch("./mobile-build.json").then(r=>r.json()).then(d=>document.getElementById("build-status").textContent="Mobile "+d.version+" · "+d.commit.slice(0,8)).catch(()=>{});
}
