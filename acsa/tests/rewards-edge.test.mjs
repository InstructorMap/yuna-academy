import assert from 'node:assert/strict';
import {test} from 'node:test';
let handler;
const actor="11111111-1111-4111-8111-111111111111";
const fake="22222222-2222-4222-8222-222222222222";
globalThis.Deno={env:{get:key=>key==="SUPABASE_URL"?"https://db.invalid":"mock-service"},serve:h=>handler=h};
let calls=[],auth=true,admin=false;
globalThis.fetch=async (url,options={})=>{
  const u=new URL(url);const body=options.body?JSON.parse(options.body):null;calls.push({url:u.href,body});
  if(u.hostname!=="db.invalid") throw Error("External request in mock test");
  if(u.pathname==="/auth/v1/user")return Response.json(auth?{id:actor,email_confirmed_at:"2026-12-16",is_anonymous:false}:{error:"no"},{status:auth?200:401});
  if(u.pathname.endsWith("/acsa_rewards_snapshot"))return Response.json({checkout_enabled:false,available_cents:0,actor:body.p_actor});
  if(u.pathname.endsWith("/acsa_rewards_progress"))return Response.json({paid:0,attributed:0,level:"member",actor:body.p_actor});
  if(u.pathname.endsWith("/acsa_rewards_flex_preview"))return Response.json({checkout_enabled:false,mode:"flexible"});
  if(u.pathname.endsWith("/acsa_admins"))return Response.json(admin?[{user_id:actor}]:[]);
  if(u.pathname.endsWith("/acsa_rewards_ops_status"))return Response.json({scheduled:true,last_run:null});
  if(u.pathname.endsWith("/acsa_rewards_approve_budget"))return Response.json({approved_cents:body.p_approved,actor:body.p_actor});
  if(u.pathname.endsWith("/acsa_rewards_ops_set_auto"))return Response.json({automatic_goals:body.p_enabled,actor:body.p_actor});
  if(u.pathname.endsWith("/acsa_rewards_grant_goal"))return Response.json("available");
  if(u.pathname.endsWith("/acsa_rewards_metrics"))return Response.json({issued_cents:0,checkout_enabled:false});
  throw Error("Unexpected call "+u.pathname);
};
await import("../edge/acsa-rewards-checkout/index.ts");
const req=(body,opts={})=>new Request("https://edge.invalid",{method:"POST",headers:{origin:"https://acsaedu.com.ar",authorization:"Bearer mock","Content-Type":"application/json",...opts},body:JSON.stringify(body)});
test("rejects unknown origin before auth",async()=>{calls=[];const r=await handler(req({action:"snapshot"},{origin:"https://unknown.invalid"}));assert.equal(r.status,403);assert.equal(calls.length,0)});
test("rejects missing credential",async()=>{calls=[];const r=await handler(req({action:"snapshot"},{authorization:""}));assert.equal(r.status,401);assert.equal(calls.length,0)});
test("rejects invalid credential",async()=>{auth=false;const r=await handler(req({action:"snapshot"}));assert.equal(r.status,401);auth=true});
test("uses verified actor and ignores forged actor",async()=>{calls=[];const r=await handler(req({action:"snapshot",p_actor:fake}));assert.equal(r.status,200);assert.equal((await r.json()).actor,actor);assert.equal(calls[1].body.p_actor,actor)});
test("checkout disabled before creation or PayHub access",async()=>{calls=[];const r=await handler(req({action:"checkout",charge_id:fake,request_key:fake,credit_cents:1000000,confirmation:"ACEPTO PAGO CON REWARDS"}));assert.equal(r.status,409);assert.equal((await r.json()).error,"rewards_checkout_disabled");assert.equal(calls.length,2)});
test("flexible preview read only",async()=>{calls=[];const r=await handler(req({action:"flex_preview",course_id:"paramedico"}));assert.equal(r.status,200);assert.equal((await r.json()).checkout_enabled,false);assert.equal(calls.length,2)});
test("claim requires affirmative confirmation",async()=>{calls=[];const r=await handler(req({action:"claim",code:fake,course_id:"paramedico",terms_version:"rewards-pilot-v1"}));assert.equal(r.status,400);assert.equal(calls.length,1)});
test("treasury restricted to current admin",async()=>{admin=false;const r=await handler(req({action:"treasury"}));assert.equal(r.status,403);admin=true;const ok=await handler(req({action:"treasury"}));assert.equal(ok.status,200);assert.equal((await ok.json()).issued_cents,0)});

test("progress cannot select a foreign user",async()=>{calls=[];const r=await handler(req({action:"progress",p_actor:fake}));assert.equal(r.status,200);assert.equal((await r.json()).actor,actor);assert.equal(calls[1].body.p_actor,actor)});

test("operations are admin-only and budget requires explicit authorization",async()=>{admin=false;calls=[];assert.equal((await handler(req({action:"ops_status"}))).status,403);assert.equal(calls.length,2);admin=true;const r=await handler(req({action:"budget_approve",net_cents:10000,budget_cents:500,note:"fixture"}));assert.equal(r.status,400);assert.equal((await handler(req({action:"ops_status"}))).status,200);});
test("budget binds verified admin and ignores forged actor",async()=>{admin=true;calls=[];const r=await handler(req({action:"budget_approve",net_cents:10000,budget_cents:500,note:"fixture",p_actor:fake,confirmation:"AUTORIZO PRESUPUESTO REWARDS"}));assert.equal(r.status,200);assert.equal((await r.json()).actor,actor);assert.equal(calls.at(-1).body.p_actor,actor);});
test("goal and auto require explicit confirmation",async()=>{admin=true;assert.equal((await handler(req({action:"goal_grant",student_id:fake,goal:"three-referred"}))).status,400);assert.equal((await handler(req({action:"ops_auto",enabled:true}))).status,400);const r=await handler(req({action:"ops_auto",enabled:false,p_actor:fake,confirmation:"CONFIRMO AUTOMATIZACION REWARDS"}));assert.equal(r.status,200);assert.equal((await r.json()).actor,actor);});
