import assert from "node:assert/strict";
import * as T from "../assets/vendor/three-r186/build/three.module.js";
import {fitMask,maskGeometry,fittedLead,hosePath} from "../assets/clinical-connections.mjs";
import {createSimAudio} from "../assets/sim-audio.mjs";
const {geo,rim}=maskGeometry(T);
assert.deepEqual(rim[0],rim.at(-1));
assert.ok(geo.attributes.position.array.every(Number.isFinite));
for(const flipped of [true,false]){
 const frame=fitMask(T,flipped,true);
 assert.ok(Math.abs(frame.position.z)>.65&&Math.abs(frame.position.z)<.71);
 assert.equal(frame.position.z>0,flipped);
 const start=frame.position.toArray(),end=[-.83,.82,1.6];
 const route=hosePath(start,end,flipped);
 assert.deepEqual(route.at(-1),end);assert.deepEqual(route[0],start);
 const lead=fittedLead([0,1,-.3],[.39,.87,-.57],1,()=>1.05);
 assert.ok(lead.slice(1,7).every(p=>p[1]>1.05));
}
let live=0;
const unit=()=>({connect(){},disconnect(){},start(){},stop(){}});
class AudioContext{
 state="running";sampleRate=8000;currentTime=0;
 resume(){}
 createGain(){return {...unit(),gain:{setValueAtTime(){},linearRampToValueAtTime(){}}}}
 createOscillator(){return {...unit(),frequency:{}}}
 createBuffer(){return {getChannelData:()=>new Float32Array(32)}}
 createBufferSource(){return {...unit(),start(){live++},stop(){live--}}}
 createBiquadFilter(){return {...unit(),frequency:{},Q:{}}}
}
const audio=createSimAudio({host:{AudioContext}});
await audio.toggle();
const on={running:true,oxygen:true};
audio.update(on);audio.update(on);assert.equal(live,1);
audio.setVoice(true);assert.equal(live,0);
audio.setVoice(false);assert.equal(live,1);
audio.update({...on,oxygen:false});assert.equal(live,0);
audio.update(on);audio.update({...on,running:false});assert.equal(live,0);
audio.update(on);audio.stop();assert.equal(live,0);
console.log("Mask fit, lead clearance, oxygen flow lifecycle passed");
