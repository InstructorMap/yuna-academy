// Educational scene coordinates in meters; approximate placement, not an electrode placement guide.
export const CONTACTS=Object.freeze([{x:-.082,z:-.445,y:1.04},{x:.079,z:-.434,y:1.04},{x:-.065,z:-.232,y:1.02}].map(Object.freeze));
export function orientedContact(p,flipped=false){return {x:flipped?-p.x:p.x,y:p.y,z:flipped?-p.z:p.z}}
export function contactHeight(hit,fallback){return Number.isFinite(hit)&&hit>=.79&&hit<=1.30?hit+.007:fallback}
export function leadRoute(start,join,side){const x=side*.39;return [start,[start[0]+side*.032,start[1]+.025,start[2]-.025],[x,Math.max(.94,start[1]-.015),start[2]-.075],[x,.84,start[2]-.17],[join[0],join[1],join[2]]]}
export function trunkRoute(start,end,side){const x=side*.43;return [start,[x,.80,start[2]-.09],[x,.75,(start[2]+end[2])/2],[end[0],Math.max(.45,end[1]-.11),end[2]+.13],end]}
export function oxygenRoute(start,end,side){const x=side*.45;return [start,[start[0]+side*.12,start[1]-.035,start[2]-.045],[x,.92,start[2]-.06],[x,.75,start[2]+.16],[x,.69,(start[2]+end[2])/2],[x,.63,end[2]-.10],[end[0],Math.max(.30,end[1]-.12),end[2]-.06],end]}
