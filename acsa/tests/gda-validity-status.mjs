import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const source=readFileSync(new URL("../assets/gda-verify.mjs",import.meta.url),"utf8").replace(/^import .*$/gm,"");
const id="11111111-1111-4111-8111-111111111111";
let status="issued";const code={value:id},result={textContent:""},form={};const nodes={code,result,form};
const db={rpc:async(name,params)=>{assert.equal(name,"acsa_gda_verify");assert.equal(params.p_code,id);return {data:{status,course_title:"Curso de prueba",hours:50,issued_at:"2026-01-01"},error:null}}};
vm.runInNewContext(source,{document:{getElementById:id=>nodes[id]},db,URL,location:{href:"https://example.invalid/gda-verificar.html"}});
for(const [state,expected] of [["issued",/vigente/],["suspended",/suspendido/],["revoked",/revocado/],["not_found",/No se encontró/]]){status=state;form.onsubmit({preventDefault(){}});await new Promise(r=>setImmediate(r));assert.match(result.textContent,expected);}
const sql=readFileSync(new URL("../database/acsa-gda-live-payment-validity-v1.sql",import.meta.url),"utf8");
assert.match(sql,/acsa_gda_finance_confirmed\(t.id\)/);assert.match(sql,/s.payment_evidence=public.acsa_gda_payment_evidence\(t.id\)/);assert.match(sql,/acsa_gda_verify\(g.code\)->>'status'='issued'/);
const portal=readFileSync(new URL("../assets/gda-portal.mjs",import.meta.url),"utf8");assert.match(portal,/state!=="suspended"&&state!=="unknown"/);assert.match(portal,/if\(v.status!=="issued"\)throw/);
console.log("GDA validity UI: four statuses, no download or reissuance on suspension; SQL wiring inspected (not DB integration)");