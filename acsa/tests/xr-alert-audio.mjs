import assert from "node:assert/strict";
import {createSimAudio} from "../assets/sim-audio.mjs";
const notes=[];
class AudioContext {
 currentTime=1;
 async resume(){this.state="running"}
 createGain(){return {connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}}}
 createOscillator(){return {frequency:{},connect(){},start(){notes.push(this.frequency.value)},stop(){}}}
}
const audio=createSimAudio({host:{AudioContext}});
audio.setLevel("ambient",0);
audio.setLevel("monitor",0);
audio.setLevel("effects",0);
const frame={running:true,alert:{kind:"deterioration"},alertChanged:true};
audio.update(frame);assert.equal(notes.length,0);
await audio.toggle();
audio.update(frame);assert.deepEqual(notes,[680,820]);
audio.update({...frame,alertChanged:false});assert.equal(notes.length,2);
audio.update({...frame,alarm:true,monitor:true,alarmLevel:"high"});
assert.equal(notes.length,2);
audio.tick();audio.tick();assert.equal(notes.length,7);
audio.setLevel("alarm",0);audio.update(frame);assert.equal(notes.length,7);
audio.stop();audio.tick();assert.equal(notes.length,7);
console.log("Guided deterioration cue, monitor priority and mute passed");
