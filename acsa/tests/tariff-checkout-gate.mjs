import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import vm from "node:vm";
const source=readFileSync(new URL("../edge/acsa-tariff-checkout/index.ts",import.meta.url),"utf8");
const code=stripTypeScriptTypes(source,{mode:"strip"});
let handler;const calls=[];
const env={SUPABASE_URL:"https://db.example.invalid",SUPABASE_SERVICE_ROLE_KEY:"fixture",ACSA_MP_ACCESS_TOKEN:"fixture",ACSA_MP_WEBHOOK_SECRET:"fixture",ACSA_MP_COLLECTOR_ID:"123",ACSA_TARIFF_LIVE_ENABLED:"true"};
const fetch=async(url,options)=>{calls.push([String(url),options?.method]);if(String(url).endsWith("/auth/v1/user"))return Response.json({id:"11111111-1111-4111-8111-111111111111",email_confirmed_at:"fixture",is_anonymous:false});if(String(url).includes("/rest/v1/acsa_admins?"))return Response.json([{user_id:"11111111-1111-4111-8111-111111111111"}]);if(String(url).endsWith("/users/me"))return Response.json({id:123});throw Error("unexpected network");};
vm.runInNewContext(code,{Deno:{env:{get:k=>env[k]},serve:f=>handler=f},fetch,Request,Response,URL,AbortSignal});
const req=(body,auth=true)=>new Request("https://example.invalid",{method:"POST",headers:auth?{Authorization:"Bearer fixture"}:{},body:JSON.stringify(body)});
assert.equal((await handler(req({action:"diagnostic"},false))).status,401);
const d=await (await handler(req({action:"diagnostic"}))).json();assert.equal(d.collectorMatches,true);assert.equal(d.releaseApproved,false);assert.equal(d.checkoutReady,false);
for(const action of ["checkout","contract"]){const r=await handler(req({action}));assert.equal(r.status,503);assert.equal((await r.json()).error,"tariff_checkout_disabled");}
assert(calls.every(([,method])=>method==="GET"));assert(!calls.some(([url])=>url.includes("/rpc/")||url.includes("/checkout/preferences")));
console.log("Tariff checkout: authenticated read-only diagnostic and release gate passed; no live payment test");