import assert from "node:assert/strict";
import {daylight} from "../assets/cabin-finish.mjs";
for(let t=0;t<120000;t+=33){
 assert.equal(daylight(t,true),1);
 assert(Math.abs(daylight(t,false)-1)<=.146);
 assert(Math.abs(daylight(t,false)-daylight(t+33,false))<.006);
}
assert.notEqual(daylight(0,false),daylight(500,false));
console.log("Ambulance daylight bounded, gradual and stable with reduced motion");
