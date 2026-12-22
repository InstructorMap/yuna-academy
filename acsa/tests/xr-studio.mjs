import assert from "node:assert/strict";
import {models,report,weights} from "../assets/xr-studio.mjs";
import {createEngine} from "../assets/sim-engine.mjs";
import {patientReply} from "../assets/clinical-dialogue.mjs";
assert.equal(new Set(models.map(x=>x.xr_model)).size,8);
for(const c of models){
 const engine=createEngine(c);engine.start({confirmation:"OK"});
 const v=engine.vitals();engine.step(60);
 if(c.xr_model!=="aed")assert.notDeepEqual(engine.vitals(),v);
 if(c.xr_model==="aed"){
  assert.equal(patientReply("Hola",engine.snapshot(),v).topic,"silent");
  assert.ok(engine.act("defib_on").ok);
 }
 for(const k of c.expected_actions)assert.ok(engine.act(k,"Práctica").ok,k);
 assert.ok(engine.finish().events.some(e=>e.action===c.priority_action));
 assert.equal(engine.reset().events.length,0);
}
assert.match(report({points:weights,weights,score:100,critical:[],title:"QA",revision:1}),/100\/100/);
console.log("PASS ocho escenarios, prioridades, reinicio e informe");
