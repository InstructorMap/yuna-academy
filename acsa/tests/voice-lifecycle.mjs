import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const code=readFileSync(new URL("../assets/voice.js",import.meta.url),"utf8");
const events=[],statuses=[],calls=[];let current,utterance,fail=false,fetchCount=0;
const section={append(...items){statuses.push(...items)}},root={querySelector:()=>section};
const document={getElementById:()=>null,querySelector:()=>root,createElement:()=>({setAttribute(){},textContent:""})};
const synth={getVoices:()=>[{name:"Local",voiceURI:"es",lang:"es-AR",localService:true}],cancel(){},speak(u){utterance=u;u.onstart()}};
const window={speechSynthesis:synth,dispatchEvent:e=>events.push(e.detail),ACSAKokoroClient:{play:async(text,who,opts)=>{
 calls.push({text,who,opts});if(fail)throw Error("download");
 return new Promise((resolve,reject)=>{current={resolve,reject,opts};opts.onStart(5);opts.onTime(2,5);opts.signal.addEventListener("abort",()=>reject(Error("cancelled")),{once:true})})
}}};
class U{constructor(text){this.text=text}}
window.SpeechSynthesisUtterance=U;
class CE{constructor(type,options){this.detail=options.detail}}
new Function("window","document","SpeechSynthesisUtterance","CustomEvent","fetch",code)(window,document,U,CE,()=>{fetchCount++;throw Error("TTS API forbidden")});
const api=window.ACSAVoice,turn=()=>new Promise(r=>setImmediate(r));
api.configureCloud();assert.match(statuses.at(-1).textContent,/Kokoro/);
assert.equal(api.kokoroChoices("apollo").length,1);assert.equal(api.kokoroChoices("apollo")[0].voiceURI,"em_alex");assert.equal(api.kokoroChoices("patient").length,1);assert.equal(api.kokoroChoices("patient")[0].voiceURI,"bm_george70_santa30");assert.equal(api.kokoroChoices("sophia").length,1);
let p=api.speakMentor("Hola","apollo");await turn();assert.equal(calls.at(-1).who,"apollo");assert.equal(events.find(e=>e.phase==="start").provider,"kokoro");assert.equal(events.at(-1).phase,"progress");current.resolve("spoken");assert.equal(await p,"spoken");assert.equal(events.at(-1).result,"spoken");
p=api.speakMentor("Hola","sophia");await turn();api.cancelSpeech();assert.equal(await p,"cancelled");assert.equal(events.at(-1).result,"cancelled");
fail=true;p=api.speakMentor("Respaldo","patient");await turn();assert.equal(events.at(-1).provider,"local");utterance.onend();assert.equal(await p,"spoken");
assert.equal(fetchCount,0);console.log("Kokoro: perfiles, reproducción, progreso, cancelación, respaldo local sin API OK");

