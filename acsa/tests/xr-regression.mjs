import assert from "node:assert/strict";
import {createEngine} from "../assets/sim-engine.mjs";
import {summarizeCase} from "../assets/debrief.mjs";
import {createXRClock} from "../assets/sim-clock.mjs";
import {actionAvailable,menuRow,dwellStep,pinchState,nearestPortable,floorRayPoint} from "../assets/xr-interaction.mjs";
import {estimateFloorPlacement,estimateVisiblePlacement,estimateStablePlacement,patientDistance,anchorPose,PATIENT_LENGTH_METRES} from "../assets/ar-clinical.mjs";
import {contextReply,actionProposal,proposalAllowed} from "../assets/context-dialogue.mjs";
import {patientReply,mentorReply} from "../assets/clinical-dialogue.mjs";
import {targets,monitorFrame} from "../assets/pme-bridge.mjs";
const e=createEngine();assert.equal(e.snapshot().phase,"ready");assert.equal(e.act("control").ok,false);e.start();e.step(60);assert.equal(e.act("monitor_on").ok,true);assert.equal(e.act("monitor_on").ok,false);let loss=e.snapshot().physiology.bloodLossIndex;assert(e.act("control","observación ficticia").ok);e.step(60);assert.equal(e.snapshot().physiology.bloodLossIndex,loss);assert.equal(e.act("control").ok,false);
assert(e.recordDialogue("patient","breathing","Respiración","Agitado"));assert.equal(contextReply("¿Y ahora?",e.snapshot(),e.vitals(),"patient",patientReply,mentorReply).topic,"breathing");assert.equal(actionProposal("Necesito que conectes el monitor"),"monitor_on");assert.equal(actionProposal("No conectes el monitor"),null);assert.equal(proposalAllowed("¿Pongo oxígeno?","oxygen_on"),false);
e.pause();const t=e.snapshot().t;e.step(60);assert.equal(e.snapshot().t,t);e.start();e.finish();assert.equal(summarizeCase(e.snapshot()).reasoned,1);assert.equal(e.snapshot().phase,"finished");assert.equal(targets(e.vitals()).tempCore,e.vitals().temp);assert.equal(monitorFrame(e.snapshot(),e.vitals(),4).phase,"finished");e.reset();assert.equal(e.snapshot().physiology.bloodLossIndex,0);
const c=createXRClock();assert.equal(c.tick(0,true),0);for(let i=1;i<4;i++)assert.equal(c.tick(i*250,true),0);assert.equal(c.tick(1000,true),1);assert.equal(c.tick(8000,true),0);assert.equal(c.tick(8250,false),0);assert.equal(c.tick(8500,true),0);assert.equal(c.tick(8750,true,4),1);
assert.equal(menuRow(1-125/512,6),0);assert.equal(menuRow(1-168/512,6),-1);let d=dwellStep({id:null,since:0,fired:false},"zone:head",0,1500);d=dwellStep(d,"zone:head",1500,1500);assert(d.activate);assert(!dwellStep(d,"zone:head",2000,1500).activate);assert(!actionAvailable({phase:"ready"},"monitor",{}));assert.equal(estimateFloorPlacement({x:0,y:0,z:0},{x:0,y:0,z:-1},-1.45).y,-1.45);
console.log("ACSA XR regression: all assertions passed");

for(const f of [{x:0,y:0,z:-1},{x:.4,y:-.6,z:-.7},{x:-1,y:0,z:0}]){const p={x:1,y:1.5,z:2},v=estimateVisiblePlacement(p,f),n=Math.hypot(f.x,f.y,f.z);assert(Math.abs(v.x-p.x-f.x/n*2.2)<1e-9);assert(Math.abs(v.y-p.y-f.y/n*2.2+.18)<1e-9);assert(Math.abs(v.z-p.z-f.z/n*2.2)<1e-9);assert(Number.isFinite(v.yaw))}

// World placement is metric and independent of subsequent viewer movements.
const initialViewer={x:1,y:1.5,z:2},forward={x:.3,y:-.5,z:-.8};const placed=estimateStablePlacement(initialViewer,forward,0);assert.equal(placed.y,0);assert(patientDistance(initialViewer,placed)>=1.8-1e-9);assert(patientDistance(initialViewer,placed)<=2.8+1e-9);const saved=JSON.stringify(placed);assert.notEqual(patientDistance({x:3,y:1.5,z:5},placed),patientDistance(initialViewer,placed));assert.equal(JSON.stringify(placed),saved);assert.equal(PATIENT_LENGTH_METRES,1.77);const ap=anchorPose(placed,placed.yaw);assert(Math.abs(Math.hypot(ap.orientation.y,ap.orientation.w)-1)<1e-9);assert.equal(ap.position.y,0);assert.equal(estimateStablePlacement(initialViewer,{x:0,y:-1,z:0},0).y,0);

// A pinch requires an open hand first in the renderer; the helper applies hysteresis.
const thumb={x:0,y:0,z:0};assert(pinchState(false,thumb,{x:.02,y:0,z:0}));assert(!pinchState(false,thumb,{x:.035,y:0,z:0}));assert(pinchState(true,thumb,{x:.035,y:0,z:0}));assert(!pinchState(true,thumb,{x:.05,y:0,z:0}));assert(!pinchState(true,null,thumb));assert.equal(nearestPortable(thumb,[["head",thumb],["radio",{x:.1,y:0,z:0}],["bag",{x:.2,y:0,z:0}]]),"radio");assert.equal(nearestPortable(thumb,[["bag",{x:.4,y:0,z:0}]]),null);assert.deepEqual(floorRayPoint({x:0,y:1,z:0},{x:0,y:-1,z:0},0),{x:0,y:0,z:0});assert.equal(floorRayPoint({x:0,y:1,z:0},{x:0,y:0,z:-1},0),null);assert.equal(floorRayPoint({x:0,y:5,z:0},{x:0,y:-1,z:0},0),null);
