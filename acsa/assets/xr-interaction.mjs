// Shared interaction rules. Moving equipment never invokes a clinical action.
export const GRABBABLE=Object.freeze(["bag","radio","defib"]);
export function actionAvailable(s,id,equipmentActions){
 if(id==="case_start")return ["ready","paused"].includes(s.phase);
 if(id==="case_pause")return s.phase==="running";if(id==="case_finish")return ["running","paused"].includes(s.phase);
 if(["case_exit","case_menu","case_assessment","case_primary2","case_secondary"].includes(id))return true;
 if(s.phase!=="running"||(id==="control"&&!s.bleeding))return false;
 if(id==="ventilate_off")return !!s.clinical?.procedures?.ventilate?.active;
 const target=equipmentActions[id];return !target||!!s.equipment?.[target[0]]!==target[1];
}
export function menuRow(uvY,count){
 if(!Number.isFinite(uvY)||count<1)return -1;
 const y=(1-uvY)*512;
 const i=Math.floor((y-112)/62);
 return y>=112&&i>=0&&i<count&&y<112+i*62+54?i:-1;
}
export function dwellStep(state,id,time,threshold){
 if(!id)return {id:null,since:time,fired:false,activate:false};
 if(id!==state.id)return {id,since:time,fired:false,activate:false};
 const activate=!state.fired&&time-state.since>=threshold;
 return {id,since:state.since,fired:state.fired||activate,activate};
}

// Native hand pinch with hysteresis, in metric XR coordinates. Missing joints
// release the hold, and reacquisition requires opening the pinch first.
export function pinchState(wasClosed,thumb,index){
 if(!thumb||!index)return false;
 const d=Math.hypot(thumb.x-index.x,thumb.y-index.y,thumb.z-index.z);
 return Number.isFinite(d)&&d<(wasClosed?.045:.025);
}
export function nearestPortable(point,candidates,max=.24){
 let best=null,dist=max;
 for(const [id,p] of candidates){if(!GRABBABLE.includes(id)||!p)continue;const d=Math.hypot(p.x-point.x,p.y-point.y,p.z-point.z);if(d<dist){dist=d;best=id}}
 return best;
}
export function floorRayPoint(origin,direction,y,max=4){
 if(!Number.isFinite(y)||direction.y>=-.06)return null;
 const t=(y-origin.y)/direction.y;if(!Number.isFinite(t)||t<.15||t>max)return null;
 return {x:origin.x+direction.x*t,y,z:origin.z+direction.z*t};
}
