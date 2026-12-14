// XR38: common observation contract for web and future native Android adapters.
// All coordinates are image-relative; never use these observations as world-space contact.
export const VISION_VERSION="0.10.21";
export const HAND_EDGES=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
export function normalizeObservation(result,time,width,height){
 const hands=(result?.landmarks||[]).slice(0,2).flatMap((points,i)=>{
  if(points?.length!==21||!points.every(p=>[p.x,p.y,p.z].every(Number.isFinite)))return [];
  const landmarks=points.map(({x,y,z})=>({x,y,z}));
  const d=(a,b)=>Math.hypot((landmarks[a].x-landmarks[b].x)*width,(landmarks[a].y-landmarks[b].y)*height);
  const palm=d(0,9),ratio=palm>4?d(4,8)/palm:null;
  return [{landmarks,handedness:result.handedness?.[i]?.[0]?.categoryName||"unknown",pinch:ratio!==null&&ratio<.28,pinchRatio:ratio}];
 });
 return {schema:"acsa.hand-observation.v1",source:"mediapipe-web",space:"image-normalized",metricDepth:false,time,width,height,hands};
}
export function paintHands(ctx,obs){
 const w=ctx.canvas.width,h=ctx.canvas.height;
 for(const hand of obs.hands){const p=hand.landmarks.map(q=>[q.x*w,q.y*h]),color=hand.pinch?"#57e6a4":"#4bd2ff";ctx.save();ctx.lineJoin="round";ctx.lineCap="round";ctx.fillStyle=color+"66";ctx.strokeStyle=color;ctx.lineWidth=Math.max(2,w/160);ctx.beginPath();[0,1,5,9,13,17].forEach((id,i)=>i?ctx.lineTo(...p[id]):ctx.moveTo(...p[id]));ctx.closePath();ctx.fill();
  for(const [a,b] of HAND_EDGES){ctx.beginPath();ctx.moveTo(...p[a]);ctx.lineTo(...p[b]);ctx.stroke()}
  for(const pt of p){ctx.beginPath();ctx.arc(...pt,Math.max(2,w/180),0,Math.PI*2);ctx.fillStyle="#e0faff";ctx.fill()}ctx.restore();
 }
}
export function createVisionEngine({load=()=>import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs")}={}){
 let task=null,generation=0,last=-Infinity,ready=false;
 async function start(){const gen=++generation;ready=false;task?.close();task=null;const {FilesetResolver,HandLandmarker}=await load();const files=await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@"+VISION_VERSION+"/wasm");
 const next=await HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:"https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",delegate:"CPU"},runningMode:"VIDEO",numHands:2,minHandDetectionConfidence:.55,minHandPresenceConfidence:.55,minTrackingConfidence:.55});
 if(gen!==generation){next.close();return false}task=next;last=-Infinity;ready=true;return true}
 function infer(image,time,width,height){if(!ready||!task||!Number.isFinite(time)||time<=last)return null;last=time;return normalizeObservation(task.detectForVideo(image,time),time,width,height)}
 function stop(){generation++;ready=false;task?.close();task=null;last=-Infinity}
 return {start,infer,stop,get ready(){return ready}};
}
// Read only during the XR frame. Restore the READ framebuffer and pack alignment.
// The browser owns the texture; do not delete or alter it.
export function createRawFrameReader(gl){
 let fbo=null,bytes=null,full=null,small=null;
 function read(texture,width,height){
  if(!texture||!gl.READ_FRAMEBUFFER||width<1||height<1||width*height>3000000)return null;
  fbo??=gl.createFramebuffer();if(!fbo)return null;
  const prior=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),pack=gl.getParameter(gl.PACK_ALIGNMENT),pbo=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
  try{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return null;gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.pixelStorei(gl.PACK_ALIGNMENT,1);
  if(!bytes||bytes.length!==width*height*4)bytes=new Uint8Array(width*height*4);
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  full??=document.createElement("canvas");small??=document.createElement("canvas");full.width=width;full.height=height;const ctx=full.getContext("2d"),data=ctx.createImageData(width,height),stride=width*4;for(let y=0;y<height;y++)data.data.set(bytes.subarray((height-1-y)*stride,(height-y)*stride),y*stride);ctx.putImageData(data,0,0);
  const scale=Math.min(1,480/Math.max(width,height));small.width=Math.max(1,Math.round(width*scale));small.height=Math.max(1,Math.round(height*scale));small.getContext("2d").drawImage(full,0,0,small.width,small.height);return small;
  }finally{gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,null,0);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prior);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo);gl.pixelStorei(gl.PACK_ALIGNMENT,pack)}
 }
 function dispose(){if(fbo)gl.deleteFramebuffer(fbo);fbo=null;bytes=full=small=null}
 return {read,dispose};
}
