export const uuid = x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
export const courseId=x=>typeof x==="string"&&/^[a-z0-9-]{1,80}$/.test(x);
export const integer=x=>{const n=Number(x);return Number.isSafeInteger(n)&&n>=0?n:0};
export const formatAC=x=>new Intl.NumberFormat("es-AR",{maximumFractionDigits:2}).format(integer(x)/100);
export const formatARS=x=>new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:2}).format(integer(x)/100);
export const toCents=x=>{const n=Number(x);return Number.isFinite(n)&&n>=0&&Number.isSafeInteger(Math.round(n*100))?Math.round(n*100):0};
export const levels=Object.freeze([{key:"bronze",name:"Embajador",threshold:1},{key:"silver",name:"Silver",threshold:3},{key:"gold",name:"Gold",threshold:5},{key:"platinum",name:"Platinum",threshold:10}]);
export const levelFor=n=>[...levels].reverse().find(x=>integer(n)>=x.threshold)?.key||"member";
export const nextThreshold=n=>levels.find(x=>integer(n)<x.threshold)?.threshold??null;
export function creditAmount(gross,serverCap,input){return Math.min(integer(serverCap),Math.max(integer(gross)-1,0),toCents(input))}
export function safeCheckout(value){const u=new URL(value);if(u.protocol!=="https:"||u.username||u.password||!["www.mercadopago.com.ar","mercadopago.com.ar","www.mercadopago.com","mercadopago.com"].includes(u.hostname))throw Error("checkout_url");return u.href}
export function referralUrl(base,code,course="paramedico"){if(!uuid(code)||!courseId(course))throw Error("invalid_code");const u=new URL("./rewards.html",base);u.search="";u.hash="";u.searchParams.set("ref",code);u.searchParams.set("course",course);return u.href}
