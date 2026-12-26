import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
const {PRACTICE_CASES}=await import("../assets/clinical-cases.mjs");
let handler,access=true,last;
const deno={env:{get:()=> "https://fixture.invalid"},serve:f=>handler=f};
async function fake(url,opts){
 if(url.endsWith("/user"))return Response.json({id:"00000000-0000-0000-0000-000000000003",email_confirmed_at:true});
 if(url.endsWith("_access"))return Response.json({director:access});
 last=[url.split("/").pop(),JSON.parse(opts.body)];return Response.json("fake-id")
}
new Function("Deno","fetch",stripTypeScriptTypes(readFileSync(new URL("../../supabase/functions/acsa-neural-training/index.ts",import.meta.url),"utf8")))(deno,fake);
async function run(scenario,origin="https://localhost",auth=true){
 last=null;
 return (await handler(new Request("https://fixture.invalid",{method:"POST",headers:{origin,...(auth?{authorization:"Bearer fixture"}:{})},body:JSON.stringify({action:"start",scenario,consent:true})}))).status
}
assert.equal(PRACTICE_CASES.length,50);
for(const c of PRACTICE_CASES){
 assert.equal(await run(c.id),200);assert.equal(last[0],"acsa_neural_start_xr");assert.equal(last[1].p_scenario,c.id)
}
assert.equal(await run(undefined,"https://acsaedu.com.ar"),200);assert.equal(last[0],"acsa_neural_start");
assert.equal(await run("fake"),400);assert(!last);
assert.equal(await run("respiratory-1","https://localhost.invalid"),403);assert(!last);
assert.equal(await run("respiratory-1","https://localhost",false),401);assert(!last);
access=false;assert.equal(await run("respiratory-1"),403);assert(!last);
console.log("PASS training handler, 50 library cases + original, invalid case, untrusted origin, missing auth, denied role")
const {reviewed}=await import('../assets/xr-replies.mjs');
const {createEngine}=await import('../assets/sim-engine.mjs');
let n=0;
for(const c of PRACTICE_CASES){
 const e=createEngine(c);e.start({confirmation:'ok'});
 for(const who of ['patient','apollo','sophia']){
 const db={rpc(name,args){assert.equal(args.p_agent,who==='patient'?'daniel':who);assert.equal(args.p_scenario,c.id);assert.equal(name,'acsa_xr_library_reviewed_reply');n++;return {abortSignal:async()=>({data:'Prueba revisada'})}}};
 assert.equal(await reviewed(db,who,'general','prueba','base',e.snapshot()),'Prueba revisada');
 }}
assert.equal(n,150);console.log('PASS',n,'Neuralab simulated RPC routing checks');
