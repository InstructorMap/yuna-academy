import assert from "node:assert/strict";
import {probeGraphics,modeState,clockHold,timedStage} from "../assets/xr-health.mjs";
import {createEngine} from "../assets/sim-engine.mjs";
import {createXRClock} from "../assets/sim-clock.mjs";
for(let i=0;i<30;i++){
 const engine=createEngine();engine.start();
 const clock=createXRClock();
 for(let ms=0;ms<=10000;ms+=100) {const n=clock.tick(ms,true);if(n)engine.step(n)}
 assert.equal(engine.snapshot().t,10);
 engine.pause();engine.step(5);assert.equal(engine.snapshot().t,10);
 engine.start();engine.step(1);assert.equal(engine.snapshot().t,11);
 assert.equal(probeGraphics(()=>({getContext:()=>null})),false);
 assert.equal(probeGraphics(()=>({getContext:()=>({isContextLost:()=>false})})),true);
 for(const key of ['3d','360','ar','vr','gear'])assert.deepEqual(modeState(key,'3d',false,true,true,false,false),{pressed:false,disabled:true});
 assert.equal(modeState('vr','3d',true,false,true,false,false).disabled,true);
 assert.equal(modeState('3d','3d',true,false,true,false,false).pressed,true);
}
assert.equal(clockHold(false,false),"");
assert.ok(clockHold(true,false));assert.ok(clockHold(false,true));
let disposed=false,resolve;
await assert.rejects(timedStage(new Promise(r=>resolve=r),5),/agotado/);
resolve({dispose:()=>disposed=true});await Promise.resolve();assert.ok(disposed);
console.log('PASS 30 engine cycles, graphics state, pause, timeout and late disposal (no hardware)');
