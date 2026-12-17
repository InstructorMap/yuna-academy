let current=null,token=null,handles=[],plugin=null;
const key=(uid)=>"acsa-push-optin:"+uid;
const local=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch{}return null};
export function isAndroidApp(){return globalThis.Capacitor?.isNativePlatform?.()===true&&globalThis.Capacitor?.getPlatform?.()==="android"}
async function buildConfigured(){try{const r=await fetch("./mobile-build.json",{cache:"no-store"});return r.ok&&(await r.json()).fcmConfigured===true}catch{return false}}
async function release(){for(const h of handles)try{await h.remove()}catch{}handles=[]}
export async function configurePush(db,user,report=()=>{},optIn=false){
 if(!isAndroidApp())return report("Disponible en la aplicación Android.");
 if(!await buildConfigured())return report("Esta versión aún no tiene Firebase conectado.");
 const uid=user.id;if(optIn)local(key(uid),"yes");if(local(key(uid))!=="yes")return report("Activá los avisos en este teléfono.");
 const config=await db.rpc("acsa_push_status");if(config.error||!config.data)return report("El envío de avisos aún no está habilitado.");
 plugin=globalThis.Capacitor.registerPlugin?.("PushNotifications")||globalThis.Capacitor.Plugins?.PushNotifications;
 if(!plugin)return report("El módulo nativo de avisos no está disponible.");
 if(current!==uid){await release();current=uid;token=null;handles.push(await plugin.addListener("registration",async({value})=>{if(current!==uid||!value)return;const previous=token;token=value;const r=await db.rpc("acsa_push_register",{p_token:value});if(previous&&previous!==value)await db.rpc("acsa_push_unregister",{p_token:previous});report(r.error?"Registro de avisos pendiente.":"Avisos activados en este teléfono.")}),await plugin.addListener("registrationError",()=>report("No se pudo registrar el dispositivo.")),await plugin.addListener("pushNotificationActionPerformed",()=>{location.href="./alumno.html?notice=1"}),await plugin.addListener("pushNotificationReceived",()=>{window.dispatchEvent(new Event("acsa-campus-notice"))}))}
 let p=await plugin.checkPermissions();if(["prompt","prompt-with-rationale"].includes(p.receive)&&optIn)p=await plugin.requestPermissions();if(p.receive!=="granted")return report("Permiso de notificaciones no concedido.");
 await plugin.register();
}
export async function disablePush(db,uid,forget=true){
 if(forget)local(key(uid),"no");if(token&&current===uid){const r=await db.rpc("acsa_push_unregister",{p_token:token});if(r.error)throw Error("No se pudo desvincular el dispositivo.");}
 if(plugin&&current===uid){try{await plugin.unregister()}catch{}await release();}current=null;token=null;
}
