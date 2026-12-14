// ACSA XR: procedural clinical gloves driven exclusively by native WebXR joint poses.
// No camera analysis, synthetic hand motion, or clinical action dispatch.
export const HAND_CHAINS=[
 ["wrist","thumb-metacarpal","thumb-phalanx-proximal","thumb-phalanx-distal","thumb-tip"],
 ...["index","middle","ring","pinky"].map(f=>["wrist",f+"-finger-metacarpal",f+"-finger-phalanx-proximal",f+"-finger-phalanx-intermediate",f+"-finger-phalanx-distal",f+"-finger-tip"])
];
export const HAND_JOINTS=[...new Set(HAND_CHAINS.flat())];
export function readHandPose(frame,ref,source){
 if(!frame||!ref||!source?.hand)return null;
 const poses=new Map();
 for(const name of HAND_JOINTS){try{const joint=source.hand.get(name),p=joint&&frame.getJointPose?.(joint,ref),v=p?.transform?.position;if(!v||![v.x,v.y,v.z].every(Number.isFinite))return null;poses.set(name,{x:v.x,y:v.y,z:v.z,radius:Number.isFinite(p.radius)?Math.max(.004,Math.min(.018,p.radius)):.008})}catch{return null}}
 return poses;
}
export function createTrackedGloves(THREE,scene){
 const sphere=new THREE.SphereGeometry(1,12,8),tube=new THREE.CylinderGeometry(1,1,1,10,1),up=new THREE.Vector3(0,1,0);
 const slots=Array.from({length:2},()=>{
  const group=new THREE.Group();group.name="ACSA tracked clinical glove";group.visible=false;scene.add(group);
  const mat=new THREE.MeshStandardMaterial({color:0x42a9c4,roughness:.76,metalness:0,emissive:0x0c2936,emissiveIntensity:.28});
  const make=g=>{const m=new THREE.Mesh(g,mat);m.frustumCulled=false;group.add(m);return m};
  const joints=new Map(HAND_JOINTS.map(n=>[n,make(sphere)]));
  const links=HAND_CHAINS.flatMap((chain,idx)=>chain.slice(1).map((b,i)=>({a:chain[i],b,mesh:make(tube),base:i===0&&idx>0})));
  const palm=make(sphere);return {group,mat,joints,links,palm};
 });
 const v=p=>new THREE.Vector3(p.x,p.y,p.z);
 function hide(){for(const s of slots)s.group.visible=false}
 function update(frame,ref,sources,enabled=true,holding=()=>false){
  hide();if(!enabled)return 0;
  let count=0;
  const ordered=[...sources].sort((a,b)=>String(a.handedness).localeCompare(String(b.handedness)));
  for(const source of ordered.slice(0,2)){const poses=readHandPose(frame,ref,source);if(!poses)continue;
   const s=slots[count++];s.group.visible=true;s.mat.color.set(holding(source)?0x65dcb0:0x42a9c4);
   for(const [name,m] of s.joints){const p=poses.get(name);m.position.set(p.x,p.y,p.z);m.scale.setScalar(p.radius*1.12)}
   for(const l of s.links){const a=poses.get(l.a),b=poses.get(l.b),av=v(a),bv=v(b),d=bv.clone().sub(av),len=d.length(),radius=Math.min(a.radius,b.radius)*1.05;l.mesh.visible=!l.base&&len>.001;if(l.mesh.visible){l.mesh.position.copy(av).add(bv).multiplyScalar(.5);l.mesh.quaternion.setFromUnitVectors(up,d.normalize());l.mesh.scale.set(radius,len,radius)}}
   const wrist=v(poses.get("wrist")),mid=v(poses.get("middle-finger-phalanx-proximal")),index=v(poses.get("index-finger-phalanx-proximal")),pinky=v(poses.get("pinky-finger-phalanx-proximal"));
   const y=mid.clone().sub(wrist),x=index.clone().sub(pinky);const len=y.length(),width=x.length();
   s.palm.visible=len>.015&&width>.015;
   if(s.palm.visible){y.normalize();x.addScaledVector(y,-x.dot(y)).normalize();const z=x.clone().cross(y).normalize();if(z.lengthSq()<.5){s.palm.visible=false;continue}const basis=new THREE.Matrix4().makeBasis(x,y,z);s.palm.quaternion.setFromRotationMatrix(basis);s.palm.position.copy(wrist).lerp(mid,.53);s.palm.scale.set(width*.68,len*.56,.013)}
  }
  return count;
 }
 // Shared mesh resources are disposed once; remove from the scene before its generic cleanup.
 function dispose(){for(const s of slots){scene.remove(s.group);s.mat.dispose()}sphere.dispose();tube.dispose()}
 return {update,hide,dispose};
}
