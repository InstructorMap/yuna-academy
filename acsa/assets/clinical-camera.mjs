// Stable educational camera poses in the original cabin coordinate system.
// Keep camera origins in the aisle, clear of the upper cabinets (x -1.175 to -.72, y 1.615 to 2.005).
const P={
 interior:{position:[-.40,1.68,1.85],target:[.26,.91,-.12],fov:68,orbit:false},
 patient:{position:[-.43,1.78,1.25],target:[.26,.92,-.34],fov:62,orbit:false},
 leg:{position:[-.43,1.62,1.48],target:[.26,.91,.57],fov:56,orbit:false},
 monitor:{position:[.35,1.55,-.72],target:[-.55,1.22,-2.05],fov:52,orbit:false},
 cutaway:{position:[3.8,3,4.5],target:[-.10,.74,0],fov:49,orbit:true},
 exterior:{position:[6.4,3.7,6.2],target:[0,1.1,0],fov:46,orbit:true}
};
export function cameraPreset(mode){const name=Object.hasOwn(P,mode)?mode:"interior",p=P[name];return {name,...p,position:[...p.position],target:[...p.target]}}
export function cameraLimits(mode){const p=cameraPreset(mode);return {rotate:p.orbit,pan:false,zoom:p.orbit,minDistance:p.name==="exterior"?2:1.5,maxDistance:p.name==="exterior"?12:9,minPolarAngle:.28,maxPolarAngle:Math.PI/2.05}}
export function cameraFov(mode,aspect){const p=cameraPreset(mode);return p.orbit?p.fov:Math.min(85,p.fov+(aspect<.85?12:0))}

// Zone selections keep the existing case controls and focus the corresponding clinical area.
export function cameraForZone(zone){return ({head:'patient',chest:'patient',leg:'leg',monitor:'monitor',bag:'interior',oxygen:'interior',defib:'interior',radio:'interior'})[zone]||null}
