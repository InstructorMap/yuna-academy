// Runs solely against a disposable PostgreSQL service. No real payment or student records.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
assert.equal(process.env.GDA_ISOLATED_FIXTURE,"1","Dedicated fixture workflow only");
const root=new URL("../../database/",import.meta.url);
function actualFunction(file,name){const s=readFileSync(new URL(file,root),"utf8");const start=s.indexOf("create function public."+name+"(");assert.ok(start>=0,name+" missing");const end=s.indexOf("$$;",start);assert.ok(end>start);return s.slice(start,end+3)}
const finance=actualFunction("acsa-gda-verified-issue-dossier-v1.sql","acsa_gda_finance_confirmed");
const evidence=actualFunction("acsa-gda-transactional-issue-v1.sql","acsa_gda_payment_evidence");
const migration=readFileSync(new URL("acsa-gda-live-payment-validity-v1.sql",root),"utf8");
const setup="\ncreate role anon nologin;\ncreate role authenticated nologin;\ncreate role service_role nologin bypassrls;\ncreate schema auth;\ncreate schema storage;\ncreate function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;\ncreate function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;\ngrant usage on schema auth,storage to authenticated;\ncreate table public.acsa_certificates(id uuid primary key,user_id uuid,course_id text,revoked_at timestamptz);\ncreate table public.acsa_gda_packages(id uuid primary key,user_id uuid,course_id text,certificate_id uuid,code uuid,status text,course_title text,hours integer,issued_at timestamptz);\ncreate table public.acsa_tariff_contracts(id uuid primary key,user_id uuid,course_id text,mode text,currency text,installment_count integer,registration_cents bigint,installment_cents bigint,gda_cents bigint,total_cents bigint);\ncreate table public.acsa_tariff_charges(id uuid primary key,contract_id uuid,concept text,sequence integer,amount_cents bigint,status text,paid_at timestamptz,payment_id text);\ncreate table public.acsa_tariff_orders(id uuid primary key,charge_id uuid,status text,currency text,amount_cents bigint,paid_payment_id text,paid_at timestamptz,collector_id text);\ncreate table public.acsa_tariff_payment_events(payment_id text primary key,order_id uuid,status text,amount_cents bigint);\ncreate table public.acsa_gda_issue_snapshots(package_id uuid primary key,certificate_id uuid,contract_id uuid,payment_evidence jsonb);\ncreate table public.acsa_admins(user_id uuid);\ncreate table storage.objects(id integer primary key,bucket_id text,name text);\nalter table storage.objects enable row level security;\ncreate policy acsa_gda_documents_read on storage.objects for select to authenticated using(false);\ngrant select on public.acsa_gda_packages,public.acsa_certificates,public.acsa_admins,storage.objects to authenticated;\n";
const owner="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222",cert="33333333-3333-4333-8333-333333333333",pack="44444444-4444-4444-8444-444444444444",code="55555555-5555-4555-8555-555555555555",contract="66666666-6666-4666-8666-666666666666",charge="77777777-7777-4777-8777-777777777777",order="88888888-8888-4888-8888-888888888888";
const ts="2026-01-01T12:00:00Z";
const fixtures=`
insert into public.acsa_certificates values('${cert}','${owner}','fixture',null);
insert into public.acsa_gda_packages values('${pack}','${owner}','fixture','${cert}','${code}','issued','Curso aislado de prueba',50,'${ts}');
insert into public.acsa_tariff_contracts values('${contract}','${owner}','fixture','full','ARS',12,6000000,6000000,6000000,84000000);
insert into public.acsa_tariff_charges values('${charge}','${contract}','full',0,84000000,'paid','${ts}','123456');
insert into public.acsa_tariff_orders values('${order}','${charge}','paid','ARS',84000000,'123456','${ts}','fixture-collector');
insert into public.acsa_tariff_payment_events values('123456','${order}','approved',84000000);
insert into public.acsa_gda_issue_snapshots values('${pack}','${cert}','${contract}',public.acsa_gda_payment_evidence('${contract}'));
insert into storage.objects values(1,'acsa-gda-documents','${pack}/diploma.pdf');
`;
function qr(expected){return `set role anon; do $$ declare v jsonb; begin v:=public.acsa_gda_verify('${code}'); if v->>'status' is distinct from '${expected}' or v?'payment_id' or v?'holder_name' or v?'user_id' then raise exception 'QR state/privacy failed: %',v;end if;end $$; reset role;`}
function storage(who,expected){return `set role authenticated;select set_config('request.jwt.claim.sub','${who}',false);do $$ begin if (select count(*) from storage.objects) <> ${expected} then raise exception 'Storage policy failed';end if;end $$;reset role;`}
const tests=[
qr("issued"),storage(owner,1),storage(other,0),
"update public.acsa_tariff_payment_events set status='refunded';",qr("suspended"),storage(owner,0),
"update public.acsa_tariff_payment_events set status='approved'; update public.acsa_tariff_charges set status='review';",qr("suspended"),storage(owner,0),
"update public.acsa_tariff_charges set status='paid',paid_at=paid_at+interval '1 hour';",qr("suspended"),storage(owner,0),
"update public.acsa_tariff_charges set paid_at=paid_at-interval '1 hour';",qr("issued"),storage(owner,1),
"delete from public.acsa_gda_issue_snapshots;",qr("suspended"),storage(owner,0),
"update public.acsa_certificates set revoked_at=now();",qr("revoked"),storage(owner,0),
"set role anon;do $$ begin if public.acsa_gda_verify('00000000-0000-4000-8000-000000000000')->>'status'<>'not_found' then raise exception 'unknown QR';end if;end $$;reset role;"
].join("\n");
const result=spawnSync("psql",["-X","--no-password","--host=127.0.0.1","--port=5432","--username=postgres","--dbname=acsa_gda_fixture","--set=ON_ERROR_STOP=1"],{input:[setup,finance,evidence,migration,fixtures,tests].join("\n"),encoding:"utf8",env:{...process.env,PGPASSWORD:"fixture-only-no-production"},timeout:30000});
if(result.status!==0){console.error(result.stdout,result.stderr);throw Error("Isolated GDA DB regression failed")}
console.log("GDA isolated PostgreSQL: approved, refunded, review, changed evidence, missing snapshot, revocation, owner isolation and unknown QR passed");
