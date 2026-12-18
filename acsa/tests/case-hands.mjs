import assert from "node:assert/strict";
import {pinchInput,boundedDrop,validMatrix} from "../assets/hand-input.mjs";
const events=[],pinch=pinchInput(()=>events.push("take"),()=>events.push("move"),()=>events.push("drop"),()=>events.push("cancel"));
let t=0;
function send(ratio,side="Left"){const points=Array(42).fill(.52);pinch.track([{points,ratio,side}],t+=90)}
for(let i=0;i<10;i++){
 const side=i%2?"Left":"Right";
 pinch.reset();send(.12,side);send(.19,side);send(.7,side);send(.22,side);send(.18,side);send(.35,side);send(.48,side);
 assert.deepEqual(events.slice(-3),["take","move","drop"]);
}
assert.equal(events.length,30);
send(.2);send(.2);pinch.track([],t+=90);
assert.equal(events.at(-1),"cancel");assert(!pinch.holding);
send(.1);send(.1);assert(!pinch.holding);
send(.9);send(.23);send(.13);t+=500;send(.15);assert(!pinch.holding);
assert(validMatrix(Array(16).fill(1)));assert(!validMatrix(Array(16).fill(0)));assert(!validMatrix([NaN]));
assert(!boundedDrop({x:5,y:1,z:1},true));assert(!boundedDrop({x:0,y:-1,z:0},false));
assert(boundedDrop({x:.25,y:.9,z:.3},false));
console.log("Hands: ten alternating grab/move/release cycles, jitter, missing and stale frames OK");
