import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import vm from "node:vm";
const source=readFileSync(new URL("../edge/acsa-tariff-checkout/index.ts",import.meta.url),"utf8");
let handler,admin=true,hubOK=true,ready=true;const calls=[],id="11111111-1111-4111-8111-111111111111";
const env={SUPABASE_URL:"https://db.example.invalid",SUPABASE_SERVICE_ROLE_KEY:"fixture-local-service"};
const fetch=async(url,o)=>{
 calls.push({url,method:o.method,headers:o.headers});if(url.endsWith("/auth/v1/user"))return Response.json({id,email_confirmed_at:"fixture",is_anonymous:false});
 if(url.includes("/acsa_admins?"))return Response.json(admin?[{user_id:id}]:[]);
 if(url.endsWith("/rpc/acsa_payhub_bridge_mac")){assert.equal(o.headers.Authorization,"Bearer fixture-local-service");assert.match(JSON.parse(o.body).p_payload,/^acsa-to-payhub\n\d+\n/);return Response.json("a".repeat(64));}
 if(url==="https://udvpgthitdxtkicenits.supabase.co/functions/v1/payhub-acsa-live"){assert.equal(o.headers.Authorization,undefined);assert.equal(o.headers.apikey,undefined);assert.equal(o.headers["x-acsa-signature"],"a".repeat(64));assert.deepEqual(JSON.parse(o.body),{action:"diagnostic"});return hubOK?Response.json({provider:"asari-payhub",configured:true,webhook:true,apiReachable:true,collectorConfigured:true,collectorMatches:true,checkoutReady:ready}):new Response(null,{status:503})}
 throw Error("unexpected network "+url)
};
vm.runInNewContext(stripTypeScriptTypes(source,{mode:"strip"}),{Deno:{env:{get:k=>env[k]},serve:f=>handler=f},fetch,Request,Response,AbortSignal});
const req=(body,auth=true)=>new Request("https://example.invalid",{method:"POST",headers:auth?{authorization:"Bearer fixture-user"}:{},body:JSON.stringify(body)});
assert.equal((await handler(req({action:"diagnostic"},false))).status,401);
admin=false;assert.equal((await handler(req({action:"diagnostic"}))).status,403);admin=true;
let d=await(await handler(req({action:"diagnostic"}))).json();assert.equal(d.provider,"asari-payhub");assert.equal(d.apiReachable,true);assert.equal(d.collectorMatches,true);assert.equal(d.checkoutReady,true);assert.equal(d.releaseApproved,true);
hubOK=false;assert.equal((await handler(req({action:"diagnostic"}))).status,503);hubOK=true;
const before=calls.filter(c=>c.method==="POST").length;
for(const action of ["checkout","create_contract","mixed_checkout","create_preference"]){const r=await handler(req({action}));assert.equal(r.status,400)}
assert.equal(calls.filter(c=>c.method==="POST").length,before);
ready=false;const denied=await handler(req({action:"checkout",charge_id:id,confirmation:"CONTINUAR A MERCADO PAGO"}));assert.equal(denied.status,503);assert.equal((await denied.json()).error,"payments_not_ready");
assert.ok(!calls.some(c=>/begin_order|create_contract/.test(c.url)));
assert.ok(!source.includes("api.mercadopago.com")&&!source.includes("ACSA_MP_ACCESS_TOKEN"));
console.log("ACSA PayHub: signed diagnostic bridge, no key forwarding, invalid checkout rejection and fail closed when provider unavailable");
