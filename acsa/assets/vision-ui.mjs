import {createVisionEngine,paintHands,createRawFrameReader} from "./vision-engine.mjs?v=1";
import {depthHand} from "./spatial-integration.mjs?v=1";
const description=o=>o.hands.length+" "+(o.hands.length===1?"mano detectada":"manos detectadas")+" · "+o.hands.filter(h=>h.pinch).length+" pinzas · visión 2D, sin contacto clínico";
function output(canvas,frame,obs){canvas.width=frame.width||frame.videoWidth;canvas.height=frame.height||frame.videoHeight;const ctx=canvas.getContext("2d");ctx.drawImage(frame,0,0,canvas.width,canvas.height);paintHands(ctx,obs)}
export function mountCameraDiagnostic(){
 const dlg=document.getElementById("vision-dialog"),button=document.getElementById("vision-open"),status=document.getElementById("vision-status"),canvas=document.getElementById("vision-preview"),start=document.getElementById("vision-start"),stopButton=document.getElementById("vision-stop");
 if(!dlg||!button||!status||!canvas||!start||!stopButton)return ()=>{};
 const vision=createVisionEngine(),video=document.createElement("video");video.muted=true;video.playsInline=true;const input=document.createElement("canvas");let stream=null,token=0,raf=0,last=0,previous=-1;
 function stop(){token++;cancelAnimationFrame(raf);vision.stop();stream?.getTracks().forEach(t=>t.stop());stream=null;video.pause();video.srcObject=null;input.width=input.height=1;canvas.width=canvas.height=1;start.disabled=false;stopButton.disabled=true}
 button.onclick=()=>{if(!dlg.open){dlg.showModal();status.textContent="Cámara apagada. Activala para probar el reconocimiento."}};
 dlg.addEventListener("close",stop);stopButton.onclick=()=>{stop();status.textContent="Cámara apagada."};document.getElementById("vision-close").onclick=()=>dlg.close();
 start.onclick=async()=>{stop();const gen=token;start.disabled=true;stopButton.disabled=false;status.textContent="Cargando MediaPipe y solicitando permiso…";
 try{if(!navigator.mediaDevices?.getUserMedia)throw Error("camera");const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:640},height:{ideal:480}}});if(gen!==token){s.getTracks().forEach(t=>t.stop());return}stream=s;video.srcObject=s;await video.play();if(gen!==token)return;if(!await vision.start()||gen!==token)return;last=0;previous=-1;
 const loop=t=>{if(gen!==token)return;try{if(t-last>=140&&video.readyState>=2&&video.currentTime!==previous){last=t;previous=video.currentTime;const scale=Math.min(1,480/Math.max(video.videoWidth,video.videoHeight));input.width=Math.max(1,Math.round(video.videoWidth*scale));input.height=Math.max(1,Math.round(video.videoHeight*scale));input.getContext("2d").drawImage(video,0,0,input.width,input.height);const obs=vision.infer(input,t,input.width,input.height);if(obs){output(canvas,input,obs);status.textContent=description(obs)}}raf=requestAnimationFrame(loop)}catch{stop();status.textContent="No se pudo procesar la cámara en este dispositivo."}};raf=requestAnimationFrame(loop);
 }catch{if(gen===token){stop();status.textContent="No se pudo iniciar. Revisá el permiso de cámara, la conexión y la compatibilidad del navegador."}}};
 const exit=()=>{stop();if(dlg.open)dlg.close()};const hidden=()=>{if(document.hidden)exit()};const xr=e=>{if(e.detail?.active)exit()};
 document.addEventListener("visibilitychange",hidden);window.addEventListener("pagehide",exit);window.addEventListener("acsa:xr-state",xr);
 return ()=>{exit();document.removeEventListener("visibilitychange",hidden);window.removeEventListener("pagehide",exit);window.removeEventListener("acsa:xr-state",xr)}
}
export function createARVision(renderer,depthGloves){
 const button=document.getElementById("ar-vision-toggle"),status=document.getElementById("ar-vision-status"),canvas=document.getElementById("ar-vision-preview");
 const vision=createVisionEngine();let enabled=false,gen=0,last=0,reader=null,binding=null,session=null,busy=false,timer=0,failures=0;
 function stop(){depthGloves?.hide();gen++;enabled=false;busy=false;clearTimeout(timer);vision.stop();reader?.dispose();reader=null;binding=null;session=null;failures=0;last=0;if(button)button.textContent="Activar visión por cámara";if(canvas){canvas.hidden=true;canvas.width=canvas.height=1}if(status)status.textContent="Visión por cámara apagada."}
 async function toggle(){if(enabled){stop();return}if(!document.getElementById("ar-vision-permission")?.checked){status.textContent="Salí de RA y habilitá el diagnóstico de cámara en Opciones antes de volver a entrar.";return}enabled=true;const ticket=++gen;button.textContent="Detener visión";status.textContent="Cargando reconocimiento local…";try{if(!await vision.start()||ticket!==gen)return;status.textContent="Comprobando acceso a fotogramas RA…"}catch{if(ticket===gen){stop();status.textContent="No se pudo cargar MediaPipe. Probá el diagnóstico fuera de RA."}}}
 button?.addEventListener("click",toggle);
 function frame(t,frame,ref,xrSession,nativeCount,tracked){
  if(!enabled||!vision.ready||busy||t-last<220)return;
  last=t;if(nativeCount){depthGloves?.hide();canvas.hidden=true;status.textContent="Manos nativas disponibles; se priorizan los guantes 3D.";return}
  if(!tracked){depthGloves?.hide();canvas.hidden=true;status.textContent="Esperando seguimiento espacial.";return}
  try{const view=frame.getViewerPose(ref)?.views.find(v=>v.camera);if(!view||typeof XRWebGLBinding==="undefined"){canvas.hidden=true;status.textContent="Este navegador no entrega fotogramas durante RA. Salí y probá Diagnóstico de manos.";return}
   if(session!==xrSession){binding=new XRWebGLBinding(xrSession,renderer.getContext());session=xrSession;reader??=createRawFrameReader(renderer.getContext())}
   const texture=binding.getCameraImage(view.camera),image=reader.read(texture,view.camera.width,view.camera.height);
   if(!image)throw Error("raw");
   // Synchronous, throttled inference keeps the landmarks and depth in the same XR frame.
   const obs=vision.infer(image,t,image.width,image.height);if(!obs)return;output(canvas,image,obs);canvas.hidden=false;failures=0;
   let depth=null;try{depth=frame.getDepthInformation?.(view)}catch{}
   const hands=depth?obs.hands.map(h=>depthHand(h,depth,view.projectionMatrix,view.transform.matrix)).filter(Boolean):[];
   if(hands.length){depthGloves?.update(hands,t);status.textContent=hands.length+" mano(s) 3D por profundidad · experimental, sin contacto clínico"}else{depthGloves?.hide();status.textContent=description(obs)+(depth?" · profundidad no coherente":" · sin profundidad disponible")}
  }catch{depthGloves?.hide();canvas.hidden=true;status.textContent="La cámara RA no permite lectura de fotogramas. Usá Diagnóstico de manos fuera de RA.";if(++failures>=3){stop();status.textContent="Lectura RA no disponible. Probá Diagnóstico de manos fuera de RA."}}
 }
 function dispose(){stop();button?.removeEventListener("click",toggle)}
 return {frame,stop,dispose};
}
