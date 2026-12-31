import {bindDanielFace,facialPose} from "./daniel-face.mjs?v=3";
// Limited visual skeleton for the ORIGINAL static Daniel mesh. Not a medical motion model.
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export function patientWeights(x,y,z){const head=1-smooth(z,-.62,-.49),chest=(1-head)*Math.exp(-Math.pow((z+.30)/.23,2)-Math.pow(x/.24,2))*smooth(y,.80,.99);return [Math.max(0,1-head-chest),chest,head,0]}
export function patientPose(phase,cue,stress,reduced=false){if(reduced)return {lift:0,turn:0,nod:0};const t=clamp(cue/1.8,0,1),response=Math.sin(Math.PI*t);return {lift:.019*(1-Math.cos(phase))*.5*(1-.42*clamp(stress,0,1)),turn:.11*response*(1-.48*clamp(stress,0,1)),nod:.036*response+.012*Math.sin(phase)*clamp(stress,0,1)}}
export function createRuntimePatientRig(THREE,pivot,bed,{limit=90000,daniel=false}={}){bed.updateWorldMatrix(true,true);pivot.updateWorldMatrix(true,true);const inv=bed.matrixWorld.clone().invert(),candidates=[];let total=0; pivot.traverse(m=>{if(!m.isMesh||m.isSkinnedMesh||m.children.length||!m.geometry?.attributes?.position)return;const pos=m.geometry.attributes.position;if(pos.count+total>limit)return;total+=pos.count;candidates.push(m)});if(!candidates.length)return null;
 const records=[],oldGeometry=new Set();try{for(const m of candidates){const parent=m.parent,mat=new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld),reverse=mat.clone().invert(),q=new THREE.Vector3(),pos=m.geometry.attributes.position,idx=new Uint16Array(pos.count*4),weights=new Float32Array(pos.count*4);for(let i=0;i<pos.count;i++){q.fromBufferAttribute(pos,i).applyMatrix4(mat);idx.set([0,1,2,3],i*4);
 const w=patientWeights(q.x,q.y,q.z);
 const belly=w[0]*.76*Math.exp(-((q.z+.055)**2/.026+q.x*q.x/.023))*smooth(q.y,.81,.97);
 w[0]-=belly;w[3]=belly;weights.set(w,i*4)}
 const geometry=m.geometry.clone();geometry.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(idx,4));geometry.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));const channels=daniel?bindDanielFace(THREE,geometry,m.material,mat):[];
 const skin=new THREE.SkinnedMesh(geometry,m.material);skin.name=m.name;skin.position.copy(m.position);skin.quaternion.copy(m.quaternion);skin.scale.copy(m.scale);skin.visible=m.visible;skin.castShadow=m.castShadow;skin.receiveShadow=m.receiveShadow;skin.layers.mask=m.layers.mask;skin.userData={...m.userData,acsaRuntimeRig:true};skin.frustumCulled=false;
 const root=new THREE.Bone(),chest=new THREE.Bone(),head=new THREE.Bone();root.name="ACSA_Base";chest.name="ACSA_Thorax";head.name="ACSA_Head";chest.position.set(0,.83,-.30).applyMatrix4(reverse);head.position.set(0,.92,-.55).applyMatrix4(reverse);const abdomen=new THREE.Bone();abdomen.name="ACSA_Abdomen";root.add(chest,head,abdomen);skin.add(root);parent.add(skin);skin.updateWorldMatrix(true,true);const skeleton=new THREE.Skeleton([root,chest,head,abdomen]);skin.bind(skeleton);const chestBase=chest.position.clone(),lift=new THREE.Vector3(0,1,0).applyMatrix4(reverse).sub(new THREE.Vector3(0,0,0).applyMatrix4(reverse)),axisY=new THREE.Vector3(0,1,0).transformDirection(reverse),axisX=new THREE.Vector3(1,0,0).transformDirection(reverse);const axisZ=new THREE.Vector3(0,0,1).transformDirection(reverse);
 records.push({abdomen,channels,axisZ,m,parent,skin,skeleton,chest,head,chestBase,lift,axisY,axisX});oldGeometry.add(m.geometry);parent.remove(m)}
 }catch(e){for(const x of records){x.parent.add(x.m);x.parent.remove(x.skin);x.skin.geometry.dispose();x.skeleton.dispose()}return null}
 // Only dispose geometry no longer referenced by the installed character.
 const kept=new Set();pivot.traverse(m=>{if(m.isMesh)kept.add(m.geometry)});for(const g of oldGeometry)if(!kept.has(g))g.dispose();
 const qx=new THREE.Quaternion(),qz=new THREE.Quaternion();
 function apply(p,pose){for(const x of records){
  for(let i=0;i<x.channels.length;i++)x.skin.morphTargetInfluences[i]=pose[x.channels[i]];
 x.abdomen.position.copy(x.lift).multiplyScalar(p.abdominalLift||0);x.chest.position.copy(x.chestBase).addScaledVector(x.lift,p.lift);x.head.quaternion.setFromAxisAngle(x.axisY,p.turn*.35).multiply(qx.setFromAxisAngle(x.axisX,p.nod)).multiply(qz.setFromAxisAngle(x.axisZ,p.turn*1.22))}}
 return {meshes:records.length,vertices:total,face:records.some(r=>r.channels.includes("lid")),reset(){apply(patientPose(0,0,0,true),facialPose())},update(state){
  const {phase=0,cue=0,stress=0,reduced=false,unresponsive=false}=state;
  const p=patientPose(phase,unresponsive?0:cue,stress,reduced);
  if(!reduced&&state.breathing!==false){
   const delay=.17*Math.sin(phase*.5)**2;
   p.abdominalLift=.010*(1-Math.cos(phase-delay))*.5*(1-.28*clamp(stress,0,1))
  }
  if(unresponsive||state.breathing===false)p.nod=0;
  if(state.breathing===false)p.lift=0;
  apply(p,facialPose(state))
 },dispose(){for(const x of records)x.skeleton.dispose()}}}
