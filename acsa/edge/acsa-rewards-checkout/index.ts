// ACSA Rewards delivery 1. Separate route; existing tariff checkout is untouched.
// No live checkout can be created unless the database Rewards checkout gate is enabled.
const base = Deno.env.get("SUPABASE_URL") || "";
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const live = "https://udvpgthitdxtkicenits.supabase.co/functions/v1/payhub-acsa-live";
const allowed = new Set(["https://acsaedu.com.ar","https://www.acsaedu.com.ar","https://instructormap.github.io","https://yuna-academy.vercel.app","https://acsa-academy.vercel.app"]);
const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const course = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9-]{1,80}$/.test(v);
async function db(path: string, method = "GET", body?: unknown, bearer = "Bearer " + service, prefer?: string) {
  const response = await fetch(base + path, {
    method, headers: {apikey: service, Authorization: bearer, "Content-Type":"application/json", ...(prefer ? {Prefer:prefer}: {})},
    ...(body === undefined ? {} : {body:JSON.stringify(body)}), redirect:"error", signal:AbortSignal.timeout(12000)
  });
  if (!response.ok) throw Error("db_" + response.status);
  return response.json();
}
const rpc = (name: string, body: unknown) => db("/rest/v1/rpc/" + name, "POST", body);
async function bridge(body: unknown) {
  const raw = JSON.stringify(body), t = String(Date.now());
  const sig = await rpc("acsa_payhub_bridge_mac", {p_payload:"acsa-to-payhub\n" + t + "\n" + raw});
  if (typeof sig !== "string" || !/^[a-f0-9]{64}$/.test(sig)) throw Error("bridge_signature");
  const r = await fetch(live, {method:"POST",headers:{"Content-Type":"application/json","x-acsa-time":t,"x-acsa-signature":sig},body:raw,redirect:"error",signal:AbortSignal.timeout(45000)});
  if (!r.ok) throw Error("hub_" + r.status);
  return r.json();
}
function checkoutURL(value: unknown) {
  if (typeof value !== "string") throw Error("checkout");
  const u = new URL(value);
  if (u.protocol !== "https:" || u.username || u.password || !["www.mercadopago.com.ar","mercadopago.com.ar","www.mercadopago.com","mercadopago.com"].includes(u.hostname)) throw Error("checkout");
  return u.href;
}
async function bindCheckout(o: any) {
  if (!uuid(o?.id) || !Number.isSafeInteger(o.amount_cents) || o.amount_cents <= 0) throw Error("order");
  const d = await bridge({action:"create",kind:"tariff",order_id:o.id,amount_cents:o.amount_cents,installments:1,expires_at:o.expires_at});
  if (d.order_id !== o.id || typeof d.collector_id !== "string" || !/^\d+$/.test(d.collector_id) || typeof d.preference_id !== "string") throw Error("preference");
  const href = checkoutURL(d.checkout_url);
  if (o.reuse) {
    if (o.collector_id !== d.collector_id || o.preference_id !== d.preference_id || checkoutURL(o.checkout_url) !== href) throw Error("reuse_mismatch");
  } else {
    const rows = await db("/rest/v1/acsa_tariff_orders?id=eq."+o.id+"&status=eq.creating","PATCH",{status:"checkout",collector_id:d.collector_id,preference_id:d.preference_id,checkout_url:href},"Bearer "+service,"return=representation");
    if (!Array.isArray(rows) || rows.length !== 1) throw Error("binding");
  }
  return {order_id:o.id,checkout_url:href,amount_cents:o.amount_cents};
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (origin && !allowed.has(origin)) return new Response(null,{status:403,headers:{"Cache-Control":"no-store","Vary":"Origin"}});
  const headers = {"Access-Control-Allow-Origin":origin || "https://acsaedu.com.ar","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin","Cache-Control":"no-store","Content-Type":"application/json"};
  const answer = (body: unknown,status=200) => new Response(JSON.stringify(body),{status,headers});
  if (req.method==="OPTIONS") return new Response(null,{headers});
  if (req.method!=="POST") return answer({error:"method"},405);
  const bearer=req.headers.get("authorization");
  if (!bearer?.startsWith("Bearer ")) return answer({error:"auth_required"},401);
  let user:any;
  try {user=await db("/auth/v1/user","GET",undefined,bearer)} catch {return answer({error:"auth_required"},401)}
  if (!uuid(user?.id) || !user.email_confirmed_at || user.is_anonymous) return answer({error:"auth_required"},401);
  let b:any; try {b=await req.json()} catch {return answer({error:"invalid_body"},400)}
  let o:any=null;
  try {
    switch(b?.action) {
      case "snapshot": return answer(await rpc("acsa_rewards_snapshot",{p_actor:user.id}));
      case "progress": return answer(await rpc("acsa_rewards_progress",{p_actor:user.id}));
      case "flex_preview":
        if (!course(b.course_id)) return answer({error:"invalid_course"},400);
        return answer(await rpc("acsa_rewards_flex_preview",{p_course:b.course_id}));
      case "claim":
        if (!uuid(b.code) || !course(b.course_id) || typeof b.terms_version!=="string" || b.confirmation!=="ACEPTO REGLAS REWARDS") return answer({error:"invalid_claim"},400);
        return answer({status:await rpc("acsa_rewards_claim",{p_actor:user.id,p_code:b.code,p_course:b.course_id,p_terms:b.terms_version})});
      case "treasury":
      case "ops_status":
      case "budget_approve":
      case "goal_grant":
      case "ops_auto": {
        const admins=await db("/rest/v1/acsa_admins?select=user_id&user_id=eq."+user.id);
        if (!Array.isArray(admins)||admins.length!==1) return answer({error:"forbidden"},403);
        if (b.action==="treasury") return answer(await rpc("acsa_rewards_metrics",{}));
        if (b.action==="ops_status") return answer(await rpc("acsa_rewards_ops_status",{}));
        if (b.action==="budget_approve") {
          if (!Number.isSafeInteger(b.net_cents)||b.net_cents<0||!Number.isSafeInteger(b.budget_cents)||b.budget_cents<0||typeof b.note!=="string"||b.note.trim().length<1||b.note.length>500||b.confirmation!=="AUTORIZO PRESUPUESTO REWARDS") return answer({error:"invalid_budget"},400);
          return answer(await rpc("acsa_rewards_approve_budget",{p_actor:user.id,p_net:b.net_cents,p_approved:b.budget_cents,p_note:b.note}));
        }
        if (b.action==="goal_grant") {
          if (!uuid(b.student_id)||typeof b.goal!=="string"||!["first-qualified","three-referred","five-referred","ten-referred"].includes(b.goal)||b.confirmation!=="AUTORIZO RECOMPENSA") return answer({error:"invalid_goal"},400);
          return answer({status:await rpc("acsa_rewards_grant_goal",{p_admin:user.id,p_actor:b.student_id,p_goal:b.goal})});
        }
        if (typeof b.enabled!=="boolean"||b.confirmation!=="CONFIRMO AUTOMATIZACION REWARDS") return answer({error:"invalid_control"},400);
        return answer(await rpc("acsa_rewards_ops_set_auto",{p_actor:user.id,p_enabled:b.enabled}));
      }
      case "checkout": {
        if (!uuid(b.charge_id)||!uuid(b.request_key)||!Number.isSafeInteger(b.credit_cents)||b.credit_cents<=0||b.confirmation!=="ACEPTO PAGO CON REWARDS") return answer({error:"invalid_checkout"},400);
        const snap=await rpc("acsa_rewards_snapshot",{p_actor:user.id});
        if (snap?.checkout_enabled!==true) return answer({error:"rewards_checkout_disabled"},409);
        const diagnostics=await bridge({action:"diagnostic"});
        if (diagnostics.checkoutReady!==true) return answer({error:"payments_not_ready"},503);
        o=await rpc("acsa_rewards_checkout_start",{p_actor:user.id,p_charge:b.charge_id,p_credit:b.credit_cents,p_key:b.request_key});
        return answer(await bindCheckout(o));
      }
      default: return answer({error:"invalid_action"},400);
    }
  } catch {
    if (o&&!o.reuse&&uuid(o.id)) {
      // Preserve reservation for review, never release funds on uncertain provider status.
      await db("/rest/v1/acsa_tariff_orders?id=eq."+o.id+"&status=eq.creating","PATCH",{status:"review"},"Bearer "+service,"return=representation").catch(()=>{});
    }
    return answer({error:"rewards_unavailable_or_review"},409);
  }
});
