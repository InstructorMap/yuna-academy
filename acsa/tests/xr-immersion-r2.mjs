import assert from "node:assert/strict";
import {patientPose} from "../assets/patient-runtime-rig.mjs";
import {cameraPreset} from "../assets/clinical-camera.mjs";
import {stationPose} from "../assets/clinical-environments.mjs";
const quiet=patientPose(1,.9,0),strained=patientPose(1,.9,1);
assert.ok(strained.turn<quiet.turn && strained.nod>quiet.nod);
assert.deepEqual(patientPose(1,.9,1,true),{lift:0,turn:0,nod:0});
assert.deepEqual(cameraPreset("monitor").target,[.65,1.30,-1.98]);
for(let i=0;i<4;i++){
 const {position:[x,y,z]}=stationPose("ambulance",i);
 assert(x>-.60&&x<1&&Math.abs(z)<2&&y<2);
 assert(Math.abs(x-.26)>.42||Math.abs(z-.12)>1.05);
}
console.log("XR R2: monitor focus, patient response and 360 station clearance passed");
