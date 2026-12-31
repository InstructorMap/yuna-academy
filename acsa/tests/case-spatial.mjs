import * as T from '../assets/vendor/three-r186/build/three.module.js';
import {createFieldRoom} from '../assets/field-room.mjs';
import assert from 'node:assert/strict';
import {stationPose} from '../assets/clinical-environments.mjs';
let callbacks={},send,opened=0,shut=0,actions=[],messages=[],chosen=[],now=0;
const ctx=new Proxy({},{get:()=>()=>{}});
const base=()=>({addEventListener(e,cb){callbacks[e]=cb},removeEventListener(){},getContext:()=>ctx,append(){},classList:{add(){},remove(){},toggle(){}},getBoundingClientRect:()=>({left:0,top:0,width:400,height:560}),remove(){}});
global.document={...base(),createElement:base,documentElement:base()};
const mock={addListener:async(_,cb)=>{send=cb;return {remove:async()=>{}}},startClinical:async()=>{opened++},stopClinical:async()=>{shut++},viewport:async()=>{},place:async()=>{}};
global.window={...base(),Capacitor:{Plugins:{AcsaNativeXR:mock}}};global.innerWidth=400;global.cancelAnimationFrame=()=>{};
const canvas={...base(),clientHeight:560,clientWidth:400,setPointerCapture(){}},scene=new T.Scene(),camera=new T.PerspectiveCamera(70,400/560,.03,50);
const view=()=>{camera.position.set(0,1.8,2.5);camera.lookAt(0,.75,0);camera.updateMatrixWorld(true)};
view();
const arRoot=new T.Group(),markers={},pickers=[],portable={},props={};
scene.add(arRoot);
const locations={head:[0,1,-.65],leg:[.23,1,.66],chest:[0,1,-.2],arm:[-.22,.9,-.15],hand:[.22,.89,.10],bag:[-.75,.7,-.2],radio:[-.76,.7,.35],defib:[.75,.7,-.35]};
for(const [k,p] of Object.entries(locations)){
 const o=new T.Group();o.position.set(...p);scene.add(o);
 const m=new T.Mesh(new T.SphereGeometry(.12));m.position.set(...p);m.userData.zone=k;scene.add(m);markers[k]=m;pickers.push(m);
 if(['radio','bag','defib'].includes(k))portable[k]=[o,m]
}
for(const k of ["gauze","tourniquet","bandage","pulse","cuff","bvm"]){
 const o=new T.Group(),m=new T.Mesh(new T.SphereGeometry(.09));m.userData.zone=k;
 o.add(m);o.visible=false;arRoot.add(o);markers[k]=m;props[k]=o;portable[k]=[o]
}
const controls={enabled:true},moved=new Map();
const game={phase:"running",bleeding:true};
const world=o=>o.getWorldPosition(new T.Vector3());
const field=createFieldRoom({T,host:base(),renderer:{domElement:canvas,setClearColor(){}},camera,controls,scene,arRoot,enter(){for(const k of ['bag','radio','defib'])for(const o of portable[k])arRoot.add(o)},leave(){for(const k of ['bag','radio','defib'])for(const o of portable[k])scene.add(o)},markers,portable,pickers,props,snapshotTool:id=>portable[id].map(o=>({o,world:world(o)})),moveTool:(items,d)=>{for(const a of items){if(!moved.has(a.o))moved.set(a.o,a.o.position.clone());a.o.position.copy(a.o.parent.worldToLocal(a.world.clone().add(d))) }},restoreMoved(){for(const [o,p] of moved)o.position.copy(p);moved.clear()},highlight(){},onSelect:id=>chosen.push(id),onXRAction:(id,meta)=>{actions.push([id,meta]);return {ok:true,detail:"OK"}},getState:()=>game,view,station:i=>stationPose("hospital",i),xr:()=>false,immersive:async()=>false,stopXR:()=>{},change(){},notice:s=>messages.push(s)});
const point=id=>{scene.updateMatrixWorld(true);const q=world(markers[id]).project(camera);return [(q.x+1)*200,(1-q.y)*280]};
const pointer=(act,x,y)=>callbacks["pointer"+act]({isPrimary:true,pointerId:1,clientX:x,clientY:y,stopImmediatePropagation(){},preventDefault(){}});
for(let i=0;i<10;i++){
 const [x,y]=point('bag'),start=world(markers.bag),tx=x+(i%2?-19:19);
 pointer("down",x,y);assert.equal(field.state.holding,"bag");pointer("move",tx,y);pointer("up",tx,y);
 assert.equal(field.state.holding,null);assert(world(markers.bag).distanceTo(start)>.05);
}
assert.equal(actions.length,0);
field.choose("gauze");pointer("down",...point("leg"));pointer("up",...point("leg"));
assert.equal(field.state.contact,"gauze");assert.equal(actions.length,0);
field.confirm();field.confirm();assert.equal(actions.length,1);
field.choose("bandage");pointer("down",...point("leg"));pointer("up",...point("leg"));game.phase="paused";field.sync(game);field.confirm();assert.equal(actions.length,1);
game.phase="running";
const settled=world(props.gauze);
await field.start("360");assert(props.gauze.visible);assert(world(props.gauze).distanceTo(settled)<1e-5);assert.equal(field.state.contact,null);field.tick(1);assert.equal(controls.enabled,false);assert.equal(field.state.station,0);assert(field.stepStation(1));assert.equal(field.state.station,1);assert.deepEqual(camera.position.toArray(),stationPose("hospital",1).position);game.phase="paused";field.sync(game);assert(field.stepStation(-1));assert.equal(actions.length,1);assert.equal(field.state.station,0);game.phase="running";await field.start("3d");assert(!field.stepStation(1));assert.equal(controls.enabled,true);
await field.start("vr");assert(props.gauze.visible);assert(world(props.gauze).distanceTo(settled)<1e-5);
await field.start("native");assert.equal(opened,1);assert(field.holdClock);
const frame={tracked:true,anchored:true,surface:false,projection:camera.projectionMatrix.toArray(),view:camera.matrixWorldInverse.toArray(),anchor:new T.Matrix4().identity().toArray()};
send(frame);await new Promise(r=>setTimeout(r,260));send(frame);assert(!field.holdClock);
const obs=(ratio,dx=0)=>{const p=Array(42).fill(.5);p[8]=p[16]=where[0]/400+dx;p[9]=p[17]=where[1]/560;send({...frame,sample:now+=100,hands:[{points:p,ratio,side:"Left"}]})};
let where=point("radio"),original=world(markers.radio);
obs(.7);obs(.2);obs(.1);
assert.equal(field.state.holding,"radio");
obs(.14,.09);obs(.67,.09);
assert(world(markers.radio).distanceTo(original)>.04);
where=point("radio");original=world(markers.radio);obs(.7);obs(.2);obs(.12);obs(.10,.07);
send({tracked:false,anchored:true});assert(field.holdClock);assert.equal(field.state.holding,null);
assert(world(markers.radio).distanceTo(original)<1e-5);
assert.equal(actions.length,1);await field.start("3d");assert.equal(shut,1);assert(props.gauze.visible);
assert(world(props.gauze).distanceTo(settled)<1e-5);assert.equal(field.state.contact,null);
field.reset();assert.equal(props.gauze.visible,false);assert.equal(actions.length,1);
game.clinical={procedures:{}};game.equipment={};
for(const [tool,zone,action] of [["pulse","hand","pulse_check"],["cuff","arm","pressure_check"],["bvm","head","ventilate"]]){
 const before=actions.length;assert(field.choose(tool).ok);pointer("down",...point(zone));pointer("up",...point(zone));assert.equal(field.state.contact,tool);assert.equal(actions.length,before);field.confirm();field.confirm();assert.equal(actions.length,before+1);assert.equal(actions.at(-1)[0],action);field.reset()
}
let acceptCamera,released=false;
Object.defineProperty(globalThis.navigator,"mediaDevices",{value:{getUserMedia:()=>new Promise(r=>acceptCamera=r)},configurable:true});
const delayed=field.start("camera");
field.suspend();acceptCamera({getTracks:()=>[{stop(){released=true}}]});await delayed;
assert.equal(released,true);assert.equal(field.state.mode,"3d");field.dispose();
console.log("Three.js 186: 10 full drag/drop cycles; four synthetic contacts, double/paused rejection; 360 restore; synthetic native packets, gesture movement, rollback, cleanup passed");
