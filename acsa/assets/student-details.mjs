// Student-only projections. Existing RLS is authoritative; never use a privileged key.
export async function loadCampusDetails(db,ctx){
 const uid=ctx.user.id,active=ctx.enrollments.filter(e=>e.status==="active").map(e=>e.course_id),xr=active.includes("paramedico");
 async function read(fn){try{const r=await fn();if(r.error||!Array.isArray(r.data))return null;return r.data}catch{return null}}
 const [notices,tasks,submissions,reviews,certificates,assignments,scenarios,results,financial,noticeReads]=await Promise.all([
 read(()=>db.from("acsa_announcements").select("id,course_id,title,body,created_at").eq("published",true).or(active.length?"course_id.is.null,course_id.in.("+active.join(",")+")":"course_id.is.null").order("created_at",{ascending:false}).limit(50)),
 active.length?read(()=>db.from("acsa_learning_tasks").select("id,course_id,title,kind,due_at").eq("published",true).in("course_id",active).order("created_at",{ascending:false}).limit(100)):[],
 read(()=>db.from("acsa_learning_submissions").select("task_id,submitted_at").eq("user_id",uid).limit(1000)),
 read(()=>db.from("acsa_learning_reviews").select("task_id,grade,reviewed_at").eq("user_id",uid).limit(1000)),
 read(()=>db.from("acsa_certificates").select("id,code,course_id,course_title,hours,issued_at,revoked_at").eq("user_id",uid).order("issued_at",{ascending:false}).limit(100)),
 xr?read(()=>db.from("acsa_xr_assignments").select("scenario_id,due_at,assigned_at").eq("user_id",uid).limit(100)):[],
 xr?read(()=>db.from("acsa_xr_scenarios").select("id,title").eq("status","published").limit(100)):[],
 xr?read(()=>db.from("acsa_xr_results").select("id,scenario_id,created_at").eq("user_id",uid).order("created_at",{ascending:false}).limit(1000)):[],
 read(()=>db.rpc("acsa_my_financial_schedule")),
 read(()=>db.from("acsa_notice_reads").select("notice_id").eq("user_id",uid).order("read_at",{ascending:false}).limit(1000))
 ]);
 return {notices:notices?.filter(n=>n.course_id===null||active.includes(n.course_id))??null,tasks:tasks?.filter(t=>active.includes(t.course_id))??null,submissions,reviews,certificates,assignments,scenarios,results,financial,noticeReads};
}
export function summarizeCampus(ctx,d,now=Date.now()){
 const active=new Set(ctx.enrollments.filter(e=>e.status==="active").map(e=>e.course_id)),title=id=>ctx.courses.find(c=>c.id===id)?.title||"ACSA";
 const learningKnown=Array.isArray(d?.tasks)&&Array.isArray(d?.submissions),xrKnown=Array.isArray(d?.assignments)&&Array.isArray(d?.scenarios)&&Array.isArray(d?.results);
 const submitted=new Set((d?.submissions||[]).map(x=>x.task_id)),reviewed=new Set((d?.reviews||[]).map(x=>x.task_id));
 const tasks=(d?.tasks||[]).filter(t=>active.has(t.course_id)),pending=learningKnown?tasks.filter(t=>!submitted.has(t.id)&&!reviewed.has(t.id)):null;
 const xrItems=(d?.assignments||[]).flatMap(a=>{const s=d?.scenarios?.find(x=>x.id===a.scenario_id);return s?[{...a,title:s.title}]:[]});
 const xrPending=xrKnown?xrItems.filter(a=>!d.results.some(r=>r.scenario_id===a.scenario_id&&Date.parse(r.created_at)>=Date.parse(a.assigned_at))):null;
 const events=ctx.events.filter(e=>active.has(e.course_id)&&Date.parse(e.starts_at)>=now).map(e=>({title:e.title,course:title(e.course_id),date:e.starts_at,type:"Clase / actividad",route:"agenda"}));
 const dated=[...events,...(pending||[]).map(t=>({title:t.title,course:title(t.course_id),date:t.due_at,type:t.kind==="practice"?"Trabajo práctico":"Evaluación",route:"learning"})),...(xrPending||[]).map(a=>({title:a.title,course:title("paramedico"),date:a.due_at,type:"Práctica XR",route:"xr"}))].sort((a,b)=>(a.date?Date.parse(a.date):Infinity)-(b.date?Date.parse(b.date):Infinity));
 const finance=(d?.financial||[]).flatMap(plan=>(plan.charges||[]).filter(c=>c.charge_status!=="paid"&&["due_soon","grace","suspended"].includes(c.financial_state)).map(c=>{const state=c.financial_state,fmt=v=>String(v).split("-").reverse().join("/"),amt=new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS"}).format(c.amount_cents/100);return {id:"finance:"+c.charge_id+":"+state+":"+c.grace_until,title:state==="suspended"?"Acceso suspendido por mora":state==="grace"?"Cuota vencida · período de gracia":"Próximo vencimiento",body:"Cuota "+c.sequence+" · "+amt+" · Vence "+fmt(c.due_date)+" · Gracia hasta "+fmt(c.grace_until)+(c.payment_pending?". Pago pendiente de confirmación: no vuelvas a pagar.":". Consultá tus obligaciones."),course:title(plan.course_id),date:c.due_date+"T12:00:00-03:00",route:"financial",course_id:plan.course_id}}));
 const notifications=[...finance,...(d?.notices||[]).map(n=>({id:"notice:"+n.id,title:n.title,body:n.body,course:title(n.course_id),date:n.created_at,route:"learning"})),...(d?.reviews||[]).flatMap(r=>{const t=tasks.find(x=>x.id===r.task_id);return t?[{id:"review:"+r.task_id+":"+r.reviewed_at,title:"Devolución: "+t.title,body:"Calificación registrada: "+r.grade+"/100",course:title(t.course_id),date:r.reviewed_at,route:"learning"}]:[]}),...xrItems.map(a=>({id:"xr:"+a.scenario_id+":"+a.assigned_at,title:"Práctica asignada: "+a.title,body:a.due_at?"Vencimiento: "+new Date(a.due_at).toLocaleString("es-AR"):"Sin vencimiento indicado",course:title("paramedico"),date:a.assigned_at,route:"xr"})),...(d?.certificates||[]).map(c=>({id:"cert:"+c.id+":"+(c.revoked_at||c.issued_at),title:(c.revoked_at?"Certificado revocado: ":"Certificado emitido: ")+c.course_title,body:c.revoked_at?"Consultá con la institución.":"Disponible en certificados.",course:"ACSA",date:c.revoked_at||c.issued_at,route:"certificates"}))].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
 return {pending,xrPending,xrItems,dated,notifications,submittedCount:learningKnown?tasks.filter(t=>submitted.has(t.id)||reviewed.has(t.id)).length:null,partial:!learningKnown||!xrKnown||!Array.isArray(d?.notices)||!Array.isArray(d?.certificates)||!Array.isArray(d?.reviews)||!Array.isArray(d?.financial)};
}
export function readSeen(uid){try{const value=JSON.parse(localStorage.getItem("acsa-campus-seen:"+uid)||"[]");return new Set(Array.isArray(value)?value.filter(x=>typeof x==="string"):[])}catch{return new Set()}}
export function storeSeen(uid,seen){try{localStorage.setItem("acsa-campus-seen:"+uid,JSON.stringify([...seen].slice(-500)))}catch{}}

export async function syncSeen(db,uid,seen,serverRows){if(!Array.isArray(serverRows))return false;const remote=new Set(serverRows.map(x=>x.notice_id));for(const id of remote)seen.add(id);storeSeen(uid,seen);const rows=[...seen].filter(id=>typeof id==="string"&&id.length>0&&id.length<=220&&!remote.has(id)).slice(-500).map(notice_id=>({user_id:uid,notice_id}));if(!rows.length)return true;try{const r=await db.from("acsa_notice_reads").upsert(rows,{onConflict:"user_id,notice_id",ignoreDuplicates:true});return !r.error}catch{return false}}
