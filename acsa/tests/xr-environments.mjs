import assert from "node:assert/strict";
import * as T from "../assets/vendor/three-r186/build/three.module.js";
import {ENVIRONMENTS,stationPose,buildEnvironment,environmentId} from "../assets/clinical-environments.mjs";
const mat=(color,roughness=.7,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const box=(g,w,h,d,x,y,z,m)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);g.add(o);return o};
const cyl=(g,r,h,x,y,z,m)=>{const o=new T.Mesh(new T.CylinderGeometry(r,r,h,12),m);o.position.set(x,y,z);g.add(o);return o};
assert.equal(Object.keys(ENVIRONMENTS).length,5);
assert.equal(environmentId("not-a-scene"),"ambulance");assert.equal(buildEnvironment(T,"bad",{box,mat,cyl}),null);
assert.equal(buildEnvironment(T,"ambulance",{box,mat,cyl}),null);
for(const [id,env] of Object.entries(ENVIRONMENTS)){
 assert.equal(env.stations.length,4);assert.equal(stationPose(id,-1).index,3);assert.equal(stationPose(id,4).index,0);
 for(let i=0;i<4;i++){const p=stationPose(id,i);assert.equal(p.position[1],1.67);assert(p.position.every(Number.isFinite));assert(p.pitch<0);assert(Math.abs(p.yaw)<=Math.PI);const view=new T.Vector3(0,0,-1).applyEuler(new T.Euler(p.pitch,p.yaw,0,"YXZ"));const target=new T.Vector3(.26,.96,.12).sub(new T.Vector3(...p.position)).normalize();assert(view.dot(target)>.999);}
 const copy=stationPose(id);copy.position[0]=999;assert.notEqual(stationPose(id).position[0],999);
 if(id==="ambulance")continue;
 const group=buildEnvironment(T,id,{box,mat,cyl});group.updateMatrixWorld(true);assert(group.children.length>=15);
 for(const object of group.children){assert(object.position.toArray().every(Number.isFinite));assert(object.isMesh);assert(object.geometry.attributes.position.count>0);}
 // The patient's immediate treatment volume must not be enclosed by any scenery.
 const patient=new T.Box3(new T.Vector3(-.08,.82,-.75),new T.Vector3(.60,1.30,.96));
 for(const mesh of group.children){const bounds=new T.Box3().setFromObject(mesh);assert(!bounds.intersectsBox(patient),id+" obstructs clinical space");}
}
console.log("XR environments: five layouts, 20 first-person stations, scene geometry and patient clearance OK");
