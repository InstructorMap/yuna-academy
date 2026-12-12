// Browser API mocks: verify provider lifecycle without a network or microphone.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const code=readFileSync(new URL("../assets/voice.js",import.meta.url),"utf8");
const events=[],calls=[];let utterance,fetchCount=0,mode="failure",playing;
const make=()=>({checked:false,append(...children){this.children=children},setAttribute(){},textContent:""});
const section=make(),root={querySelector:()=>section};
const document={querySelector:()=>root,createElement:make,createTextNode:x=>x};
const synth={getVoices:()=>[{name:"Natural",voiceURI:"es",lang:"es-AR",localService:true}],cancel(){},speak(u){utterance=u;calls.push(u);u.onstart()}};
const window={speechSynthesis:synth,dispatchEvent:e=>events.push(e.detail)};
class U{constructor(text){this.text=text}}
window.SpeechSynthesisUtterance=U;
class CE{constructor(type,opts){this.detail=opts.detail}}
class A{constructor(){this.duration=5;this.currentTime=0;playing=this}play(){this.onplaying?.();return Promise.resolve()}pause(){}removeAttribute(){}load(){}}
const fakeFetch=async()=>{fetchCount++;return mode==="failure"?{ok:false,json:async()=>({state:"credential_missing"})}:{ok:true,headers:{get:()=>"audio/wav"},blob:async()=>({size:100})}};
const mockURL={createObjectURL:()=>"blob:mock",revokeObjectURL(){}};
const run=new Function("window","document","SpeechSynthesisUtterance","CustomEvent","Audio","fetch","URL",code);
run(window,document,U,CE,A,fakeFetch,mockURL);
const api=window.ACSAVoice,db={auth:{getSession:async()=>({data:{session:{access_token:"mock"}}})}};
api.configureCloud(db,"paramedico");const box=section.children[0].children[0];assert.equal(box.checked,false);
let p=api.speakMentor("Hola","apollo");assert.equal(events.at(-1).phase,"start");utterance.onend();assert.equal(await p,"spoken");assert.equal(fetchCount,0);
p=api.speakMentor("Hola","sophia");api.cancelSpeech();assert.equal(await p,"cancelled");assert.equal(events.at(-1).result,"cancelled");
box.checked=true;box.onchange();p=api.speakMentor("Una pregunta","apollo");await new Promise(r=>setImmediate(r));assert.equal(fetchCount,1);assert.equal(events.at(-1).provider,"local");utterance.onend();assert.equal(await p,"spoken");
p=api.speakMentor("Otra pregunta","sophia");assert.equal(fetchCount,1);utterance.onend();assert.equal(await p,"spoken");
assert.equal(events.filter(e=>e.phase==="start").length,4);
// A new session has no cooldown; verify provider progress and actual end.
mode="success";run(window,document,U,CE,A,fakeFetch,mockURL);const api2=window.ACSAVoice;api2.configureCloud(db,"paramedico");const box2=section.children[0].children[0];box2.checked=true;box2.onchange();p=api2.speakMentor("Hola Daniel","patient");await new Promise(r=>setImmediate(r));assert.equal(events.at(-1).provider,"gemini");assert.equal(events.at(-1).duration,5);playing.currentTime=2;playing.ontimeupdate();assert.equal(events.at(-1).phase,"progress");assert.equal(events.at(-1).position,2);playing.onended();assert.equal(await p,"spoken");
console.log("Voice regression: local, cancel, cloud fallback, cooldown, playback progress passed");
