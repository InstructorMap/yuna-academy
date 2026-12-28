import test from 'node:test';
import assert from 'node:assert/strict';
import {smoothPinch,withinTarget} from '../../../acsa/assets/bedside-tools.mjs';
import {facialPose} from '../../../acsa/assets/daniel-face.mjs';
import {canConfirmContact} from '../../../acsa/assets/clinical-interaction.mjs';
test('guided contact requires a valid hit',()=>{
 assert.ok(withinTarget(3,4,5));assert.ok(!withinTarget(3,5,5));assert.ok(!withinTarget(NaN,0,30))
});
test('pinch resets after tracking loss and filters fine motion',()=>{
 const p={distanceToSquared:()=>.0001,lerp:(n,f)=>f},next={};
 assert.equal(smoothPinch(p,next,250),next);
 assert.ok(smoothPinch(p,next,16)>.3&&smoothPinch(p,next,16)<.5)
});
test('paused or connected equipment cannot be applied',()=>{
 for(const [id,key] of [['mask','oxygen'],['screen','monitor']]){
 const s={phase:'running',clinical:{},equipment:{}};
 assert.ok(canConfirmContact(s,id,true,true));
 assert.ok(!canConfirmContact({...s,phase:'paused'},id,true,true));
 s.equipment[key]=true;assert.ok(!canConfirmContact(s,id,true,true));
 }
});
test('cue respects reduced motion and unresponsive state',()=>{
 assert.ok(facialPose({cue:.9}).gaze<0);
 assert.equal(facialPose({cue:.9,reduced:true}).gaze,0);
 assert.deepEqual(facialPose({cue:.9,unresponsive:true,speaking:true}),{lid:1,brow:0,jaw:0,gaze:0});
});
