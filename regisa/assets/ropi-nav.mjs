const $=id=>document.getElementById(id), form=$('deposit'),fields=[...form.querySelectorAll('fieldset')];
let stage=0;
function show(){
 const hash=location.hash.slice(1);
 if(hash==='editorial'){location.replace('https://acsaedu.com.ar/editorial/autores.html');return}
 const id=hash.startsWith('obra=')?'verificar':hash==='presentar'?'login-area':hash;
 const active=document.querySelector('main>section[id="'+(id.match(/^[a-z-]+$/)?id:'inicio')+'"]')||$('inicio');
 for(const s of document.querySelectorAll('main>section'))s.hidden=s!==active;
 for(const a of document.querySelectorAll('.dock a'))a.classList.toggle('active',a.hash==='#'+active.id);
 if(active.id==='login-area'&&typeof stage==='number')step(stage);
 window.scrollTo(0,0);
}
addEventListener('hashchange',show);show();

function step(n){
 stage=n;fields.forEach((e,i)=>e.hidden=i!==n);
 $('step').textContent='Paso '+(n+1)+' de 3';form.querySelector('progress').value=n+1;
 $('next').hidden=n===2;$('back').hidden=n===0;$('submit-work').hidden=n!==2;
 const f=new FormData(form);
 $('chosen').textContent=f.get('service')+' · '+({'Registro':'$49.000','Asistencia DNDA':'$85.000','Revisión técnica':'Desde $195.000','Editorial ACSA':'$49.000 + $5.800 por mil caracteres'}[f.get('service')]);
 $('summary').textContent=[f.get('title'),f.get('author'),f.get('edition'),$('category').selectedOptions[0]?.textContent,f.get('pdf')?.name].join(' · ');
}
$('next').onclick=()=>{for(const e of fields[stage].elements)if(!e.reportValidity())return;step(stage+1);window.scrollTo(0,0)};
$('back').onclick=()=>step(stage-1);
form.elements.pdf.onchange=e=>{const file=e.target.files[0];$('filename').textContent=file?.name||'Elegir archivo';e.target.setCustomValidity(file?.size>26214400?'El máximo es 25 MB.':'')};
form.addEventListener('change',()=>step(stage));form.addEventListener('submit',e=>{if(stage!==2){e.preventDefault();e.stopImmediatePropagation()}},true);
form.addEventListener('keydown',e=>{if(e.key==='Enter'&&stage!==2&&e.target.tagName==='INPUT'){e.preventDefault();$('next').click()}});
new MutationObserver(()=>step(stage)).observe(form,{attributes:true,attributeFilter:['hidden']});
addEventListener('hashchange',()=>step(stage));step(0);
$('find').onsubmit=e=>{e.preventDefault();const code=e.target.elements.code.value.trim().replace(/^ROPI-/i,'');if(location.hash==='#obra='+code)dispatchEvent(new Event('hashchange'));else location.hash='obra='+encodeURIComponent(code)};
$('search').oninput=e=>{for(const item of $('list').children)item.hidden=!item.textContent.toLowerCase().includes(e.target.value.toLowerCase())};
