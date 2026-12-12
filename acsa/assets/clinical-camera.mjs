// Stable educational camera poses in the original cabin coordinate system.
const P={
 interior:{position:[-.85,1.70,1.65],target:[.23,.91,-.18],fov:68,orbit:false},
 patient:{position:[-.83,1.68,-.12],target:[.26,.91,-.45],fov:56,orbit:false},
 leg:{position:[-.83,1.60,1.40],target:[.26,.91,.57],fov:56,orbit:false},
 monitor:{position:[.35,1.55,-.72],target:[-.55,1.22,-2.05],fov:52,orbit:false},
 cutaway:{position:[3.8,3,4.5],target:[-.10,.74,0],fov:49,orbit:true},
 exterior:{position:[6.4,3.7,6.2],target:[0,1.1,0],fov:46,orbit:true}
};
export function cameraPreset(mode){const name=Object.hasOwn(P,mode)?mode:"interior",p=P[name];return {name,...p,position:[...p.position],target:[...p.target]}}
export function cameraLimits(mode){const p=cameraPreset(mode);return {rotate:p.orbit,pan:false,zoom:p.orbit,minDistance:p.name==="exterior"?2:1.5,maxDistance:p.name==="exterior"?12:9,minPolarAngle:.28,maxPolarAngle:Math.PI/2.05}}
export function cameraFov(mode,aspect){const p=cameraPreset(mode);return p.orbit?p.fov:Math.min(85,p.fov+(aspect<.85?12:0))}
