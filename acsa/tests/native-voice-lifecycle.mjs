import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const code=readFileSync(new URL("../assets/voice.js",import.meta.url),"utf8");
const listeners=new Map(),signals=[],received=[];let pendingRecognition,pendingSpeech;
const controls=Object.fromEntries(["consent","status","spoken","listen","stop","auto","local","typed","submit"].map(k=>[k,{checked:false,textContent:"",value:"",addEventListener(){}}]));
const root={dataset:{},querySelector(s){return controls[s.match(/"([^"]+)"/)?.[1]]}};
const document={querySelector:()=>root,addEventListener(){},hidden:false};
const native={
 async addListener(type,fn){listeners.set(type,fn);return {async remove(){if(listeners.get(type)===fn)listeners.delete(type)}}},
 listen(args){return new Promise(resolve=>pendingRecognition={args,resolve})},
 async cancelListening(args){if(pendingRecognition?.args.requestId===args.requestId)pendingRecognition.resolve({error:"aborted"})},
 async stopListening(){},
 speak(args){return new Promise(resolve=>pendingSpeech={args,resolve})},
 async cancelSpeech(args){if(pendingSpeech?.args.requestId===args.requestId)pendingSpeech.resolve({result:"cancelled"})}
};
class CE{constructor(type,opts){this.type=type;this.detail=opts.detail}}
const callbacks=new Map();
const window={Capacitor:{isNativePlatform:()=>true,getPlatform:()=>"android",registerPlugin:()=>native},SpeechRecognition:class{constructor(){throw Error("Web recognition must not be used")}},dispatchEvent(e){signals.push(e);callbacks.get(e.type)?.(e)},addEventListener(type,fn){callbacks.set(type,fn)}};
new Function("window","document","CustomEvent",code)(window,document,CE);
const api=window.ACSAVoice;
const turn=()=>new Promise(r=>setImmediate(r));
const v=api.create({mode:"sim",dispatch:async()=>{},dictate:async()=>{},converse:async text=>{received.push(text)},onStatus:()=>{}});
controls.consent.checked=true;controls.consent.onchange();
controls.listen.onclick();await turn();
assert(v.state.active);assert.equal(v.state.ready,false);assert.equal(v.state.phase,"connecting");
listeners.get("recognition")({id:pendingRecognition.args.requestId,phase:"ready"});
assert(v.state.ready);assert.equal(v.state.phase,"listening");
pendingRecognition.resolve({error:"not-allowed"});await turn();
assert.equal(v.state.active,false);assert.equal(v.state.ready,false);assert.equal(v.state.phase,"idle");
controls.listen.onclick();await turn();listeners.get("recognition")({id:pendingRecognition.args.requestId,phase:"ready"});
pendingRecognition.resolve({text:"¿Qué te duele?"});await turn();assert.equal(received[0],"¿Qué te duele?");
let p=api.speakMentor("Hola Daniel","patient");await turn();
assert.equal(signals.at(-1).detail.phase,"prepare");
listeners.get("speech")({id:pendingSpeech.args.requestId,phase:"start"});assert.equal(signals.at(-1).detail.provider,"android");
pendingSpeech.resolve({result:"spoken"});assert.equal(await p,"spoken");
p=api.speakMentor("Hola","sophia");await turn();api.cancelSpeech();assert.equal(await p,"cancelled");
v.stop();
console.log("Native voice bridge: ready only after signal, denied permission, transcript, real playback callback, cancellation passed");
