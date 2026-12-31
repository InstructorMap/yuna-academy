import {tracking,marks} from './ropi-bridge.mjs';
const entries=new Map();
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";
const db=createClient("https://mlqnagmbbtmcounefmvz.supabase.co","sb_publishable_1PZCiOgKGRJfOPAxBRrWWA_5gWzRhWq",{auth:{storageKey:"regisa-auth-v2",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"pkce"}});
const $=id=>document.getElementById(id);
const kinds=['Libro','Manual técnico','Tesis o tesina','Artículo científico','Investigación','Protocolo de actuación','Guía de práctica profesional','Material académico','Proyecto de innovación tecnológica','Publicación digital'];
kinds.forEach((v,i)=>$('category').add(new Option(v,i+1)));
const storage=db.storage.from('regisa-ropi');
const node=(parent,tag,text='')=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e};
const msg=t=>$('status').textContent=t;
const check=r=>{if(r.error)throw r.error;return r.data};
const hash=async blob=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
const path=w=>w.owner_id+'/'+w.id+'.pdf';
const url=w=>location.origin+'/obras.html#obra='+w.id;
const day=d=>new Date(d).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'});
function button(parent,label,fn){
 const b=node(parent,'button',label);b.type='button';b.onclick=async()=>{
 b.disabled=true;try{await fn()}catch{alert('No se pudo completar la operación. Verificá la sesión y el estado del expediente.')}finally{b.disabled=false}};
}
async function certificate(parent,w){
 const a=node(parent,'article');const seal=node(a,'img');seal.src='/assets/ropi.webp';seal.alt='Sello ROPI';seal.className='seal';node(a,'h2','REGISA · Constancia privada de registro documental');
 node(a,'h3',w.title);node(a,'p',[w.author_name,kinds[w.category-1],w.edition,'ROPI-'+w.id,'Registro en Argentina · '+day(w.issued),'SHA-256 · '+w.digest].join('\n'));
 node(a,'p','Esta constancia identifica la edición depositada. No acredita titularidad, inscripción ante la DNDA ni aprobación técnica, médica o académica.');
 await marks(a,w,db);
 if(w.publish!==false){
 node(a,'a',url(w)).href=url(w);
 try{const m=await import('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm');const q=(m.default||m)(0,'M');q.addData(url(w));q.make();const img=node(a,'img');img.src=q.createDataURL(4,4);img.alt='QR de verificación';img.style.display='block'}catch{node(a,'p','QR no disponible. Usá el enlace de verificación.')}
 }
 button(a,'Imprimir o guardar PDF',()=>{document.querySelectorAll('.print').forEach(e=>e.classList.remove('print'));a.classList.add('print');window.print()});
}
let checkVersion=0;
async function verify(){
 const version=++checkVersion;
 const v=$('verification');v.replaceChildren();v.hidden=true;
 if(!location.hash.startsWith('#obra='))return;
 v.hidden=false;v.scrollIntoView();
 const work=location.hash.slice(6).toLowerCase();
 let result;
 try{result=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(work)?await db.rpc('ropi_lookup',{work}):{}}
 catch{result={error:true}}
 if(version!==checkVersion)return;
 if(result.data?.length)await certificate(v,result.data[0]);else node(v,'p',result.error?'No se pudo verificar.':'No hay una ficha pública vigente para este enlace.');
}
window.addEventListener('hashchange',verify);
const planKey='ropi-service';
const serviceSelect=$('deposit').elements.service;
function choose(plan){
 if(Array.from(serviceSelect.options).some(o=>o.value===plan))serviceSelect.value=plan;
}
for(const a of document.querySelectorAll('[data-plan]'))a.onclick=()=>{choose(a.dataset.plan);$("plan-preview").hidden=true;sessionStorage.setItem(planKey,a.dataset.plan)};
const incoming=new URL(location.href);
const requestedPlan=new Map([['revision','Revisión técnica'],['correccion','Editorial ACSA']]).get(incoming.searchParams.get('servicio'));
if(requestedPlan){
 sessionStorage.setItem(planKey,requestedPlan);
 incoming.searchParams.delete('servicio');
 history.replaceState(null,'',incoming);
}
choose(sessionStorage.getItem(planKey));
if(['Revisión técnica','Editorial ACSA'].includes(serviceSelect.value)){
 const preview=$('plan-preview');
 preview.hidden=false;preview.textContent='Servicio elegido en ACSA · '+(serviceSelect.value==='Editorial ACSA'?'Corrección editorial':'Revisión técnica')+'. Registro incluido.';
}
serviceSelect.dispatchEvent(new Event('change',{bubbles:true}));
serviceSelect.onchange=()=>sessionStorage.setItem(planKey,serviceSelect.value);
const money=n=>'$'+n.toLocaleString('es-AR');
function budget(a,w,own,role){
 const admin=!own&&role==='admin';
 const send=async(action,amount,detail)=>{
 if(!confirm(action+' · '+w.title+' · '+(amount?money(amount):'')+'\n'+detail))return;
 check(await db.rpc('ropi_budget',{work:w.id,action,amount,detail}));location.reload()};
 if(w.quote_ars)node(a,'p','Presupuesto · '+money(w.quote_ars)+'\n'+w.scope);
 if(w.paid_at){node(a,'p','Pago confirmado por administración · '+day(w.paid_at));return}
 if(w.accepted_at){
 node(a,'p','Presupuesto aceptado · pendiente de confirmación de pago');
 if(own&&w.payment_url){const l=node(a,'a','Pagar en Mercado Pago');l.href=w.payment_url;l.rel='noopener noreferrer';l.target='_blank'}
 if(admin){
 button(a,'Asignar enlace de Mercado Pago',()=>{const link=prompt('Enlace oficial de pago para este presupuesto');if(link)return send('Enlace',null,link.trim())});
 button(a,'Confirmar pago verificado',()=>{const ref=prompt('Solo tras verificar beneficiario, importe y estado aprobado en Mercado Pago. Número de operación:');if(ref)return send('Confirmar',w.quote_ars,ref.trim())})}
 }else{
 if(own&&w.quote_ars)button(a,'Aceptar presupuesto',()=>send('Aceptar',w.quote_ars,w.scope));
 if(admin)button(a,'Cotizar',()=>{
 const total=Number(prompt('Importe final ARS según extensión y servicio',w.quote_ars||({'Registro':49000,'Revisión técnica':195000,'Asistencia DNDA':85000}[w.service]||'')));
 if(!total)return;
 const scope=prompt('Alcance, plazos, responsable, exclusiones y condiciones de cancelación',w.scope||'');
 if(scope)return send('Cotizar',total,scope)});
 }
}
async function card(w,uid,role){
 const a=node($('records'),'article'),own=w.owner_id===uid;
 const cover=node(a,'div');cover.className='book';node(cover,'span','ROPI').className='cover';node(cover,'h3',w.title+' · '+w.state);
 if(!w.withdrawn)tracking(a,w,entries.get(w.id),own,db,button);
 node(a,'p',[w.author_name,kinds[w.category-1],w.edition,w.service,day(w.received),w.id,w.publish?'Publicación autorizada':'Privada','SHA-256 · '+w.digest].join('\n'));
 if(w.report)node(a,'p','Informe privado · '+day(w.reviewed)+'\n'+w.report);
 if(w.state==='Registrada')await certificate(a,w);
 if(w.withdrawn)return;
 if(['Recibida','Revisada'].includes(w.state))budget(a,w,own,role);
 const act=async(action,note=null,sha=null)=>{
 if(!confirm(action+' · '+w.title+' · ¿Confirmás esta acción?'))return;
 check(await db.rpc('ropi_act',{work:w.id,action,note,sha}));location.reload()};
 button(a,'Verificar huella y descargar PDF',async()=>{
 const pdf=check(await storage.download(path(w))),sha=await hash(pdf);
 if(sha!==w.digest)return alert('La huella no coincide. No se habilita la revisión.');
 const link=node(a,'a','Descargar original verificado');link.href=URL.createObjectURL(pdf);link.download=w.id+'.pdf';link.click();
 if(role&&!own&&w.state==='Recibida'&&!a.querySelector('textarea')){
 const note=node(a,'textarea');note.placeholder='Informe privado firmado con nombre, función y alcance de la revisión. Mínimo 20 caracteres.';note.maxLength=8000;
 for(const action of ['Revisada','Observada'])button(a,action,()=>note.value.trim().length>=20?act(action,note.value,sha):alert('Completá el informe.'));
 }});
 if(!own&&role==='admin'&&w.paid_at&&w.state==='Revisada')button(a,'Registrar edición',()=>act('Registrar'));
 if(own||role==='admin')button(a,'Retirar',()=>act('Retirar'));
}
async function start(){
 const user=check(await db.auth.getSession()).session?.user;
 await verify();
 try{
 const rows=check(await db.rpc('ropi_lookup',{}));
 if(!rows.length)node($('list'),'p','Todavía no hay ediciones públicas.');
 for(const w of rows){const l=node($('list'),'a');l.href=url(w);node(l,'span','ROPI').className='cover';node(l,'span',w.title+' · '+w.author_name+' · '+w.edition);node(l,'span','→')}
 }catch{node($('list'),'p','No pudimos cargar la biblioteca. Volvé a intentarlo.')}
 msg('');
 if(!user)return;
 const staff=check(await db.from('regisa_staff').select('role').eq('user_id',user.id).eq('active',true).maybeSingle());
 const cases=check(await db.rpc('ropi_cases',{campus:false}));
 for(const item of cases.cases)entries.set(item.id,item);
 $('mine-login').hidden=true;
 const works=check(await db.from('regisa_works').select('*').order('received',{ascending:false}));
 $('login').hidden=true;$('plan-preview').hidden=true;
 if(staff)document.querySelector('#mine .title').textContent='Expedientes de obras';
 if(staff)node($('records'),'a','← Volver al administrador de REGISA').href='/admin.html';
 if(!works.length)node($('records'),'p','Todavía no hay expedientes de obras.');
 for(const w of works)await card(w,user.id,staff?.role);

 $('deposit').onsubmit=async e=>{
 e.preventDefault();const f=e.target,data=new FormData(f),pdf=data.get('pdf'),b=$('submit-work');
 if(b.disabled)return;
 b.disabled=true;$('back').disabled=true;
 try{
 if(pdf.size>26214400||await pdf.slice(0,5).text()!=='%PDF-')return msg('Elegí un PDF válido de hasta 25 MB.');
 if(['title','author','edition'].some(k=>data.get(k).trim().length<(k==='edition'?1:3)))return msg('Revisá los datos de la edición.');
 msg('Verificando el original…');
 const sha=await hash(pdf);
 if(works.some(w=>w.owner_id===user.id&&w.digest===sha))return msg('Ya presentaste este mismo archivo.');
 const work=crypto.randomUUID();
 check(await storage.upload(user.id+'/'+work+'.pdf',pdf,{contentType:'application/pdf'}));
 check(await db.rpc('ropi_submit',{work,title_in:data.get('title').trim(),author_in:data.get('author').trim(),edition_in:data.get('edition').trim(),category_in:Number(data.get('category')),sha,visible:data.has('visible'),requested:data.get('service'),consent:true}));
 sessionStorage.removeItem(planKey);location.hash='mine';location.reload();
 }catch{msg('No se confirmó la presentación. Revisá Mis presentaciones antes de reintentar.')}finally{b.disabled=false;$('back').disabled=false}
 };
 $('deposit').hidden=false;
}
db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')location.reload()});
start().catch(()=>msg('No se pudieron cargar los expedientes. Revisá tu sesión y volvé a intentar.'));
