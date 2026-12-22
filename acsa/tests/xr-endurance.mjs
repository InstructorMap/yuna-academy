import assert from "node:assert/strict";
import {models} from "../assets/xr-studio.mjs";
import {createEngine} from "../assets/sim-engine.mjs";
import {patientReply} from "../assets/clinical-dialogue.mjs";
let sessions=0;
for(const model of models){
 const engine=createEngine(model);
 for(let i=0;i<6;i++){
  const initial=engine.reset();
  assert.equal(initial.dialogue.length,0);
  assert.equal(initial.events.length,0);
  engine.start({confirmation:"QA",risk:"QA",attempts:0});
  for(const action of model.expected_actions)assert.ok(engine.act(action,"QA").ok);
  if(model.xr_model==="aed")assert.ok(engine.act("defib_on","QA").ok);
  for(let minute=0;minute<10;minute++){
   const reply=patientReply("¿Cómo estás?",engine.snapshot(),engine.vitals());
   assert.ok(engine.recordDialogue("patient",reply.topic,"¿Cómo estás?",reply.text));
   engine.pause();engine.step(1);assert.equal(engine.snapshot().t,minute*60);
   engine.start();engine.step(60);
   assert.ok(Object.values(engine.vitals()).every(Number.isFinite));
  }
  const end=engine.snapshot();
  assert.equal(end.phase,"finished");assert.equal(end.t,600);
  assert.equal(end.dialogue.length,10);
  assert.ok(model.expected_actions.every(k=>end.events.some(e=>e.action===k)));
  assert.equal(engine.act("evaluar").ok,false);
  sessions++;
 }
}
console.log("PASS",sessions,"simulated 10-minute runs; no wall-clock or network claims");
