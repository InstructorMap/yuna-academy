import {KIT} from "../assets/field-kit.mjs";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as hands from "../assets/hand-input.mjs";
import * as clinical from "../assets/clinical-interaction.mjs";
import vm from "node:vm";
// Exercise the shipped handlers with synthetic projection, without requesting sensors.
const code=readFileSync(new URL("../assets/field-room.mjs",import.meta.url),"utf8").replace(/^import .*$/gm,"").replace("export function","function");
const events={},noop=()=>{},dom={addEventListener:(k,fn)=>events[k]=fn,createElement:()=>({getContext:noop}),querySelector:()=>null};
const create=vm.runInNewContext(code+"\ncreateFieldRoom",{KIT,...hands,...clinical,document:dom,window:dom});
class V{
 constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z})}
 clone(){return new V(this.x,this.y,this.z)}
 copy(v){return Object.assign(this,v)}
 add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this}
 sub(v){return this.add(new V(-v.x,-v.y,-v.z))}
 distanceTo(v){return Math.hypot(this.x-v.x,this.y-v.y,this.z-v.z)}
}
class Ray{
 constructor(){this.ray={intersectPlane:()=>new V(this.x,1,0)}}
 setFromCamera(v){this.x=v.x}
 intersectObject(){return this.x===0?[{}]:[]}
}
const obj=x=>({visible:true,position:new V(x,1,0),getWorldPosition(){return this.position.clone()}});
const gauze=obj(-.6),bag=obj(-.8),leg=obj(0),controls={},state={phase:"running",bleeding:true};
let n=0,ok=true;
const room=create({T:{Vector2:V,Vector3:V,Plane:class{setFromNormalAndCoplanarPoint(){}},Raycaster:Ray},host:{append:noop},renderer:{domElement:{...dom,getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})}},camera:{getWorldDirection:noop,updateMatrixWorld:noop},controls,scene:{updateMatrixWorld:noop},markers:{gauze,bag,leg,head:leg,chest:leg},portable:{gauze:[gauze],bag:[bag],radio:[obj(-1)],defib:[obj(-1)]},props:{gauze},snapshotTool:id=>[{o:id==="bag"?bag:gauze}],moveTool:([i],d)=>i.o.position.copy(i.local).add(d),highlight:noop,getState:()=>state,xr:()=>false,change:noop,notice:noop,onXRAction(){n++;return {ok,detail:"test"}}});
const send=(type,x=50)=>events[type]({pointerId:1,isPrimary:true,clientX:x,clientY:50,preventDefault:noop,stopImmediatePropagation:noop});
function take(id="gauze"){assert.ok(room.choose(id).ok);send("pointerdown")}
function restored(){assert.equal(room.state.contact,null);assert.equal(room.state.holding,null);assert.equal(gauze.position.x,-.6);assert.equal(controls.enabled,true)}
for(let i=0;i<100;i++){
 take();send("pointerup");assert.equal(room.state.contact,"gauze");room.cancel();restored()
}
for(const type of ["pointercancel","lostpointercapture","blur"]){take();send(type);restored()}
take();send("pointerup",120);restored();
take("bag");send("pointerup");assert.equal(bag.position.x,-.8);
take();send("pointerup");state.phase="paused";room.sync(state);restored();state.phase="running";
take();send("pointerup");state.bleeding=false;room.confirm();restored();assert.equal(n,0);state.bleeding=true;
ok=false;take();send("pointerup");room.confirm();restored();
ok=true;take();send("pointerup");room.confirm();room.confirm();assert.equal(n,2);assert.equal(gauze.position.x,0);
console.log("PASS 100 reversible contacts, interruptions, collision, pause, rejection and single confirmation");
let holds=0,cancels=0,releases=0;
const pin=hands.pinchInput(()=>holds++,noop,()=>releases++,()=>cancels++);
const sample=(ratio,t)=>pin.track([{side:"right",points:Array(42).fill(.5),ratio}],t);
for(let i=0;i<100;i++){
 const t=i*100;
 sample(.6,t);sample(.2,t+20);sample(.2,t+40);assert.equal(pin.holding,true);
 if(i%2)pin.track([],t+60);else sample(.6,t+60);
 assert.equal(pin.holding,false);
}
assert.deepEqual([holds,cancels,releases],[100,50,50]);
console.log("PASS 100 synthetic pinches, 50 lost hands, 50 releases");
sample(.6,10000);sample(.2,10020);sample(.2,10040);sample(.6,11000);
assert.equal(cancels,51);assert.equal(releases,50);
import {buildKit} from "../assets/field-kit.mjs";
assert.equal(Object.keys(KIT).length,7);
for(const id of Object.keys(KIT)){
 let parts=0;
 const primitive=()=>{parts++;return {scale:{},rotation:{}}};
 buildKit(id,{},primitive,primitive,()=>({}));
 assert.ok(parts>=3);
 assert.equal(clinical.eligibleContact(id,leg.position,leg.position),!!clinical.contactZone(id));
 assert(!clinical.canConfirmContact({phase:"running",bleeding:true},id,true,true));
 assert.ok(hands.boundedDrop(new V(...KIT[id].position),true))
}
console.log("PASS seven training props, placement bounds and state-gated contact")
