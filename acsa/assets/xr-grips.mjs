// A grab owns only its own objects. Losing one input must not reset the other.
export function retain(items){
 return items.map(item=>({...item,before:item.o.position.clone()}))
}
export function rollback(items){
 for(const {o,before} of items||[])if(before)o.position.copy(before)
}
export function traySlot(i){
 return [-.84,.91+Math.floor(i/3)*.26,-.32+(i%3)*.51]
}
export function motionAllowed(delta,limit){
 return [delta.x,delta.y,delta.z].every(Number.isFinite)&&Math.hypot(delta.x,delta.y,delta.z)<=limit
}
