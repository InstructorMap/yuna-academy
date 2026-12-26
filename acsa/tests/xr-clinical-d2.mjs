import assert from "node:assert/strict";
import {PRACTICE_CASES,CASE_CATEGORIES,getPracticeCase} from "../assets/clinical-cases.mjs";
import {createEngine} from "../assets/sim-engine.mjs";
import {PRIMARY,pathwayEvidence} from "../assets/clinical-pathway.mjs";
import {contactZone,contactAction,canConfirmContact,eligibleContact,toolRequest} from "../assets/clinical-interaction.mjs";
import {patientReply} from "../assets/clinical-dialogue.mjs";
import {rhythmPhase,PROFILE_MODEL} from "../assets/profile-physiology.mjs";
import {createEventEngine} from "../assets/event-engine.mjs";
assert.equal(PRACTICE_CASES.length,50);assert.equal(new Set(PRACTICE_CASES.map(x=>x.id)).size,50);assert.equal(new Set(PRACTICE_CASES.map(x=>x.title)).size,50);assert.equal(CASE_CATEGORIES.length,10);assert.equal(getPracticeCase("unknown"),null);
const run=(id)=>{const e=createEngine(getPracticeCase(id));e.start({confirmation:"Práctica ficticia"});return e};
for(const c of PRACTICE_CASES){
 const e=run(c.id);assert.equal(e.snapshot().physiologyModel,PROFILE_MODEL);
 for(const [id] of PRIMARY)assert(e.act(id).ok);
 assert(e.act("secondary").ok);assert(e.act("reevaluar").ok);assert(e.act("handover").ok);
 assert(pathwayEvidence(e.snapshot()).primary.every(x=>x.recorded));
 const start=e.vitals(),before=e.snapshot().physiology.burden;
 const ans=patientReply("¿Qué sentís?",e.snapshot(),e.vitals());assert.equal(ans.topic,"symptoms");
 assert(e.recordDialogue("patient",ans.topic,"Qué sentís",ans.text));assert.equal(e.snapshot().physiology.burden,before);assert.deepEqual(e.vitals(),start);
 for(let i=0;i<10;i++)e.step(60);assert.equal(e.snapshot().phase,"finished");assert(Object.values(e.vitals()).every(Number.isFinite));assert.notDeepEqual(e.vitals(),start);assert(e.vitals().sbp>e.vitals().dbp);e.reset();assert.equal(e.snapshot().clinical.handover,null);assert.deepEqual(e.vitals(),start);
}
const untreated=run("respiratory-4"),treated=run("respiratory-4");
assert(!treated.act("ventilate").ok);assert(!treated.act("ventilate","",{tool:"mask",source:"screen-contact"}).ok);
assert(canConfirmContact(treated.snapshot(),"bvm",true,true));
assert(treated.act("ventilate","Contacto ficticio",{tool:"bvm",source:"screen-contact"}).ok);assert(!treated.act("ventilate","",{tool:"bvm",source:"screen-contact"}).ok);
assert(treated.act("oxygen_on").ok);for(let i=0;i<5;i++){untreated.step(60);treated.step(60)}
assert(treated.vitals().spo2>untreated.vitals().spo2);assert(treated.snapshot().physiology.burden===untreated.snapshot().physiology.burden);assert(treated.act("ventilate_off").ok);assert(!treated.act("ventilate_off").ok);
const off=run("trauma-1");off.act("ventilate","",{source:"screen-contact",tool:"bvm"});off.step(60);assert.equal(off.snapshot().physiology.support,0);
const bleed=run("hemorrhage-1");bleed.step(60);const loss=bleed.snapshot().physiology.bloodLossIndex;assert(bleed.act("control","","").ok);bleed.step(60);assert.equal(bleed.snapshot().physiology.bloodLossIndex,loss);
const e=run("cardiac-3");e.step(5);assert.equal(e.snapshot().clinical.rhythm,"irregular");assert.notEqual(rhythmPhase(1.2,100,"irregular"),rhythmPhase(1.2,100));assert.equal(contactZone("pulse"),"hand");assert.equal(contactZone("cuff"),"arm");assert.equal(contactAction("mask"),"oxygen_on");assert.equal(toolRequest("Necesito un oxímetro"),"pulse");
const v=e.vitals();assert(!e.act("pressure_check").ok);assert(!canConfirmContact(e.snapshot(),"cuff",false,true));assert(e.act("pressure_check","",{tool:"cuff",source:"vr-contact"}).ok);assert(e.act("pulse_check","",{tool:"pulse",source:"ar-contact"}).ok);assert.deepEqual(e.vitals(),v);assert(!eligibleContact("cuff",{x:0,y:0,z:0},{x:1,y:0,z:0}));
e.pause();assert(!e.act("pulse_check","",{tool:"pulse",source:"screen-contact"}).ok);const t=e.snapshot().t;e.step(60);assert.equal(e.snapshot().t,t);
const declining=run("respiratory-5"),events=createEventEngine();let deterioration=false;
for(let i=0;i<300;i++){declining.step(1);const s=declining.snapshot(),frame=events.update(s,declining.vitals(),"guided",0);if(frame.alert?.kind==="deterioration")deterioration=true}
assert(deterioration);
const history=run("trauma-2");for(const q of ["Qué sentís","Tenés alergias","Qué medicación tomás","Qué antecedentes tenés","Cuándo fue tu última comida","Qué te pasó"]){const r=patientReply(q,history.snapshot(),history.vitals());history.recordDialogue("patient",r.topic,q,r.text)}assert.equal(pathwayEvidence(history.snapshot()).sample.filter(x=>x.recorded).length,6);
console.log("D2: 50 full synthetic courses, 10 profiles, pathway, contact-only recording, bounded support, clock, history and deterioration passed");
