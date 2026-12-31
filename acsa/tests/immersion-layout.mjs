import assert from "node:assert/strict";import {cameraPreset,cameraLimits,cameraFov,cameraForZone} from "../assets/clinical-camera.mjs";import {panelState} from "../assets/experience.mjs";for(const id of ["interior","patient","leg","monitor"]){const p=cameraPreset(id);assert(p.orbit);assert(p.position[1]>=1.5);assert(Math.hypot(...p.position.map((v,i)=>v-p.target[i]))>.8);assert(cameraLimits(id).zoom);assert(cameraLimits(id).rotate);assert(cameraLimits(id).pan);assert(cameraFov(id,.5)>cameraFov(id,1.5))}assert(cameraLimits("exterior").rotate);assert(cameraLimits("cutaway").zoom);assert.equal(cameraPreset("invalid").name,"interior");const p=cameraPreset("patient");p.position[0]=999;assert.notEqual(cameraPreset("patient").position[0],999);assert(!panelState(false,"monitor").monitorVisible);assert(panelState(true,"monitor").monitorVisible);assert(!panelState(true,"talk").monitorVisible);
for(const mode of ["interior","patient","leg","monitor"]){const [x,y,z]=cameraPreset(mode).position;assert(x>-.70&&x<1.10,mode+" camera outside the upper cabinet and side walls");assert(y<1.95&&Math.abs(z)<2.10,mode+" camera inside clear cabin envelope");}assert.equal(cameraForZone("head"),"patient");assert.equal(cameraForZone("chest"),"patient");assert.equal(cameraForZone("leg"),"leg");assert.equal(cameraForZone("monitor"),"monitor");assert.equal(cameraForZone("bag"),"interior");assert.equal(cameraForZone("unknown"),null);
// Clinical views have a closed cabin, with cutaway still available.
import {readFileSync} from "node:fs";
const rendererSource=readFileSync(new URL("../assets/ambulance-xr.mjs",import.meta.url),"utf8");
const experienceSource=readFileSync(new URL("../assets/experience.mjs",import.meta.url),"utf8");
assert(rendererSource.includes('shell.visible=upperCabinets.visible=activeEnvironment==="ambulance"&&!ext&&!cut'));
assert(rendererSource.includes('camera.position.copy(eye)'));
assert(rendererSource.includes('shell.visible=upperCabinets.visible=mode==="immersive-vr"'));
assert(rendererSource.includes("box(upperCabinets,.39,.39,.74"));
assert(rendererSource.includes("XR 39 · "));
assert(experienceSource.includes('["cutaway","Vista libre"]'));

assert(!experienceSource.includes('details("Modelos corporales · laboratorio",models)'));
const privateGateSource=readFileSync(new URL("../assets/private-gate.mjs",import.meta.url),"utf8");assert(privateGateSource.includes('page==="avatar-3d.html"&&!a.admin&&!a.director'));

assert(rendererSource.includes("leftWall.visible=activeEnvironment===\"ambulance\"&&camera.position.x> -1.12"));
const layoutSource=readFileSync(new URL("../assets/experience.css",import.meta.url),"utf8");assert(layoutSource.includes(".ux-stage"));
const hud=readFileSync(new URL("../assets/immersive-hud.css",import.meta.url),"utf8");
assert(hud.includes(".ux-stage .ux-side:not([hidden]){position:absolute"));

assert(rendererSource.includes('optionalFeatures:["hit-test","dom-overlay","anchors","hand-tracking",'));assert(rendererSource.includes('["camera-access","depth-sensing"]'));assert(rendererSource.includes('arRoot.scale.setScalar(1)'));assert(rendererSource.includes('frame.getPose(worldAnchor.anchorSpace,ref)'));

assert(rendererSource.includes('updateARHands(frame,ref,hands,t)'));assert(rendererSource.includes('if(arTouch){dropARAtRay(origin,direction);return}'));const arHtml=readFileSync(new URL("../simulador.html",import.meta.url),"utf8");for(const id of ["ar-take","ar-cancel-move","ar-reset-tools","ar-tool","ar-hands-state"])assert(arHtml.includes('id="'+id+'"'));

assert(rendererSource.includes('onXRAction(contactAction(id),{tool:id,source:"ar-contact"})'));assert(rendererSource.includes('canConfirmContact(lastState,id,true,arCanMove())'));for(const id of ["ar-request-tool","ar-confirm-tool","ar-voice-request","ar-voice-yes"])assert(arHtml.includes('id="'+id+'"'));

import {HAND_JOINTS,HAND_CHAINS,readHandPose} from "../assets/tracked-gloves.mjs";
assert.equal(HAND_JOINTS.length,25);assert.equal(HAND_CHAINS.length,5);const hand=new Map(HAND_JOINTS.map(n=>[n,n])),src={hand},ref={};const frame={getJointPose:()=>({transform:{position:{x:1,y:2,z:3}},radius:.008})};assert.equal(readHandPose(frame,ref,src).size,25);assert.equal(readHandPose({getJointPose:()=>null},ref,src),null);assert.equal(readHandPose(frame,ref,{}),null);assert(rendererSource.includes("trackedGloves.update(frame,ref,hands,visible"));assert(rendererSource.includes("trackedGloves.hide()"));assert(rendererSource.includes("trackedGloves.dispose()"));assert(arHtml.includes('id="ar-glove-status"'));

import {normalizeObservation,createVisionEngine} from "../assets/vision-engine.mjs";
const points=Array.from({length:21},(_,i)=>({x:.2+i*.01,y:.3+i*.01,z:0}));
const vObs=normalizeObservation({landmarks:[points],handedness:[[{categoryName:"Left"}]]},10,480,320);
assert.equal(vObs.hands.length,1);assert.equal(vObs.hands[0].landmarks.length,21);assert.equal(vObs.space,"image-normalized");assert.equal(vObs.metricDepth,false);assert.equal(normalizeObservation({landmarks:[[points[0]]]},10,480,320).hands.length,0);
const pinched=points.map(p=>({...p}));pinched[4]={...pinched[8]};assert(normalizeObservation({landmarks:[pinched]},10,480,320).hands[0].pinch);
let closed=0,inferred=0;const fakeTask={detectForVideo:()=>{inferred++;return {landmarks:[points]}},close:()=>closed++};const model=createVisionEngine({load:async()=>({FilesetResolver:{forVisionTasks:async()=>({})},HandLandmarker:{createFromOptions:async()=>fakeTask}})});assert(await model.start());assert.equal(model.infer({},1,480,320).hands.length,1);assert.equal(model.infer({},1,480,320),null);model.stop();assert.equal(model.infer({},2,480,320),null);assert.equal(closed,1);assert.equal(inferred,1);
assert(rendererSource.includes("arVision.frame(t,frame,ref,xrSession,count,visible)"));assert(rendererSource.includes("arVision.stop()"));for(const id of ["vision-open","vision-dialog","vision-preview","ar-vision-permission","ar-vision-toggle","ar-vision-preview"])assert(arHtml.includes('id="'+id+'"'));

import {calibrationResult,makeTrackingGuard,projectDepthPoint,depthHand} from "../assets/spatial-integration.mjs";
assert(calibrationResult({x:0,y:0,z:0},{x:1,y:0,z:0}).withinTolerance);assert(!calibrationResult({x:0,y:0,z:0},{x:.6,y:0,z:0}).withinTolerance);assert(!calibrationResult({x:0,y:0,z:0},{x:1,y:.2,z:0}).withinTolerance);
const g=makeTrackingGuard(),v={x:0,y:1,z:0},a0={x:0,y:0,z:1};assert.equal(g.step(0,v,a0),"recovering");assert.equal(g.step(300,v,a0),"tracked");assert.equal(g.step(316,v,{x:1,y:0,z:1}),"recheck");assert.equal(g.step(600,v,a0),"recheck");g.reset();assert.equal(g.step(700,v,a0),"recovering");assert.equal(g.step(1000,v,a0),"tracked");g.lost();assert.equal(g.step(1200,v,a0),"recovering");assert.equal(g.step(1500,v,a0),"tracked");
const projection=[2,0,0,0,0,2,0,0,0,0,-1,-1,0,0,-.1,0],transform=[1,0,0,0,0,1,0,0,0,0,1,0,3,2,1,1];assert.deepEqual(projectDepthPoint({x:.5,y:.5},1,projection,transform),{x:3,y:2,z:0});assert.equal(projectDepthPoint({x:.5,y:.5},NaN,projection,transform),null);assert.equal(depthHand({landmarks:points},null,projection,transform),null);assert(rendererSource.includes("spatialGuard.step"));assert(rendererSource.includes("depthGloves.expire"));assert(arHtml.includes('id="ar-cal-capture"'));
