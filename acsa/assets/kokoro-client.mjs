import {lineId} from "./case-lines.mjs?v=2";
import {optionsFor,profile} from "./kokoro-core.mjs?v=3";
export {optionsFor,profile};
let worker=null,seq=0,pending=new Map(),memory=new Map(),bytes=0;
const MAX_CACHE=12*1024*1024;
function getWorker(){
 if(!worker){worker=new Worker(new URL("./kokoro-worker.mjs?v=4",import.meta.url),{type:"module"});worker.onmessage=({data})=>{
  const job=pending.get(data.id);if(!job)return;
  if(data.phase==="done"||data.phase==="error"){pending.delete(data.id);clearTimeout(job.timer);if(data.phase==="done")job.resolve(data.audio);else job.reject(new Error(data.error))}else job.progress?.(data.phase);
 };worker.onerror=()=>{for(const job of pending.values()){clearTimeout(job.timer);job.reject(Error("Kokoro worker no disponible"))}pending.clear();worker?.terminate();worker=null;loading=null}}
 return worker;
}
let loading=null;
export function preload(){
 if(!loading)loading=new Promise((resolve,reject)=>{
  const id=++seq,w=getWorker(),timer=setTimeout(()=>{pending.delete(id);retire(w);reject(Error("Descarga incompleta"))},120000);
  pending.set(id,{resolve,reject,timer});
  w.postMessage({id,preload:true});
 }).catch(e=>{loading=null;throw e});
 return loading;
}
function retire(w){
 if(worker!==w||pending.size)return;
 w.terminate();worker=null;loading=null;
}
export async function generate(text,who,{selected,signal,progress}={}){
 const p=profile(who,selected),key=p.voice+"|"+p.speed+"|"+text;if(signal?.aborted)throw new DOMException("Cancelado","AbortError");
 if(memory.has(key))return memory.get(key);
 const buffer=await new Promise((resolve,reject)=>{
  const id=++seq;let w;
  try{w=getWorker()}catch(e){reject(e);return}
  const abort=()=>{const job=pending.get(id);if(job){clearTimeout(job.timer);pending.delete(id);retire(w);reject(new DOMException("Cancelado","AbortError"))}};
  const done=(fn,value)=>{signal?.removeEventListener("abort",abort);fn(value)};
  const timer=setTimeout(()=>{pending.delete(id);retire(w);done(reject,Error("Tiempo de espera de Kokoro agotado"))},12000);
  pending.set(id,{resolve:value=>done(resolve,value),reject:value=>done(reject,value),progress,timer});
  signal?.addEventListener("abort",abort,{once:true});
  w.postMessage({id,text:String(text).slice(0,2400),who,selected:p.voice});
 });
 if(buffer.byteLength<=MAX_CACHE){while(bytes+buffer.byteLength>MAX_CACHE&&memory.size){const k=memory.keys().next().value;bytes-=memory.get(k).byteLength;memory.delete(k)}memory.set(key,buffer);bytes+=buffer.byteLength}return buffer;
}
// Playback lifecycle shared by mentors, neural lab and Iris.
export async function play(text,who,{selected,signal,onProgress,onStart,onTime}={}){
 let data;
 const clip=lineId(who,text);
 if(clip&&globalThis.Capacitor?.isNativePlatform?.()){
  try{
   const response=await fetch(new URL("./case-voice/"+clip+".wav",import.meta.url),{signal,credentials:"omit"});
   if(response.ok){
    const bytes=await response.arrayBuffer();
    if(bytes.byteLength>44&&new DataView(bytes).getUint32(0)===0x52494646)data=bytes;
   }
  }catch(e){if(signal?.aborted)throw e}
 }
 if(!data)data=await generate(text,who,{selected,signal,progress:onProgress});
 if(signal?.aborted)throw new DOMException("Cancelado","AbortError");
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(new Blob([data],{type:"audio/wav"})),audio=new Audio(url);let done=false,started=false,timer;
  const finish=(err)=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener("abort",abort);audio.onplaying=audio.ontimeupdate=audio.onended=audio.onerror=null;audio.pause();audio.removeAttribute("src");audio.load();URL.revokeObjectURL(url);if(err)reject(err);else resolve("spoken")};
  const abort=()=>finish(new DOMException("Cancelado","AbortError"));
  audio.onplaying=()=>{if(!started){started=true;onStart?.(audio.duration||0)}};
  audio.ontimeupdate=()=>{if(started)onTime?.(audio.currentTime,audio.duration||0)};
  audio.onended=()=>finish();audio.onerror=()=>finish(Error("No se pudo reproducir Kokoro"));
  signal?.addEventListener("abort",abort,{once:true});
  timer=setTimeout(()=>finish(Error("Tiempo de reproducción agotado")),Math.max(20000,data.byteLength/48+15000));
  audio.play().catch(finish);
 });
}
