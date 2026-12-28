// ACSA XR 2.0: patient-centric AR layout in meters. No independent physiology.
export const PATIENT_FLOOR_OFFSET=.78;
export const AR_LAYOUT=Object.freeze({
 bag:[-.78,.17,-.45], radio:[-.78,.12,.25], oxygen:[.86,0,-.58],
 oxygenDetailed:[.86,0,-.58], defib:[-.84,0,-.95], mon:[.86,.25,-1.02],
 defibIndicator:[-.84,.29,-.82]
});
export const AR_HOTSPOTS=Object.freeze({
 head:[0,.28,-.73],hand:[.21,.12,.10],arm:[-.23,.15,-.24],chest:[0,.30,-.32],leg:[.12,.23,.51],monitor:[.86,.30,-.84],
 bag:[-.78,.35,-.45],radio:[-.78,.25,.25],oxygen:[.86,.54,-.58],defib:[-.84,.16,-.80]
});
// Intersect the viewing direction with an estimated floor. It is not a measured surface.
export function estimateFloorPlacement(position,forward,floorY){
 const horizontal=Math.hypot(forward.x,forward.z);
 const fx=horizontal>.04?forward.x/horizontal:0,fz=horizontal>.04?forward.z/horizontal:-1;
 const rayDistance=forward.y<-.08?(floorY-position.y)/forward.y:NaN;
 const distance=Number.isFinite(rayDistance)&&rayDistance>0?Math.max(.95,Math.min(3.8,rayDistance*horizontal)):1.8;
 return {x:position.x+fx*distance,y:floorY,z:position.z+fz*distance,yaw:Math.atan2(-fx,-fz)};
}

// Manual recovery is a visual placement, not a measured floor. Keep the patient center
// on the current sightline at a useful distance, with no inherited height correction.
export function estimateVisiblePlacement(position,forward){
 const n=Math.hypot(forward.x,forward.y,forward.z)||1;
 const f={x:forward.x/n,y:forward.y/n,z:forward.z/n},d=2.2;
 const horizontal=Math.hypot(f.x,f.z);
 return {x:position.x+f.x*d,y:position.y+f.y*d-.18,z:position.z+f.z*d,
 yaw:horizontal>.04?Math.atan2(-f.x,-f.z)+Math.PI/2:0};
}

// Spatial Engine: metres in a world reference space. Manual placement is a
// floor estimate, not a measured hit. Never rescale or follow the viewer.
export const PATIENT_LENGTH_METRES=1.77;
export function estimateStablePlacement(position,forward,floorY){
 const h=Math.hypot(forward.x,forward.z),fx=h>.04?forward.x/h:0,fz=h>.04?forward.z/h:-1;
 const ray=forward.y<-.08?(floorY-position.y)/forward.y*h:NaN;
 const d=Number.isFinite(ray)&&ray>0?Math.max(1.8,Math.min(2.8,ray)):2.2;
 return {x:position.x+fx*d,y:floorY,z:position.z+fz*d,yaw:Math.atan2(-fx,-fz)+Math.PI/2};
}
export function patientDistance(viewer,patient){return Math.hypot(viewer.x-patient.x,viewer.z-patient.z)}
export function anchorPose(position,yaw){
 return {position:{x:position.x,y:position.y,z:position.z},orientation:{x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}};
}
