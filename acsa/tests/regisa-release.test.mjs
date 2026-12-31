import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const js=read('../../regisa/assets/operations.mjs');
const part=js.slice(js.indexOf('let catalogRows='),js.indexOf('\nrefreshPublicCatalog().catch'));
class Element {
  constructor(){this.dataset={};this.children=[];this.textContent=''}
  append(...items){this.children.push(...items)}
  replaceChildren(...items){this.children=items}
  get options(){return this.children}
  setAttribute(){}
}
for(const path of ['../../regisa/index.html','../../regisa/admin.html']){
 const html=read(path);
 for(const mode of ['closed','open','pay','empty','error','missing']){
  const elements=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  const $=id=>elements[id];
  const db={from(table){
   const data={regisa_release_controls:mode==='missing'?[]:[{intake_open:mode!=='closed',commercial_open:mode==='pay'}],
   regisa_profile_catalog:[{kind:'specialty',target:'test',discipline:'Oficios',title:'Prueba',intake_open:mode!=='empty'}],regisa_programs:[]};
   return {select(){return this},order(){return this},eq(){return this},then(resolve){resolve(mode==='error'&&table==='regisa_profile_catalog'?{error:new Error('simulated')}:{data:data[table]})}}
  }};
  await runInNewContext(part+'\nrefreshPublicCatalog()',{URLSearchParams,location:{search:""},profilePaths:{},db,$,node:()=>new Element(),targets:{},document:{createDocumentFragment:()=>new Element()},requireOk:r=>{if(r.error)throw r.error;return r.data}});
  const blocked=['closed','error','missing'].includes(mode);
  assert.equal($('apply-cta').hidden,blocked||mode==='empty',mode);
  assert.equal($('lead-form').hidden,blocked);
  assert.equal($('signup').disabled,blocked);
  assert.equal($('create-draft').disabled,blocked||mode==='empty');
  assert.match($('release-status').textContent,mode==='pay'?/Sin programas/:['error','missing'].includes(mode)?/sin confirmar/:/Cobros deshabilitados/);
 }
}
const legacy=read('../../acsa/regisa/index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
for(const [search,hash,session,move] of [['','',null,true],['?code=test','',null,false],['?payment_return=1','',null,false],['?view=admin','',null,false],['','#access_token=test',null,false],['','','test',false]]){
 let dest;
 runInNewContext(legacy,{location:{search,hash,replace:u=>dest=u},localStorage:{getItem:()=>session}});
 assert.equal(dest,move?'https://regisa.com.ar/':undefined);
}
console.log('PASS: 12 release states and 6 legacy entry cases');