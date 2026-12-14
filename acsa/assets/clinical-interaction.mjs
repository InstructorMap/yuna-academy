// Clinical Interaction v1 — synthetic props, not procedural training or device certification.
export const CLINICAL_TOOLS=Object.freeze({tourniquet:{name:"Torniquete",position:[-.62,.09,.58],action:"control"},gauze:{name:"Gasas",position:[-.62,.06,.82],action:"control"},bandage:{name:"Venda",position:[-.62,.08,1.04],action:"control"}});
export function toolRequest(raw){
 const q=String(raw||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 if(/[¿?]/.test(q))return null;
 const m=q.match(/^(?:por favor,?\s+)?(?:necesito|dame|traeme|alcanzame|quiero|solicito)\s+(?:(?:un|una|unas|las|el|la)\s+)?(torniquete|gasas?|venda)(?:\s+por favor)?[.!]?$/);
 return m?({torniquete:"tourniquet",gasa:"gauze",gasas:"gauze",venda:"bandage"}[m[1]]||null):null;
}
export function eligibleContact(tool,point,zone,radius=.22){
 if(!Object.hasOwn(CLINICAL_TOOLS,tool)||!point||!zone)return false;
 const values=[point.x,point.y,point.z,zone.x,zone.y,zone.z];return values.every(Number.isFinite)&&Math.hypot(point.x-zone.x,point.y-zone.y,point.z-zone.z)<=radius;
}
export function canConfirmContact(s,tool,contact,tracking){
 return !!(tracking&&contact&&Object.hasOwn(CLINICAL_TOOLS,tool)&&s?.phase==="running"&&s.bleeding===true);
}
