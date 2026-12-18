import {synthesize,wav} from "./kokoro-core.mjs?v=3";
// Only version-pinned, public static dependencies and model weights are fetched.
// Student text is processed inside this worker; never used in a URL or request body.
const ORT="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/";
const SPELL="https://cdn.jsdelivr.net/npm/@spelling-creator/spellophone@0.2.1/";
const MODEL="https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/";
const ASSET_CACHE="acsa-kokoro-assets-v1";let initPromise;
async function asset(path){
 const url=MODEL+path;let cache;
 try{cache=await caches.open(ASSET_CACHE);const hit=await cache.match(url);if(hit)return hit}catch{}
 const response=await fetch(url,{credentials:"omit"});if(!response.ok)throw Error("model_download");
 if(cache)try{await cache.put(url,response.clone())}catch{}
 return response;
}
async function prepare(){
 if(!initPromise)initPromise=(async()=>{
  const [ort,spell]=await Promise.all([import(ORT+"ort.min.mjs"),import(SPELL+"dist/browser.js")]);
  // Single-thread WASM works without cross-origin isolation, including Android WebView.
  ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=ORT;
  const [model,tokenizer,espeak]=await Promise.all([asset("onnx/model_quantized.onnx").then(r=>r.arrayBuffer()),asset("tokenizer.json").then(r=>r.json()),spell.createEspeak({languages:["es"],dataUrl:SPELL+"espeak-ng-data/"})]);
  espeak.setVoice("es-419");
  const session=await ort.InferenceSession.create(model,{executionProviders:["wasm"]});
  const styles=new Map();
  return {ort,session,espeak,vocab:tokenizer.model.vocab,loadVoice:async key=>{
   if(!styles.has(key))styles.set(key,asset("voices/"+key+".bin").then(r=>r.arrayBuffer()).then(b=>new Float32Array(b)));
   return styles.get(key)
  }};
 })().catch(e=>{initPromise=null;throw e});
 return initPromise;
}
let serial=Promise.resolve();
self.onmessage=({data})=>{const {id,who,text,selected}=data||{};serial=serial.catch(()=>{}).then(async()=>{
 try{self.postMessage({id,phase:"preparing"});const ctx=await prepare();
 if(data.preload){await Promise.all(["em_alex","ef_dora","bm_george","em_santa"].map(ctx.loadVoice));self.postMessage({id,phase:"done"});return}
 self.postMessage({id,phase:"generating"});const audio=wav(await synthesize(ctx,text,who,selected));self.postMessage({id,phase:"done",audio},[audio])}
 catch{self.postMessage({id,phase:"error",error:"Kokoro no está disponible. Revisá la conexión y la memoria del dispositivo."})}
})}
