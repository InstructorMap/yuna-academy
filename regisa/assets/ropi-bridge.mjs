function add(p,tag,t){const n=document.createElement(tag);n.textContent=t||'';p.append(n);return n}
export function tracking(a,w,entry,own,db,button){
 const acsa=['Editorial ACSA','Revisión técnica'].includes(w.service);
 const list=add(a,'ul');list.className='timeline';
 let pending=false;
 for(const [label,ok] of [['Obra recibida',true],['Control documental',w.reviewed],['Presupuesto aceptado',w.accepted_at],['Pago confirmado',w.paid_at],['Registro emitido',w.issued],...(acsa?[[w.service,entry?.corrected||entry?.favorable]]:[])]){
 const item=add(list,'li',label);item.className=ok?'done':pending?'':'pending';if(!ok)pending=true}
 if(!acsa||w.withdrawn)return;
 function act(label,operation,prompt){
 button(a,label,async()=>{if(!confirm(prompt))return;
 const {error}=await db.rpc('ropi_transfer',{work_id:w.id,operation});if(error)throw error;location.reload()})}
 if(!entry){
 if(own&&w.paid_at&&['Revisada','Registrada'].includes(w.state))act('Autorizar derivación a ACSA','Derivar','Autorizo compartir datos de la obra y alcance contratado con la dirección de ACSA y el PDF privado con el evaluador asignado. Esto no autoriza publicación.');
 return}
 add(a,'h3','Seguimiento ACSA');
 for(const e of entry.events)add(a,'p',new Date(e.date).toLocaleDateString('es-AR')+' · '+e.action+'\n'+e.note);
 if(!own||entry.stopped)return;
 if(entry.corrected&&w.issued&&!entry.events.some(e=>e.action==='Autorización editorial'))act('Solicitar publicación','Autorización editorial','Solicito publicar esta edición bajo contrato editorial separado. Esta solicitud no transfiere derechos.');
 act('Cerrar acceso de ACSA','Cerrar acceso','Se cerrará el acceso de ACSA y se desactivarán sus distintivos para esta edición. Esta acción es definitiva.');
}
export async function marks(a,w,db){
 const {data,error}=await db.rpc('ropi_marks',{work_id:w.id});
 const badges=[['ROPI','Obra registrada','#09253b']];
 if(data?.favorable)badges.push(['ACSA','Revisión académica favorable','#654811']);
 if(data?.published)badges.push(['Editorial ACSA','Obra publicada','#125747']);
 if(error)add(a,'p','No se pudo comprobar el estado de ACSA.');
 for(const [brand,label,color] of badges){
 const mark=add(a,'strong',brand+' · '+label);mark.className='mark';mark.style.color=color;
 if(w.publish===false)continue;
 const href=location.origin+'/obras.html#obra='+w.id;
 let emblem='';
 try{
 const m=await import('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm');
 const q=(m.default||m)(0,"M");q.addData(href);q.make();
 emblem='<image x="618" y="15" width="160" height="160" href="'+q.createDataURL(5,4)+'"/>';
 }catch{}
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="800" height="190"><a href="'+href+'"><rect width="800" height="190" fill="'+color+'" rx="20"/><rect x="8" y="8" width="784" height="174" fill="none" stroke="#e3bd6d" rx="16"/><g font-family="Georgia,serif" text-anchor="middle"><text x="310" y="55" font-size="36" fill="#f3d591">'+brand+'</text><text x="310" y="102" font-size="32" fill="white">'+label+'</text><text x="310" y="150" font-size="17" fill="white">Verificar · ROPI-'+w.id+'</text></g>'+emblem+'</a></svg>';
 const l=add(a,'a','Guardar distintivo verificable · SVG');l.className='save';l.download=brand+'-'+w.id+'.svg';l.href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 }
 if(data?.published){const link=add(a,'a','Consultar edición publicada');link.href=data.published;link.className='mark'}
}
