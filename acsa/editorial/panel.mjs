import {db,verifiedUser} from '../assets/student-client.mjs?v=1';
const $=id=>document.getElementById(id);
const message=t=>$('notice').textContent=t;
const add=(parent,tag,text='')=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e};
const money=n=>n.toLocaleString('es-AR',{style:'currency',currency:'ARS'});
const rpc=async(name,args={})=>{const r=await db.rpc(name,args);if(r.error)throw r.error;return r.data};
const plans=new Map([['esencial','Esencial'],['profesional','Profesional'],['multimedia','Multimedia'],['institucional','Institucional']]);
const selected=plans.get(new URLSearchParams(location.search).get('plan'));
if(selected){sessionStorage.setItem('acsa-plan',selected);history.replaceState(null,'','panel.html#proponer')}
const plan=sessionStorage.getItem('acsa-plan');
if(plan){$('proposal').elements.plan.value=plan;$('proponer').open=true}
let busy=false;
async function run(fn){
 if(busy)return;busy=true;
 try{message('');await fn()}catch(e){message(e.code==='23505'?'Ya existe una propuesta, contrato o venta con ese identificador.':'No se pudo completar. Revisá tu sesión, los datos y el estado de la propuesta.')}finally{busy=false}}
function button(parent,label,fn){const b=add(parent,'button',label);b.onclick=()=>run(fn)}
function card(p,manager){
 const a=add($('list'),'article'),staff=manager&&!p.mine;
 add(a,'strong',p.state+' · '+p.package);add(a,'h3',p.title);
 add(a,'p',p.byline+' · '+new Date(p.created_at).toLocaleDateString('es-AR'));
 add(a,'p',p.synopsis);
 if(p.feedback)add(a,'p',(p.offer_ars?money(p.offer_ars)+'\n':'')+p.feedback);
 if(p.mine&&p.accepted_at){
 add(a,'p','Referencia para ROPI · '+p.id);
 add(a,'a','Consultar mi expediente ROPI ↗').href='https://regisa.com.ar/obras.html#mine';
 if(!p.work){
 add(a,'p','Si todavía no presentaste el PDF, iniciá un único expediente editorial. Verificá que el total coincida con lo acordado antes de pagar.');
 add(a,'a','Presentar original en ROPI ↗').href='https://regisa.com.ar/obras.html?servicio=correccion#login-area';
 }
 }
 if(p.work)add(a,'p','Expediente ROPI-'+p.work+'\nContrato · '+p.agreement+'\nPorcentaje del autor · '+p.share+'% · '+p.sale_sku+' · Edición '+p.sale_edition);
 async function action(op,fields,question){
 if(!confirm(question))return;
 await rpc('acsa_pitch_action',{k:p.id,op,...fields});await refresh();message('Cambio registrado.')}
 if(['Recibida','Presupuestada'].includes(p.state)){
 if(p.mine){
 if(p.offer_ars)button(a,'Aceptar presupuesto',()=>action('Aceptar',{amount:p.offer_ars,note:p.feedback},'¿Aceptás el presupuesto de '+money(p.offer_ars)+'? No se realiza ningún cargo ni se transfieren derechos.'));
 button(a,'Retirar propuesta',()=>action('Retirar',{},'¿Retirar esta propuesta?'))}
 if(staff){
 button(a,'Presupuestar',()=>{const amount=Number(prompt('Importe total en pesos, incluyendo el registro una sola vez',p.offer_ars||''));if(!Number.isSafeInteger(amount)||amount<=0)return;
 const note=prompt('Alcance, plazos, vigencia y gastos excluidos',p.feedback||'');if(note)return action('Presupuestar',{amount,note},'¿Publicar este presupuesto en la cuenta del autor?')});
 button(a,'Declinar',()=>{const note=prompt('Devolución para el autor');if(note)return action('Declinar',{note},'¿Cerrar la propuesta?')})}}
 if(staff&&p.state==='Aceptada')button(a,'Vincular contrato firmado',()=>{
 const ref=prompt('Identificador de la edición ROPI autorizada para ACSA, sin prefijo');if(!ref)return;
 const product=prompt('SKU del producto de esta edición ya cargado en la tienda');if(!product)return;
 const note=prompt('Referencia del contrato firmado, visible para el autor');if(!note)return;
 const s=prompt('Porcentaje del autor según contrato','70');if(!s?.trim())return;
 const rate=Number(s.replace(',','.'));if(!Number.isFinite(rate))return;
 return action('Contrato',{note,rate,ref,product},'¿Verificaste el contrato firmado y la correspondencia entre edición y SKU? Autor '+rate+'%.')});
 if(!p.work)return;
 add(a,'h3','Regalías');
 const sum=paid=>p.sales.filter(i=>i.valid&&!!i.paid===paid).reduce((s,i)=>s+i.due,0)/100;
 add(a,'p','Pendiente de pago · '+money(sum(false))+'\nPagado en ventas vigentes · '+money(sum(true)));
 if(staff)button(a,'Liquidar venta conciliada',()=>{
 const ref=prompt('ID del pedido ACSA pagado de esta edición');if(!ref)return;
 const s=prompt('Ingreso neto acordado en pesos, sin separadores de miles');if(!s||!/^\d+([.,]\d{1,2})?$/.test(s))return;
 const amount=Math.round(Number(s.replace(',','.'))*100);
 const note=prompt('Detalle de deducciones del contrato, sin datos del comprador');if(note)return action('Liquidar',{ref,amount,note},'¿Registrar el cálculo sobre '+money(amount/100)+' netos? No se transfiere dinero.')});
 for(const i of p.sales){
 const line=add(a,'section');
 add(line,'strong',i.valid?(i.paid?'Pago registrado':'Pendiente de pago'):(i.paid?'Revisar reintegro de pago anterior':'Venta excluida'));
 add(line,'p',new Date(i.date).toLocaleDateString('es-AR')+' · '+i.sku+' · '+i.order+'\nBruto '+money(i.gross/100)+' · Neto '+money(i.net/100)+'\n'+i.basis+'\nAutor '+money(i.due/100)+' · Editorial '+money((i.net-i.due)/100));
 if(staff&&i.valid&&!i.paid)button(line,'Registrar transferencia realizada',()=>{const note=prompt('Referencia del comprobante bancario');if(note)return action('Registrar pago',{ref:i.order,note},'¿Confirmás que ya transferiste '+money(i.due/100)+' al autor?')})}
}
async function refresh(){
 const data=await rpc('acsa_pitch_panel');$('list').replaceChildren();
 $('heading').textContent=data.manager?'Dirección · Propuestas y regalías':'Mis propuestas';
 if(!data.items.length)add($('list'),'p','Todavía no hay propuestas.');
 for(const p of data.items)card(p,data.manager)}
$('proposal').onsubmit=e=>{e.preventDefault();const f=e.target,d=new FormData(f);
 run(async()=>{await rpc('acsa_pitch_submit',{t:d.get('title'),author:d.get('author'),summary_text:d.get('summary'),plan:d.get('plan')});sessionStorage.removeItem('acsa-plan');f.reset();$('proponer').open=false;await refresh();message('Propuesta recibida. Podés seguirla desde este panel.')})};
db.auth.onAuthStateChange(e=>{if(e==='SIGNED_OUT')location.reload()});
run(async()=>{if(!await verifiedUser()){$('login').hidden=false;return}await refresh();$('desk').hidden=false});
