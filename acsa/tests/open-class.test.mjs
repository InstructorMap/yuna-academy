import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {plans,calculate} from '../assets/planes-clase.mjs';
import {COURSE_LABELS} from '../assets/public-course-labels.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
assert.deepEqual(Object.keys(plans).sort(),Object.keys(COURSE_LABELS).sort());
for(const [id,p] of Object.entries(plans)){
 const gross=p.registration_cents+p.installment_count*p.installment_cents+p.gda_cents;
 for(const mode of ['monthly','benefit','full']){
  const v=calculate(id,mode);
  assert.equal(v.total,v.a+v.b*v.n+v.g);
  assert.equal(v.total,mode==='monthly'?gross:gross*0.8);
  assert.equal(v.total+v.saving,gross)
 }
}
assert.equal(calculate('paramedico','full').total,84000000);
const elements=Object.fromEntries(['form','tarea','estudio','horas','exp','docs','goal','salida','demo','codigo','respuesta'].map(k=>[k,{focus(){},selectedOptions:[{textContent:'Perfil'}]}]));
const js=read('../../regisa/assets/orientador.mjs');
const page=read('../../regisa/orientador.html');
const map=read('../../regisa/sitemap.xml');
const targets=[...page.split('id="tarea"')[1].split('</select>')[0].matchAll(/value="([a-z_]+)"/g)].map(m=>m[1]);
assert.equal(targets.length,14);
runInNewContext(js,{document:{getElementById:id=>elements[id]},location:{hash:''}});
const event={preventDefault(){}};
for(const id of targets)for(const goal of ['cv','private','license','check']){
 for(const [key,value] of Object.entries({tarea:id,goal,estudio:'course',horas:'total',exp:'practice',docs:'some'}))elements[key].value=value;
 elements.form.onsubmit(event);
 const html=elements.salida.innerHTML;
 assert.ok(!html.includes('undefined'));
 for(const [,dest] of html.matchAll(/href="\/([^"]+\.html)"/g))assert.ok(map.includes('/'+dest+'</loc>'),dest);
 if(goal==='license')assert.ok(html.includes('no otorga matrícula'));
}
for(const code of ['EJEMPLO-001','incorrecto']){
 elements.codigo.value=code;elements.demo.onsubmit(event);
 assert.equal(elements.respuesta.textContent.includes('Coincidencia'),code==='EJEMPLO-001')
}
console.log('PASS: 48 quotes, 56 orientation paths, two demo codes');