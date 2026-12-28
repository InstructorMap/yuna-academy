// Stable educational camera poses in the original cabin coordinate system.
// Keep camera origins in the aisle, clear of the upper cabinets (x -1.175 to -.72, y 1.615 to 2.005).
const P={
 interior:{position:[-.32,1.57,.86],target:[.23,1.01,-.23],fov:62,orbit:true},
 tutors:{position:[.78,1.405,.79],target:[-.86,1.16,.79],fov:35,orbit:true},
 connections:{position:[.134,1.91,.035],target:[.26,1.035,-.365],fov:54,orbit:true},
 face:{position:[.211,1.64,-.318],target:[.25,1.097,-.589],fov:34,orbit:true},
 patient:{position:[-.35,1.51,.17],target:[.26,.95,-.43],fov:55,orbit:true},
 bedside:{position:[-.045,1.32,.215],target:[.258,1.04,-.38],fov:45,orbit:true},
 leg:{position:[-.23,1.70,1.58],target:[.26,.91,.57],fov:56,orbit:true},
 monitor:{position:[.14,1.56,-.88],target:[.65,1.30,-1.98],fov:52,orbit:true},
 cutaway:{position:[3.8,3,4.5],target:[-.10,.74,0],fov:49,orbit:true},
 exterior:{position:[6.4,3.7,6.2],target:[0,1.1,0],fov:46,orbit:true}
};
export function cameraPreset(mode){const name=Object.hasOwn(P,mode)?mode:"interior",p=P[name];return {name,...p,position:[...p.position],target:[...p.target]}}
export function cameraLimits(mode){const p=cameraPreset(mode);return {rotate:true,pan:true,zoom:true,minDistance:p.name==="exterior"?2:.65,maxDistance:p.name==="exterior"?12:9,minPolarAngle:.28,maxPolarAngle:Math.PI/2.05}}
export function cameraFov(mode,aspect){const p=cameraPreset(mode);if(mode==="bedside")return aspect<.72?65:aspect<1.3?53:45;if(mode==="connections")return aspect>1.35?55:aspect<.7?78:60;if(mode==="tutors")return Math.min(85,Math.max(35,114.592*Math.atan(.413/aspect)));return ["cutaway","exterior"].includes(p.name)?p.fov:Math.min(85,p.fov+(aspect<.85?12:0))}

// Zone selections keep the existing case controls and focus the corresponding clinical area.
export function cameraForZone(zone){return ({head:'patient',chest:'patient',leg:'leg',monitor:'monitor',bag:'interior',oxygen:'interior',defib:'interior',radio:'interior'})[zone]||null}
