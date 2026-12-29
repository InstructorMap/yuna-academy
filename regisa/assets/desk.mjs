const $=id=>document.getElementById(id);
const tabs=Array.from(document.querySelectorAll("[data-view]"));
const counts=Array.from(document.querySelectorAll("[data-state]"));
let view=0,admin=false,ready=false;
const clean=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
function search(){
 const value=clean($("find-case").value);
 const cards=Array.from($("admin-list").children);
 let found=0;
 for(const card of cards){
  card.hidden=!clean(card.dataset.lookup||"").includes(value);
  if(!card.hidden)found++;
 }
 const blank=$("empty-cases");
 blank.hidden=!!found;
 blank.querySelector("strong").textContent=value?"Sin coincidencias":"Sin expedientes";
 blank.querySelector("span").textContent=value||$("filter").value?"Probá otro nombre o cambiá el filtro.":"Las nuevas solicitudes aparecerán acá.";
 $("range").textContent=cards.length===100?found+" coincidencias entre los 100 más recientes del filtro":found?found+(found===1?" expediente":" expedientes"):"";
 for(const b of counts)b.setAttribute("aria-pressed",String(b.dataset.state===$("filter").value));
}
function select(index,focus=true){
 if(!admin&&(index===1||index===2))index=0;
 view=index;
 tabs.forEach((b,i)=>{b.hidden=!admin&&(i===1||i===2);b.setAttribute("aria-pressed",String(i===view))});
 $("desk-title").textContent=["Expedientes","Exámenes","Pagos y aranceles","Propuestas y convenios"][index];
 $("inbox").hidden=$("refresh-admin").hidden=index!==0;
 $("leads-admin").hidden=index!==3;
 $("commercial-admin").hidden=index!==1&&index!==2;
 $("commercial-admin").dataset.mode=index===1?"exams":"pay";
 $("pay-box").hidden=index!==2;
 if(focus){
  $("account-status").textContent="";
  $("desk-title").focus({preventScroll:true});window.scrollTo({top:0,behavior:"instant"});
  if((index===1||index===2)&&!$("commercial-catalog").children.length)$("load-catalog").click();
  if(index===3&&!$("lead-list").children.length)$("load-leads").click();
 }
}
tabs.forEach((tab,i)=>tab.onclick=()=>select(i));
counts.forEach(b=>b.onclick=()=>{
 $("find-case").value="";
 $("filter").value=$("filter").value===b.dataset.state?"":b.dataset.state;
 $("filter").dispatchEvent(new Event("change"));
});
$("find-case").oninput=search;
document.addEventListener("desk-inbox",search);
document.addEventListener("desk-ready",e=>{
 admin=e.detail.admin;
 if(!ready)$("account-status").textContent="";
 ready=true;select(view,false);
});
document.addEventListener("desk-reset",()=>{
 ready=admin=false;view=0;
 $("filter").value=$("find-case").value="";
 $("session").open=false;
 $("payment-result").textContent="Verificá la conexión del comercio sin iniciar un cobro.";
 counts.forEach(b=>b.querySelector("b").textContent="—");
 $("empty-cases").hidden=true;$("range").textContent="";
});
function sync(){ $("session").hidden=$("user-panel").hidden }
new MutationObserver(sync).observe($("user-panel"),{attributes:true,attributeFilter:["hidden"]});sync();
document.addEventListener("click",e=>{if(!$("session").contains(e.target))$("session").open=false});
document.addEventListener("keydown",e=>{if(e.key==="Escape")$("session").open=false});
