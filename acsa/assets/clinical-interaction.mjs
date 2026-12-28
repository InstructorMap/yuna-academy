// Clinical Interaction v1 — synthetic props, not procedural training or device certification.
export const CLINICAL_TOOLS=Object.freeze({tourniquet:{name:"Torniquete",position:[-.62,.09,.58],action:"control"},gauze:{name:"Gasas",position:[-.62,.06,.82],action:"control"},bandage:{name:"Venda",position:[-.62,.08,1.04],action:"control"}});
export const CONTACT_TOOLS=Object.freeze({
 ...Object.fromEntries(Object.keys(CLINICAL_TOOLS).map(id=>[id,{zone:"leg",action:"control"}])),
 pulse:{zone:"hand",action:"pulse_check"},cuff:{zone:"arm",action:"pressure_check"},screen:{zone:"chest",action:"monitor_on"},
 mask:{zone:"head",action:"oxygen_on"},splint:{zone:"leg",action:"splint_apply"},bvm:{zone:"head",action:"ventilate"}
});
export const contactZone=id=>CONTACT_TOOLS[id]?.zone||null;
export const contactAction=id=>CONTACT_TOOLS[id]?.action||null;
export function toolRequest(raw){
 const q=String(raw||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/-/g," ").trim();
 if(/[¿?]/.test(q))return null;
 const m=q.match(/^(?:por favor,?\s+)?(?:necesito|dame|traeme|alcanzame|quiero|solicito)\s+(?:(?:un|una|unas|las|el|la)\s+)?(torniquete|gasas?|venda|oximetro|tensiometro|mascara de oxigeno|ferula|bolsa mascara|ambu)(?:\s+por favor)?[.!]?$/);
 return m?({torniquete:"tourniquet",gasa:"gauze",gasas:"gauze",venda:"bandage",oximetro:"pulse",tensiometro:"cuff","mascara de oxigeno":"mask",ferula:"splint","bolsa mascara":"bvm",ambu:"bvm"}[m[1]]||null):null;
}
export function eligibleContact(tool,point,zone,radius=.22){
 if(!Object.hasOwn(CONTACT_TOOLS,tool)||!point||!zone)return false;
 const values=[point.x,point.y,point.z,zone.x,zone.y,zone.z];return values.every(Number.isFinite)&&Math.hypot(point.x-zone.x,point.y-zone.y,point.z-zone.z)<=radius;
}
export function canConfirmContact(s,tool,contact,tracking){
 if(!(tracking&&contact&&Object.hasOwn(CONTACT_TOOLS,tool)&&s?.phase==="running"))return false;
 const id=contactAction(tool);if(id==="control")return s.bleeding===true;
 if(s.scenario?.xr_model==="aed")return false;
 if(!s.clinical)return false;
 if(id==="oxygen_on")return !s.equipment?.oxygen;
 if(id==="monitor_on")return !s.equipment?.monitor;
 return !["ventilate","splint_apply"].includes(id)||!s.clinical.procedures?.[id]?.active;
}
