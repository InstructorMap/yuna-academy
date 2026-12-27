import assert from "node:assert/strict";
import {travelClock} from "../assets/transit.mjs";
import {acousticProfile,roomTone} from "../assets/room-tone.mjs";
const time=travelClock();
assert.equal(time(1000,true,false),0);
assert.equal(time(1050,true,false),.05);
assert.equal(time(1100,false,false),.05);
assert.equal(time(4100,true,false),.05);
assert.equal(time(4200,true,true),.05);
assert.equal(time(5400,true,false,true),0);
assert.equal(time(5500,true,false),.1);
assert.equal(time(8500,true,false),.2);
let live=0;
const unit=()=>({connect(){},disconnect(){},start(){live++},stop(){live--}});
const ctx={sampleRate:8000,currentTime:0,createGain:()=>({...unit(),gain:{}}),createOscillator:()=>({...unit(),frequency:{}}),createBuffer:()=>({getChannelData:()=>new Float32Array(80)}),createBufferSource:unit,createBiquadFilter:()=>({...unit(),frequency:{},Q:{}})};
for(const name of ["ambulance","helicopter","home","street","hospital"]){
 assert.equal(acousticProfile(name),name);
 const sound=roomTone(ctx,{},name,.08);assert.ok(live>=2);
 sound.priority(true);sound.stop();sound.stop();assert.equal(live,0);
}
console.log("Travel clock, motion reduction, audio profiles and teardown passed");
