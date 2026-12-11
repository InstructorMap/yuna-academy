// Explicit animation contract; never play arbitrary clips as clinical actions.
export function characterCapabilities(root,clips=[]){
 let skinned=0,bones=0;const morphs=new Set();root.traverse(n=>{if(n.isSkinnedMesh)skinned++;if(n.isBone)bones++;for(const k of Object.keys(n.morphTargetDictionary||{}))morphs.add(k)});
 const names=clips.filter(c=>Number.isFinite(c.duration)&&c.duration>0).map(c=>c.name);
 return {skinned,bones,morphs:[...morphs],clips:names,articulated:skinned>0&&bones>0,breathing:names.includes("ACSA_Breath"),response:names.includes("ACSA_Response")};
}
export function createPatientAnimation(THREE,root,clips=[]){
 const caps=characterCapabilities(root,clips);if(!caps.articulated)return null;
 const breathClip=clips.find(c=>c.name==="ACSA_Breath"&&c.duration>0),responseClip=clips.find(c=>c.name==="ACSA_Response"&&c.duration>0);
 // Use authored clip tracks only. Filter root motion out during asset production.
 const mixer=new THREE.AnimationMixer(root);
 const breath=breathClip?mixer.clipAction(breathClip):null;
 const response=responseClip?mixer.clipAction(responseClip):null;
 if(breath){breath.setLoop(THREE.LoopRepeat,Infinity);breath.play();breath.paused=true;}
 if(response){response.setLoop(THREE.LoopOnce,1);response.clampWhenFinished=true;}
 let previousCue=0,responding=false;
 function reset(){previousCue=0;responding=false;if(response)response.stop();if(breath){breath.reset().play();breath.paused=true;breath.time=0}mixer.update(0)}
 return {caps,reset,update({dt=0,phase=0,cue=0,running=false,reduced=false,stress=0}){
  if(reduced){reset();return}
  if(breath){breath.time=((phase/(Math.PI*2))%1+1)%1*breathClip.duration;breath.setEffectiveWeight(1-Math.max(0,Math.min(1,stress))*.42)}
  if(response&&cue>previousCue+.15&&running){response.reset().setEffectiveWeight(1).play();responding=true}
  if(response){response.paused=!running;if(responding&&response.time>=responseClip.duration-.01){response.stop();responding=false}}
  previousCue=cue;mixer.update(running?Math.min(.2,Math.max(0,dt)):0)
 },dispose(){mixer.stopAllAction();mixer.uncacheRoot(root)}};
}
