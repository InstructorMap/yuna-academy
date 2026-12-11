// ACSA XR 2.0: patient-centric AR layout in meters. No independent physiology.
export const PATIENT_FLOOR_OFFSET=.78;
export const AR_LAYOUT=Object.freeze({
 bag:[-.78,.17,-.45], radio:[-.78,.12,.25], oxygen:[.86,0,-.58],
 oxygenDetailed:[.86,0,-.58], defib:[-.84,0,-.95], mon:[.86,.25,-1.02],
 defibIndicator:[-.84,.29,-.82]
});
export const AR_HOTSPOTS=Object.freeze({
 head:[0,.28,-.73],chest:[0,.30,-.32],leg:[.12,.23,.51],monitor:[.86,.30,-.84],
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
