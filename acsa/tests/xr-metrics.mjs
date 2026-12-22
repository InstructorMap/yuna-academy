import assert from "node:assert/strict";
import {makeMetrics} from "../assets/xr-metrics.mjs";
const calls=[],log=makeMetrics({rpc:async(n,p)=>{calls.push(p);return {error:null}}});
await log("scene",456.1);await log("scene",10);await log("private");await log("interface",Infinity);
assert.deepEqual(calls,[{kind:"scene",elapsed:456}]);
assert.equal(await makeMetrics({rpc:()=>{throw Error()}})("runtime"),false);
console.log("PASS aggregate metrics")
