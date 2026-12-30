export function record(target,event){
 if(navigator.doNotTrack==='1'||navigator.globalPrivacyControl)return;
 fetch('/api/profile-event?'+new URLSearchParams({target,event}),{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true}).catch(()=>{});
}
const apply=document.getElementById('apply-profile');
if(apply){
 const target=new URL(apply.href).searchParams.get('perfil');
 record(target,'view');
 for(const [id,event] of [['apply-profile','apply'],['consult-profile','whatsapp'],['share-profile','share']])
 document.getElementById(id)?.addEventListener('click',()=>record(target,event));
}
