import {db,verifiedUser} from './student-client.mjs?v=1';
const status=document.querySelector('#status'),queue=document.querySelector('#queue');
function add(p,tag,text=''){const el=document.createElement(tag);el.textContent=text;p.append(el);return el}
function button(p,label,fn){
 const b=add(p,'button',label);b.onclick=async()=>{b.disabled=true;try{await fn()}catch{alert('No se pudo completar la operación. Verificá los permisos, el archivo y los datos ingresados.')}finally{b.disabled=false}}}
async function view(){
 const u=await verifiedUser();
 if(!u){status.textContent='Ingresá con tu cuenta verificada de ACSA. ';add(status,'a','Iniciar sesión').href='./alumno.html';return}
 const {data,error}=await db.rpc('ropi_cases',{campus:true});if(error)throw error;
 status.textContent=(data.manager?'Dirección académica':'Evaluación')+' · '+data.cases.length+' expedientes disponibles. Tu ID de equipo es '+u.id;
 for(const w of data.cases){
 const p=add(queue,'article');
 add(p,'h2',w.title);add(p,'p',[w.author,w.edition,w.service,w.scope,'ROPI-'+w.id,w.state].join('\n'));
 for(const e of w.events)add(p,'p',new Date(e.date).toLocaleDateString('es-AR')+' · '+e.action+'\n'+e.note);
 const save=async(operation,detail='',person=null,fingerprint=null)=>{
 const {error}=await db.rpc('ropi_transfer',{work_id:w.id,operation,detail,person,fingerprint});if(error)throw error;location.reload()};
 if(data.manager){
 add(p,'p','Asigná únicamente a un profesional habilitado para el alcance acordado. Comprobá sus antecedentes y conflictos de interés.');
 const id=add(p,'input');id.placeholder='ID de usuario de ACSA';id.value=w.assigned||'';
 button(p,'Asignar evaluador',()=>{if(confirm('¿Confirmás la idoneidad del evaluador y su acceso al PDF?'))return save('Asignar','',id.value.trim())});
 if(w.corrected&&!w.published&&w.state==='Registrada'&&w.events.some(e=>e.action==='Autorización editorial')){
 const url=add(p,'input');url.placeholder='https://acsaedu.com.ar/…';
 button(p,'Registrar publicación realizada',()=>{if(confirm('¿Verificaste el contrato de edición, la publicación efectiva y el enlace de esta edición?'))return save('Publicada',url.value.trim())})}
 button(p,'Cerrar acceso y retirar distintivos ACSA',()=>{if(confirm('¿Cerrar definitivamente la intervención de ACSA?'))return save('Cerrar acceso')})}
 if(!w.path)continue;
 button(p,'Comprobar y descargar original',async()=>{
 const {data:file,error}=await db.storage.from('regisa-ropi').download(w.path);if(error)throw error;
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
 if(digest!==w.digest)throw Error('digest');
 const link=add(p,'a','PDF verificado');link.href=URL.createObjectURL(file);link.download=w.id+'.pdf';link.click();
 if(p.querySelector('textarea')||w.published)return;
 const report=add(p,'textarea');report.placeholder='Informe privado · Identificación profesional, alcance, fuentes, correcciones, conclusión y firma. Mínimo 40 caracteres.';
 for(const op of ['Con observaciones',w.service==='Revisión técnica'?'Favorable':'Corrección editorial'])button(p,op,()=>{
 if(report.value.trim().length<40)return alert('Completá el informe antes de continuar.');
 if(confirm('¿Registrar el informe definitivo para esta edición con tu identidad profesional?'))return save(op,report.value.trim(),null,digest)})});
 }
}
db.auth.onAuthStateChange(e=>{if(e==='SIGNED_OUT')location.reload()});
view().catch(()=>status.textContent='No se pudo verificar tu acceso. Volvé a ingresar desde Administración.');
