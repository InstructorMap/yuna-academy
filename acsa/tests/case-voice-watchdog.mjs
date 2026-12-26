import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const code=readFileSync(new URL("../assets/voice.js",import.meta.url),"utf8");
const listeners={},calls=[],jobs=new Map();
let seq=0,aborted=0;
const later=(fn,ms)=>{jobs.set(++seq,{fn,ms});return seq};
const trigger=async ms=>{
 const job=[...jobs].find(([,j])=>j.ms===ms);
 assert(job,"missing timer "+ms);jobs.delete(job[0]);job[1].fn();
 await new Promise(r=>setImmediate(r))
};
const controls=Object.fromEntries(["consent","status","spoken","listen","stop","auto","local","typed","submit"].map(key=>[key,{checked:false,textContent:"",value:"",addEventListener(){}}]));
const document={getElementById:()=>null,querySelector:()=>({dataset:{},querySelector:s=>controls[s.match(/"([^"]+)"/)[1]]}),addEventListener(){},hidden:false};
let rec,local;
class MockRecognition{start(){rec=this;this.onstart()}abort(){}stop(){this.onend()}}
const window={SpeechRecognition:MockRecognition,SpeechSynthesisUtterance:class{},speechSynthesis:{cancel(){},getVoices:()=>[{voiceURI:"es",lang:"es-AR",name:"local",localService:true}],speak(u){local=u;u.onstart()}},ACSAKokoroClient:{play:(t,w,o)=>new Promise(()=>o.signal.addEventListener("abort",()=>aborted++))},addEventListener(n,f){listeners[n]=f},dispatchEvent(e){listeners[e.type]?.(e)}};
new Function("window","document","SpeechSynthesisUtterance","setTimeout","clearTimeout",code)(window,document,window.SpeechSynthesisUtterance,later,x=>jobs.delete(x));
const api=window.ACSAVoice;
assert.equal(api.parseVoice("Apolo y Sofía qué opinan","sim").target,"both");
assert.equal(api.parseVoice("Sofía y Apollo, ¿me escuchan?","sim").target,"both");
assert.equal(api.parseVoice("Apolo dónde empiezo","sim").target,"apollo");
assert.equal(api.parseVoice("Hablar con Sofía","sim").id,"sophia_dialogue");
assert.equal(api.parseVoice("Daniel","sim").target,"patient");
const voice=api.create({mode:"sim",dispatch:async()=>{},converse:async (text,who)=>{calls.push(who);await api.speakMentor(text,who)}});
controls.consent.checked=true;voice.prepareImmersive();
for(const [name,id] of [["Daniel","patient"],["Apolo","apollo"],["Sofía","sophia"]]){
 for(let i=0;i<10;i++){
  assert(voice.state.ready);
  rec.onresult({resultIndex:0,results:[Object.assign([{transcript:name+" me escuchás"}],{isFinal:true})]});
  voice.finishTurn();await new Promise(r=>setImmediate(r));assert(voice.state.busy);assert.equal(calls.at(-1),id);
  await trigger(4500);assert.equal(voice.state.provider,"local");local.onend();await new Promise(r=>setImmediate(r));
  await trigger(350);assert(voice.state.ready);
 }
}
assert.equal(aborted,30);
// An alert must not cut off the learner or speak over a mentor response.
voice.announce("Aviso de deterioro","sophia",()=>true);
assert(voice.state.active);assert.equal(aborted,30);
rec.onresult({resultIndex:0,results:[Object.assign([{transcript:"Daniel me escuchás"}],{isFinal:true})]});
voice.finishTurn();await new Promise(r=>setImmediate(r));assert(voice.state.busy);
await trigger(4500);local.onend();await new Promise(r=>setImmediate(r));
assert(!voice.state.active);await trigger(4500);local.onend();await new Promise(r=>setImmediate(r));
await trigger(350);assert(voice.state.active);assert.equal(aborted,32);
voice.announce("Aviso obsoleto","sophia",()=>false);
voice.stop();assert(!voice.state.active);assert.equal(aborted,32);
console.log("30 simulated stalled Kokoro turns recovered with local playback, voice recognition rearmed each time");

const {phrase}=await import("../assets/case-lines.mjs");
const spoken=[];
window.ACSAKokoroClient.play=async(text,who,o)=>{spoken.push([who,text]);o.onStart(1)};
const next={message:phrase("declineA"),who:"apollo"};
const flush=()=>new Promise(r=>setImmediate(r));
voice.announce(phrase("declineS"),"sophia",()=>true,next);
await flush();
assert.deepEqual(spoken,[["sophia",phrase("declineS")],["apollo",phrase("declineA")]]);
let valid=true;
voice.announce(phrase("declineS"),"sophia",()=>valid,next);
valid=false;await flush();assert.equal(spoken.length,3);
voice.announce(phrase("declineS"),"sophia",()=>true,next);
voice.stop();await flush();assert.equal(spoken.length,3);
console.log("Sequential deterioration voices and stale/cancelled warning checks passed");
