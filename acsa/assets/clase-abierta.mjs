import {calculate,plans} from './planes-clase.mjs?v=1';
const paths={"paramedico":"formaciones/paramedico-profesional.html","trauma":"formaciones/trauma-prehospitalario.html","geriatria":"formaciones/emergencias-geriatricas.html","obstetricia":"formaciones/emergencias-obstetricas.html","pediatria":"formaciones/emergencias-pediatricas-neonatales.html","ciencias":"formaciones/fundamentos-ciencias-salud.html","imv":"formaciones/incidentes-multiples-victimas.html","instructor":"formaciones/instructor-emergencias.html","tecc":"formaciones/medicina-tactica-urbana-tecc.html","deportivo":"formaciones/paramedico-deportivo.html","pru":"formaciones/primer-respondiente-urbano.html","pap":"formaciones/primeros-auxilios-psicologicos.html","roe":"formaciones/radiooperador-emergencias.html","rcp":"formaciones/rcp-dea-primeros-auxilios.html","rescate":"formaciones/rescate-urbano-vehicular.html","sva":"formaciones/soporte-vital-avanzado.html"};
const $=id=>document.getElementById(id);
const steps=[
 ['Sos el móvil 4. El cartel dice «Portón 3, calle Sur». ¿Qué transmitís?', ['Estamos donde se juega el partido.','Central, móvil 4 en portón 3, calle Sur.','Estamos en el acceso habitual.'],1,'El indicativo y dos referencias evitan que el apoyo se dirija al otro ingreso.','La central tiene que volver a preguntar por el acceso.'],
 ['Un testigo habla de dos personas afectadas. Desde tu posición ves a una. ¿Qué informás?', ['Veo a una persona. Un testigo menciona otra, todavía sin confirmar.','Hay dos personas confirmadas.','Solo hay una persona.'],0,'Distinguir fuentes permite actualizar el reporte sin perder información.','La central registra una cantidad sin conocer el grado de certeza.'],
 ['Pediste apoyo en el portón 3. La central responde «Recibido, portón 2». ¿Cómo cerrás la comunicación?', ['Doy por entendido el pedido.','Repito solo el nombre del club.','Corrijo a portón 3, calle Sur, y solicito que repitan el acceso.'],2,'La repetición confirma que ambas partes comparten el mismo dato.','El apoyo podría dirigirse al portón equivocado.']
];
let index=0,score=0;
function draw(){
 const box=$('caso'); $('avance').value=index;
 if(index===steps.length){
 box.innerHTML='<h3>Reporte completado · '+score+' de 3 aciertos</h3><p>Repasá las tres claves. Identificá el lugar, distinguí observaciones de versiones y confirmá el mensaje recibido.</p><button>Practicar de nuevo</button>';
 box.querySelector('button').onclick=()=>{index=score=0;draw()};
 document.dispatchEvent(new Event('acsa-challenge-complete'));return
 }
 const [q,opts,right,why,miss]=steps[index];
 box.innerHTML='<h3>'+(index+1)+' de 3 · '+q+'</h3><div class="answers"></div>';
 opts.forEach((v,i)=>{const b=document.createElement('button'); b.textContent=v;
 b.onclick=()=>{const ok=i===right;if(ok)score++;index++;$('avance').value=index;
 box.innerHTML='<p>'+v+'</p><div class="box"><b>'+(ok?'Mensaje claro':miss)+'</b><p>'+why+'</p>'+(ok?'':'<p>Una respuesta más precisa sería «'+opts[right]+'».</p>')+'</div><button>'+(index===3?'Ver resultado':'Siguiente decisión')+'</button>';
 const next=box.querySelector('button');next.onclick=draw;next.focus({preventScroll:true})};
 box.querySelector('.answers').append(b)})
}
draw();
const price=v=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:0}).format(v/100);
let team;
const params=new URLSearchParams(location.search);
if(Object.hasOwn(plans,params.get('curso')))$('curso').value=params.get('curso');
const ref=params.get('origen');let fromReg=['regisa','instituto-regisa'].includes(ref);
function context(){
 if(fromReg)return {intent:ref==='instituto-regisa'?'institution':'other',course:{title:'REGISA · orientación sobre antecedentes y verificación privada'}};
 return {intent:'other',course:{title:$('curso').selectedOptions[0].textContent}}
}
function update(){
 const id=$('curso').value,m=$('plan').value,x=calculate(id,m);
 $('precio').innerHTML='<b>'+ (m==='full'?'Pago único':'Plan en cuotas')+'</b><p>Inscripción · '+price(x.a)+'<br>'+x.n+(x.n===1?' cuota':' cuotas')+' de '+price(x.b)+'<br>Gestión documental final · '+price(x.g)+'</p><strong>Total '+price(x.total)+'</strong><p>'+(m==='full'?'Se abona todo junto. ':'')+(x.pct?'Ahorro del '+x.pct+' % · '+price(x.saving):'Sin descuento.')+'</p>';
 $('programa').href='/'+paths[id];$('cotizar').href='/aranceles.html?course='+id;
 if(team)team(context())
}
$('curso').onchange=$('plan').onchange=update;
document.querySelectorAll('[data-course]').forEach(a=>a.onclick=()=>{$('curso').value=a.dataset.course;update()});update();
if(fromReg)$('motivo').textContent='Consulta sobre REGISA a través de ACSA. No inicia una solicitud ni un convenio. Solo se comparte el texto que envíes al equipo de ACSA. No incluyas datos personales.';
import('./iris-followup.mjs?v=4').then(({followUp})=>{
 team=followUp({body:$('equipo'),dlg:$('consulta'),stop:()=>{}});$('espera').remove();team(context());
 if(location.hash==='#consulta')team.open();
 $('preguntar').onclick=()=>{fromReg=false;team(context());team.open()}
}).catch(()=>{if($('espera'))$('espera').textContent='El canal no está disponible. Usá los otros medios de contacto.'})
