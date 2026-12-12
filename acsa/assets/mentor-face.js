(()=>{"use strict";
// 2.5D facial articulation on the original speaking portraits. Not an audio-derived phoneme aligner.
const profiles={apollo:{mouth:[205/384,130/256],width:53/384,height:32/256},sophia:{mouth:[157/315,139/309],width:50/315,height:34/309}};
const motion=matchMedia("(prefers-reduced-motion: reduce)");
function estimateViseme(text,index){const t=String(text||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");const c=t[Math.max(0,Math.min(t.length-1,index))]||" ";if(/[bmp\s.,;:!?]/.test(c))return .27;if(/[a]/.test(c))return 1.16;if(/[ou]/.test(c))return .87;if(/[ei]/.test(c))return .68;return .48}
const assets={},layers=new Map();let active=null,raf=0,epoch=0;
function load(id){if(assets[id])return assets[id];const img=new Image();img.src="./assets/"+id+"-estado-hablando.png";assets[id]=img;return img}
function rootFor(id){return document.querySelector('[data-mentor="'+id+'"],[data-sim-mentor="'+id+'"]')}
function createLayer(id){const root=rootFor(id),img=root?.querySelector("img");if(!img)return null;const canvas=document.createElement("canvas");canvas.className="mentor-face-canvas";canvas.setAttribute("aria-hidden","true");canvas.hidden=true;img.after(canvas);const layer={root,img,canvas,ctx:canvas.getContext("2d")};layers.set(id,layer);return layer}
function enabled(){return !motion.matches&&!document.hidden&&(document.querySelector("#motion-enabled")?.checked??true)}
function stop(){epoch++;cancelAnimationFrame(raf);raf=0;active=null;for(const l of layers.values()){l.canvas.hidden=true;l.root.classList.remove("has-face-animation")}}
function paint(t){if(!active||!enabled()){stop();return}const a=active,l=a.layer,img=a.image;if(!l.ctx||(img.complete&&!img.naturalWidth)){stop();return}if(!img.complete){raf=requestAnimationFrame(paint);return}const w=img.naturalWidth,h=img.naturalHeight;if(l.canvas.width!==w||l.canvas.height!==h){l.canvas.width=w;l.canvas.height=h}const x=l.ctx,p=profiles[a.id],elapsed=Math.max(0,t-a.anchorTime);const idx=Math.min(a.text.length-1,a.anchorIndex+Math.floor(elapsed/Math.max(45,a.charMs)));const target=estimateViseme(a.text,idx);a.open+=(target-a.open)*.23;
 x.clearRect(0,0,w,h);x.drawImage(img,0,0);const cx=p.mouth[0]*w,cy=p.mouth[1]*h,rw=p.width*w,rh=p.height*h,left=Math.round(cx-rw/2),top=Math.round(cy-rh/2);
 // Warp the lips/chin region from the original artwork, tapering displacement to zero at the borders.
 const scratch=a.scratch;if(scratch.width!==Math.ceil(rw)||scratch.height!==Math.ceil(rh)){scratch.width=Math.ceil(rw);scratch.height=Math.ceil(rh)}const sc=scratch.getContext("2d"),sw=scratch.width,sh=scratch.height;sc.clearRect(0,0,sw,sh);
 for(let y=0;y<sh;y++){const v=(y+.5)/sh,center=v-.5,weight=Math.sin(Math.PI*v)**2,sy=Math.max(0,Math.min(sh-1,(v-center*(a.open-1)*.53*weight)*sh));sc.drawImage(img,left,top+sy,sw,1,0,y,sw,1)}
 sc.globalCompositeOperation="destination-in";const mask=sc.createRadialGradient(sw/2,sh/2,0,sw/2,sh/2,Math.min(sw,sh)*.52);mask.addColorStop(0,"rgba(0,0,0,1)");mask.addColorStop(.65,"rgba(0,0,0,1)");mask.addColorStop(1,"rgba(0,0,0,0)");sc.fillStyle=mask;sc.fillRect(0,0,sw,sh);sc.globalCompositeOperation="source-over";x.drawImage(scratch,left,top);
 l.canvas.hidden=false;l.root.classList.add("has-face-animation");raf=requestAnimationFrame(paint)
}
function start(d){stop();if(!profiles[d.who]||!enabled())return;const l=layers.get(d.who)||createLayer(d.who);if(!l?.ctx)return;const image=load(d.who),text=String(d.text||"");if(!text)return;const now=performance.now();active={id:d.who,layer:l,image,text,anchorIndex:0,anchorTime:now,charMs:78/(Number(d.rate)||1),open:.6,scratch:document.createElement("canvas")};raf=requestAnimationFrame(paint)}
window.addEventListener("acsa:mentor-voice",e=>{const d=e.detail||{};if(d.phase==="start")start(d);else if(d.phase==="end"&&active?.id===d.who)stop();else if(d.phase==="boundary"&&active?.id===d.who){const now=performance.now(),idx=Number(d.charIndex);if(Number.isFinite(idx)&&idx>=active.anchorIndex){const diff=idx-active.anchorIndex;if(diff>0)active.charMs=Math.max(45,Math.min(160,(now-active.anchorTime)/diff));active.anchorIndex=idx;active.anchorTime=now}}});
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});window.addEventListener("pagehide",stop);motion.addEventListener?.("change",()=>{if(motion.matches)stop()});document.addEventListener("change",e=>{if(e.target?.id==="motion-enabled"&&!e.target.checked)stop()});
window.ACSAMentorFace=Object.freeze({estimateViseme});
})();