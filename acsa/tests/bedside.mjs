import assert from "node:assert/strict";
import * as T from "../assets/vendor/three-r186/build/three.module.js";
import {createBedside,bedsideVisible} from "../assets/bedside.mjs";
import {cameraFov,cameraPreset} from "../assets/clinical-camera.mjs";
const state={view:"bedside",phase:"running"};
assert.ok(bedsideVisible(state));
for(const item of [{xr:true},{field:true},{turned:true},{flipped:true},{phase:"paused"},{view:"face"}])assert.ok(!bedsideVisible({...state,...item}));
const scene=new T.Scene(),rig=createBedside(T,scene),root=scene.children[0],p=cameraPreset("bedside");
for(const aspect of [.46,2.16]){
 const camera=new T.PerspectiveCamera(cameraFov("bedside",aspect),aspect,.03,50);
 camera.position.set(...p.position);camera.lookAt(...p.target);camera.updateMatrixWorld();
 const face=new T.Vector3(.25,1.105,-.615).project(camera);
 assert.ok(Math.abs(face.x)<.55&&Math.abs(face.y)<.65);
 rig.update(camera,true,.03,false);const wrist=root.children[0].position.clone();
 rig.select("head");rig.update(camera,true,.09,false);
 assert.ok(root.children[0].position.y>wrist.y);
 rig.update(camera,true,.03,true);assert.ok(wrist.equals(root.children[0].position));
 rig.update(camera,false,.1,true);assert.ok(!root.visible);
}
rig.dispose();assert.equal(scene.children.length,0);
console.log("Bedside framing, motion limits and XR exclusion passed");
