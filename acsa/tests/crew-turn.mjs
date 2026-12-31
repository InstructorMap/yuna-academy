import test from "node:test";
import assert from "node:assert/strict";
import {createCrew,drawCase} from "../assets/crew-turn.mjs";
import {newScene} from "../assets/scene-brief.mjs";
import {createEngine} from "../assets/sim-engine.mjs";
import {PRACTICE_CASES} from "../assets/clinical-cases.mjs";
function run(){
 const e=createEngine(),speech=[];let t=0;
 e.start(newScene().result);
 const c=createCrew({snapshot:e.snapshot,execute:idOrAction,record:x=>e.act("scene_note",x).ok,
 notify:()=>{},speak:(m,a)=>speech.push([m,a]),now:()=>t});
 function idOrAction(id,meta){return e.act(id,"",meta)}
 return {e,speech,reset:c.reset,expire:()=>t+=95000,send:q=>c.handle(q,{source:"voice",isCurrent:()=>true})};
}
test("despacho sin consigna ni diagnóstico y sin repetir",()=>{
 for(const c of PRACTICE_CASES){
  const scene=newScene(c);
  assert.ok(!JSON.stringify(scene).includes(c.title));
  assert.notEqual(scene.info.brief,c.brief);
  assert.notEqual(drawCase(PRACTICE_CASES,c.id),c.id);
 }
});
test("observación libre y comunicación",async()=>{
 const {send,e,speech}=run();
 await send("En la escena observo un auto");
 assert.equal(e.snapshot().scene.risk,"un auto");
 await send("Sofía, tomale la presión");
 assert.equal(speech.at(-1)[1],"sophia");
 await send("Apollo, tomá el pulso radial");
 assert.deepEqual(e.snapshot().events.slice(-2).map(x=>x.action),["crew_pressure","crew_pulse"]);
 await send("Central, solicitá otra unidad");
 assert.equal(e.snapshot().events.at(-1).action,"recursos");
});
for(const tool of ["torniquete","vendaje israelí","compresión directa"])test(tool,async()=>{
 const {send,e}=run();
 await send("Apolo, controlá la hemorragia con "+tool);
 await send("En la pierna describo ajuste, venda y presión. Verifico el efecto.");
 assert.ok(e.snapshot().bleeding);
 await send("Confirmar");
 assert.equal(e.snapshot().bleeding,true);e.step(12);assert.equal(e.snapshot().bleeding,false);
 assert.ok(e.snapshot().events.at(-1).detail.includes(tool));
});
for(const action of ["cancelar","expirar","reiniciar"])test(action,async()=>{
 const {send,e,reset,expire}=run();
 await send("controlá con torniquete");
 await send("descripción ficticia de prueba");
 if(action==="cancelar")await send("Cancelar");
 if(action==="expirar")expire();
 if(action==="reiniciar")reset();
 await send("Confirmar");assert.ok(e.snapshot().bleeding);
});
test("preguntas, negaciones y pausas",async()=>{
 const {send,e}=run();
 for(const q of ["¿Aplico un torniquete?","No controles con torniquete","¿Dónde te duele?"])assert.equal(await send(q),false);
 e.pause();assert.equal(await send("controlá con torniquete"),false);
 assert.ok(e.snapshot().bleeding);
});
test("una intervención intermedia invalida la orden",async()=>{
 const {send,e}=run();
 await send("Controlá con torniquete");
 await send("Descripción de la técnica");
 e.act("reevaluar");await send("Confirmo");
 assert.ok(e.snapshot().bleeding);
});
test("concurrencia, pausa y persistencia del sangrado",async()=>{
 const {send,e}=run();
 await send("Apollo, controlá con torniquete");await send("En el brazo lo ajusto");await send("confirmar");
 await send("Sofía, tomá la presión");
 assert.equal(Object.keys(e.snapshot().tasks).length,2);
 e.pause();e.step(12);assert.equal(e.snapshot().t,0);e.start();
 e.step(13);assert.ok(e.snapshot().bleeding);assert.match(e.snapshot().attempts[0].outcome,/persiste/);
});
test("trayectorias sintéticas y revisión",async()=>{
 const {reportLines}=await import("../assets/crew-practice.mjs");
 const pair=["texto libre sin evidencia","pierna ajuste verifico"].map(description=>{
 const e=createEngine(PRACTICE_CASES[0]);e.start();e.step(30);
 e.act("control","",{source:"voice-plan",tool:"torniquete",description});
 e.step(60);e.step(60);e.act("reevaluar");e.finish();return e.snapshot()});
 assert.ok(pair[0].sbp<pair[1].sbp);
 assert.match(reportLines(pair[1]).join(" "),/contenido/);
});
test("registro por pasos sin ejecución anticipada",async()=>{
 const {send,e}=run();
 for(const q of ["controlá con vendaje israelí","paso a paso","pierna","describo la venda","verifico el resultado"])await send(q);
 assert.equal(e.snapshot().attempts.length,0);
 await send("sí");
 assert.equal(e.snapshot().attempts[0].description,"pierna. describo la venda. verifico el resultado");
});
test("La transferencia conserva el resultado y la reevaluación posterior",async()=>{
 const {send,e}=run();
 await send("Apollo, controlá hemorragia con torniquete");
 await send("En la pierna describo el ajuste y verifico");await send("ok");
 assert.equal(e.snapshot().attempts.length,1);
 assert.equal(e.act("control").ok,false);
 e.act("reevaluar");e.step(12);e.act("handover");
 const {reportLines}=await import("../assets/crew-practice.mjs");
 assert.match(reportLines(e.snapshot()).join(" "),/pendiente/);
 assert(e.snapshot().clinical.handover.interventions.some(x=>x.action==="crew_result"));
 e.act("reevaluar");assert.match(reportLines(e.snapshot()).join(" "),/registrada/);
});
test("Cancelar el caso interrumpe tareas sin inventar resultados",async()=>{
 const {send,e}=run();
 await send("Sofía, controlá el sangrado con compresión directa");
 await send("Describo presión en la pierna");await send("de acuerdo");e.finish();
 assert.match(e.snapshot().attempts[0].outcome,/interrumpida/);assert.equal(e.snapshot().bleeding,true);
 assert.deepEqual(e.snapshot().tasks,{});
});
test("Orden vencida y caso sin sangrado",async()=>{
 const {send,e,expire,speech}=run();
 await send("Controlá con torniquete");expire();await send("paso a paso");assert.match(speech.at(-1)[0],/venció/);
 e.act("control");await send("Controlá con torniquete");assert.match(speech.at(-1)[0],/No hay sangrado/);
 assert.equal(e.snapshot().attempts.length,0);
});
