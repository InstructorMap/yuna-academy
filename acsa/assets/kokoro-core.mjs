// Kokoro 82M v1.0 multilingual frontend. Inference is local; no text requests.
export const VOICES=Object.freeze({
  em_alex:{name:"Alex",mix:{em_alex:1}},
  em_alex75_santa25:{name:"Alex 75 / Santa 25",mix:{em_alex:.75,em_santa:.25}},
  em_alex50_santa50:{name:"Alex 50 / Santa 50",mix:{em_alex:.5,em_santa:.5}},
  em_alex25_santa75:{name:"Alex 25 / Santa 75",mix:{em_alex:.25,em_santa:.75}},
  em_santa:{name:"Santa",mix:{em_santa:1}},
  bm_george:{name:"George · español latino",mix:{bm_george:1}},
  bm_george_ar:{name:"George · rioplatense",mix:{bm_george:1},accent:"ar"},
  bm_george85_santa15:{name:"George 85 / Santa 15 · rioplatense",mix:{bm_george:.85,em_santa:.15},accent:"ar"},
  bm_george70_santa30:{name:"George 70 / Santa 30 · rioplatense",mix:{bm_george:.70,em_santa:.30},accent:"ar"},
  ef_dora:{name:"Dora",mix:{ef_dora:1}}
});
export const PROFILES=Object.freeze({apollo:{voice:"em_alex",speed:1},sophia:{voice:"ef_dora",speed:1},patient:{voice:"bm_george70_santa30",speed:.96},daniel:{voice:"bm_george70_santa30",speed:.96},iris:{voice:"ef_dora",speed:1.04},system:{voice:"ef_dora",speed:1}});
export const optionsFor=who=>Object.entries(VOICES).filter(([id])=>["patient","daniel"].includes(who)?id==="bm_george70_santa30":who==="apollo"?id==="em_alex":id==="ef_dora").map(([voiceURI,v])=>({voiceURI,name:v.name,lang:"es-419",localService:true}));
export function profile(who,selected){const p=PROFILES[who]||PROFILES.system;return {...p,voice:optionsFor(who).some(v=>v.voiceURI===selected)?selected:p.voice}}
export function normalize(text){
 return String(text||"").replace(/\bACSA\b/g,"Acsa").replace(/\bRCP\b/g,"erre ce pe").replace(/\bABCDE\b/g,"a, be, ce, de, e").replace(/\bDEA\b/g,"de e a").replace(/\bSVB\b/g,"ese ve be").replace(/\bSVA\b/g,"ese ve a").replace(/\bECG\b/g,"e ce ge").replace(/\bSpO2\b/gi,"saturación de oxígeno").replace(/\bmmHg\b/g,"milímetros de mercurio").replace(/\bDNI\b/g,"de ene i").replace(/\bQR\b/g,"cu erre").replace(/\n+/g,". ").replace(/\s+/g," ").trim();
}
function split(text){
 const sentences=text.match(/[^.!?;]+[.!?;]*|[.!?;]+/g)||[];
 const out=[];for(const s of sentences){let part="";for(const word of s.trim().split(/\s+/)){if(part&&part.length+word.length>140){out.push(part);part=""}part+=(part?" ":"")+word}if(part)out.push(part)}
 return out;
}
// Argentine yeísmo rehilado: affect consonants only, not the vowel /i/ or glide /j/.
export function accentPhones(phones,accent){
 return accent==="ar"?phones.replace(/ɟʝ|ʝ|ʎ|jj/g,"ʃ"):phones;
}
function speechPhones(espeak,text){
 return text.split(/([,.;:!?¿¡—…]+)/).map((part,i)=>i%2?part:(part.trim()?espeak.phonemes(part.trim()).replace(/\s+/g," ").trim():"")).join(" ").replace(/\s+([,.;:!?])/g,"$1").replace(/\s+/g," ").trim();
}
function trim(audio){let a=0,b=audio.length-1;while(a<b&&Math.abs(audio[a])<.002)a++;while(b>a&&Math.abs(audio[b])<.002)b--;return audio.slice(Math.max(0,a-400),Math.min(audio.length,b+401))}
export async function synthesize({ort,session,espeak,vocab,loadVoice},message,who,selected){
 const p=profile(who,selected),text=normalize(message).slice(0,2400);
 if(!text)throw Error("empty_text");const mix=Object.entries(VOICES[p.voice].mix);
 const styles=await Promise.all(mix.map(async([key,weight])=>[await loadVoice(key),weight]));
 const outputs=[];
 for(const chunk of split(text)){
  const ids=Array.from(accentPhones(speechPhones(espeak,chunk),VOICES[p.voice].accent),p=>vocab[p]).filter(Number.isInteger);
  if(!ids.length)continue;
  if(ids.length>480)throw Error("phonemes_too_long");
  const row=Math.min(ids.length,510)-1,style=new Float32Array(256);
  for(const [data,weight] of styles){if(data.length!==510*256)throw Error("invalid_voice");for(let i=0;i<256;i++)style[i]+=weight*data[row*256+i]}
  const input=new ort.Tensor("int64",BigInt64Array.from([0,...ids,0],BigInt),[1,ids.length+2]);
  const result=await session.run({[session.inputNames.includes("input_ids")?"input_ids":"tokens"]:input,style:new ort.Tensor("float32",style,[1,256]),speed:new ort.Tensor("float32",Float32Array.of(p.speed),[1])});
  const audio=trim(result[session.outputNames[0]].data);if(audio.length>10)outputs.push(audio);
 }
 if(!outputs.length)throw Error("empty_audio");const gap=3600,n=outputs.reduce((sum,x)=>sum+x.length,0)+gap*(outputs.length-1),joined=new Float32Array(n);let offset=0;
 for(const x of outputs){joined.set(x,offset);offset+=x.length+gap}return joined;
}
export function wav(samples,sr=24000){
 const buffer=new ArrayBuffer(44+samples.length*2),d=new DataView(buffer),str=(off,s)=>{for(let i=0;i<s.length;i++)d.setUint8(off+i,s.charCodeAt(i))};
 str(0,"RIFF");d.setUint32(4,36+samples.length*2,true);str(8,"WAVE");str(12,"fmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,sr,true);d.setUint32(28,sr*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);str(36,"data");d.setUint32(40,samples.length*2,true);
 for(let i=0;i<samples.length;i++)d.setInt16(44+i*2,Math.max(-1,Math.min(1,samples[i]))*32767,true);return buffer;
}
