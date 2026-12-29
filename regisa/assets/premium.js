(()=>{
 const $=id=>document.getElementById(id);
 const sections=Array.from(document.querySelectorAll("main>section"));
 const account=["cuenta","nueva","convenio","pagos","documentos","credenciales","my-credentials","new-app","institution-request"];
 let intended="",requested="";
 function applyIntent(){
  if(requested&&Array.from($("target").options).some(o=>o.value===requested)){
   $("target").value=requested;requested="";
  }
  if($("user-panel").hidden)return;
  if(intended==="nueva"||intended==="new-app")$("new-app").open=true;
  if(intended==="convenio"||intended==="institution-request")$("institution-request").open=true;
  $("my-certs").open=["credenciales","my-credentials"].includes(intended);
  const list=$("application-list"),msg=$("wallet-detail");
  msg.hidden=true;
  if(["pagos","documentos"].includes(intended)){
   if(!list.children.length)return;
   const cases=Array.from(list.querySelectorAll(".folder"));
   const item=intended==="pagos"?cases.find(c=>c.dataset.status==="admitted"):cases[0];
   if(item){item.open=true;msg.textContent=intended==="pagos"?"Los pagos y exámenes están en cada expediente admitido.":"Los documentos se consultan dentro de cada expediente."}
   else msg.textContent=intended==="pagos"?"Los pagos se habilitan al admitir tu solicitud.":"Creá una solicitud para adjuntar documentación.";
   msg.hidden=false;
   const dest=item?.querySelector(intended==="pagos"?".commercial-box":".record")||item||msg;
   requestAnimationFrame(()=>dest.scrollIntoView({block:"start"}));
  }
 }
 function route(){
  let key=location.hash.slice(1);
  if(!key&&new URLSearchParams(location.search).has("code"))key="verificar";
  if(!key&&new URLSearchParams(location.search).has("payment_return"))key="cuenta";
  if(/^(access_token|error|type)=/.test(key))key="cuenta";const section=account.includes(key)?"cuenta":$(key)?.closest("main>section")?.id||"inicio";
  intended=key;
  document.body.dataset.screen=section;
  sections.forEach(el=>{el.hidden=el.id!==section});
  for(const a of document.querySelectorAll(".dock a")){
   if(a.hash==="#"+(section==="certificarme"?"disciplinas":section))a.setAttribute("aria-current","page");
   else a.removeAttribute("aria-current");
  }
  if(section==="cuenta"){if(!["nueva","new-app"].includes(key))$("new-app").open=false;if(!["convenio","institution-request"].includes(key))$("institution-request").open=false;applyIntent();}
  else if(section==="disciplinas")filter();
  const target=key==="guias-perfiles"?$(key):null;
  if(target)target.scrollIntoView();else if(!["pagos","documentos"].includes(key))window.scrollTo({top:0,behavior:"instant"});
 }
 function filter(){
  const clean=v=>v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  const q=clean($("rg-search").value.trim());
  const rows=Array.from($("program-catalog").querySelectorAll(".profile-row"));
  let matches=0,areas=0;
  for(const row of rows){row.hidden=!clean(row.querySelector("summary").textContent+" salud emergencias").includes(q);if(!row.hidden)matches++}
  for(const a of $("discipline-catalog").children){a.hidden=!clean(a.textContent).includes(q);if(!a.hidden)areas++}
  $("qty").textContent=rows.length?matches+(matches===1?" disponible":" disponibles"):"";
  $("no-match").hidden=!q||!!(matches+areas);
  $("other").hidden=!!q&&!areas;
  if(q)$("other").open=!!areas&&!matches;
  if(!rows.length&&!q)$("other").open=true;
  document.querySelector(".category").hidden=!rows.length;
 }
 $("rg-search").oninput=()=>{if(!$("rg-search").value)$("other").open=false;filter()};
 new MutationObserver(()=>{$("other").open=false;filter()}).observe($("program-catalog"),{childList:true});
 new MutationObserver(filter).observe($("discipline-catalog"),{childList:true});
 document.addEventListener("click",e=>{
  const a=e.target.closest("a");if(!a)return;
  if(a.dataset.profile)requested=a.dataset.profile;
  if(a.classList.contains("gilt")&&a.hash==="#disciplinas"){
   $("rg-search").value="";$("other").open=false;
   for(const row of $("program-catalog").querySelectorAll(".profile-row"))row.open=false;
   filter();
  }
  if(a.closest(".dock,.brand")&&$("nav").classList.contains("open"))document.querySelector(".menu").click();
  if(a.getAttribute("href")===location.hash&&location.hash)route();
 });
 new MutationObserver(applyIntent).observe($("application-list"),{childList:true});
 new MutationObserver(applyIntent).observe($("target"),{childList:true});
 new MutationObserver(()=>{
  if(!$("recovery-form").hidden)location.hash="cuenta";
 }).observe($("recovery-form"),{attributes:true,attributeFilter:["hidden"]});
 addEventListener("hashchange",route);
 route();
})();