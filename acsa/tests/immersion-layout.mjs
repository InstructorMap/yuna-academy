import assert from "node:assert/strict";import {cameraPreset,cameraLimits,cameraFov,cameraForZone} from "../assets/clinical-camera.mjs";import {panelState} from "../assets/experience.mjs";for(const id of ["interior","patient","leg","monitor"]){const p=cameraPreset(id);assert(p.orbit);assert(p.position[1]>=1.5);assert(Math.hypot(...p.position.map((v,i)=>v-p.target[i]))>.8);assert(cameraLimits(id).zoom);assert(cameraLimits(id).rotate);assert(cameraLimits(id).pan);assert(cameraFov(id,.5)>cameraFov(id,1.5))}assert(cameraLimits("exterior").rotate);assert(cameraLimits("cutaway").zoom);assert.equal(cameraPreset("invalid").name,"interior");const p=cameraPreset("patient");p.position[0]=999;assert.notEqual(cameraPreset("patient").position[0],999);assert(!panelState(false,"monitor").monitorVisible);assert(panelState(true,"monitor").monitorVisible);assert(!panelState(true,"talk").monitorVisible);
for(const mode of ["interior","patient","leg","monitor"]){const [x,y,z]=cameraPreset(mode).position;assert(x>-.70&&x<1.10,mode+" camera outside the upper cabinet and side walls");assert(y<1.95&&Math.abs(z)<2.10,mode+" camera inside clear cabin envelope");}assert.equal(cameraForZone("head"),"patient");assert.equal(cameraForZone("chest"),"patient");assert.equal(cameraForZone("leg"),"leg");assert.equal(cameraForZone("monitor"),"monitor");assert.equal(cameraForZone("bag"),"interior");assert.equal(cameraForZone("unknown"),null);
// Screen-based clinical views must not render overhead structures; immersive VR restores them.
import {readFileSync} from "node:fs";
const rendererSource=readFileSync(new URL("../assets/ambulance-xr.mjs",import.meta.url),"utf8");
const experienceSource=readFileSync(new URL("../assets/experience.mjs",import.meta.url),"utf8");
assert(rendererSource.includes("shell.visible=false;upperCabinets.visible=false;"));
assert(rendererSource.includes('shell.visible=upperCabinets.visible=mode==="immersive-vr"'));
assert(rendererSource.includes("box(upperCabinets,.39,.39,.74"));
assert(rendererSource.includes("XR 37 · "));
assert(experienceSource.includes('["cutaway","Vista libre"]'));

assert(!experienceSource.includes('details("Modelos corporales · laboratorio",models)'));
const privateGateSource=readFileSync(new URL("../assets/private-gate.mjs",import.meta.url),"utf8");assert(privateGateSource.includes('page==="avatar-3d.html"&&!a.admin&&!a.director'));

assert(rendererSource.includes("leftWall.visible=camera.position.x> -1.12"));
const layoutSource=readFileSync(new URL("../assets/experience.css",import.meta.url),"utf8");assert(layoutSource.includes(".ux-stage[data-panel-open=true] .ux-side{position:relative"));

assert(rendererSource.includes('optionalFeatures:["hit-test","dom-overlay","anchors","hand-tracking"]'));assert(rendererSource.includes('arRoot.scale.setScalar(1)'));assert(rendererSource.includes('frame.getPose(worldAnchor.anchorSpace,ref)'));

assert(rendererSource.includes('updateARHands(frame,ref,hands,t)'));assert(rendererSource.includes('if(arTouch){dropARAtRay(origin,direction);return}'));const arHtml=readFileSync(new URL("../simulador.html",import.meta.url),"utf8");for(const id of ["ar-take","ar-cancel-move","ar-reset-tools","ar-tool","ar-hands-state"])assert(arHtml.includes('id="'+id+'"'));

assert(rendererSource.includes('onXRAction("control",{tool:id,source:"ar-contact"})'));assert(rendererSource.includes('canConfirmContact(lastState,id,true,arCanMove())'));for(const id of ["ar-request-tool","ar-confirm-tool","ar-voice-request","ar-voice-yes"])assert(arHtml.includes('id="'+id+'"'));

import {HAND_JOINTS,HAND_CHAINS,readHandPose} from "../assets/tracked-gloves.mjs";
assert.equal(HAND_JOINTS.length,25);assert.equal(HAND_CHAINS.length,5);const hand=new Map(HAND_JOINTS.map(n=>[n,n])),src={hand},ref={};const frame={getJointPose:()=>({transform:{position:{x:1,y:2,z:3}},radius:.008})};assert.equal(readHandPose(frame,ref,src).size,25);assert.equal(readHandPose({getJointPose:()=>null},ref,src),null);assert.equal(readHandPose(frame,ref,{}),null);assert(rendererSource.includes("trackedGloves.update(frame,ref,hands,visible"));assert(rendererSource.includes("trackedGloves.hide()"));assert(rendererSource.includes("trackedGloves.dispose()"));assert(arHtml.includes('id="ar-glove-status"'));
