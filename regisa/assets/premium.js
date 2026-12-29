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
   if(item){item.open=true;msg.textContent=intended==="pagos"?"Consultá en cada expediente admitido si ya podés pagar y rendir.":"Los documentos se consultan dentro de cada expediente."}
   else msg.textContent=intended==="pagos"?"Para pagar necesitás una solicitud admitida y una evaluación disponible.":"Creá una solicitud para adjuntar documentación.";
   msg.hidden=false;
   const dest=item?.querySelector(intended==="pagos"?".commercial-box":".record")||item||msg;
   requestAnimationFrame(()=>dest.scrollIntoView({block:"start"}));
  }
 }
 function route(){
  let key=location.hash.slice(1);
  if(!key&&new URLSearchParams(location.search).has("code"))key="verificar";
  if(!key&&new URLSearchParams(location.search).has("payment_return"))key="cuenta";
  if(/^(access_token|error|type)=/.test(key))key="cuenta";const section=key==="proponer"?"disciplinas":account.includes(key)?"cuenta":$(key)?.closest("main>section")?.id||"inicio";
  intended=key;
  document.body.dataset.screen=section;
  sections.forEach(el=>{el.hidden=el.id!==section});
  for(const a of document.querySelectorAll(".dock a")){
   if(a.hash==="#"+(section==="certificarme"?"disciplinas":section))a.setAttribute("aria-current","page");
   else a.removeAttribute("aria-current");
  }
  if(section==="cuenta"){if(!["nueva","new-app"].includes(key))$("new-app").open=false;if(!["convenio","institution-request"].includes(key))$("institution-request").open=false;applyIntent();}
  else if(section==="disciplinas"){filter();if(key==="proponer")openProposal()}
  const target=key==="guias-perfiles"?$(key):null;
  if(key==="proponer")return;if(target)target.scrollIntoView();else if(!["pagos","documentos"].includes(key))window.scrollTo({top:0,behavior:"instant"});
 }
 const norm=v=>v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\./g,"").trim();
 function filter(){
  const q=norm($("rg-search").value),groups=Array.from($("program-catalog").querySelectorAll(".registry-area"));
  if(!groups.length)return;
  let count=0;
  for(const group of groups){
   let n=0;
   for(const row of group.querySelectorAll(".profile-row")){
    const words=norm(row.dataset.search+" "+group.dataset.area);
    const match=q==="at"||q==="tem"?words.split(/[^a-z0-9]+/).includes(q):q.split(/\s+/).every(w=>words.includes(w));
    row.hidden=!match;if(match)n++;
   }
   group.hidden=!n;count+=n;
   if(q){if(!group.dataset.filtered)group.dataset.filtered=group.open?"open":"closed";group.open=!!n}
   else if(group.dataset.filtered){group.open=group.dataset.filtered==="open";delete group.dataset.filtered}
   group.querySelector(".area-number").textContent=n===1?"1 perfil":n+" perfiles";
  }
  $("qty").textContent=q?(count===1?"1 resultado":count+" resultados"):groups.length+" áreas · "+count+" perfiles";
  $("no-match").hidden=!q||count>0;
  $("propose").textContent=!count?"Proponer mi profesión":"No encuentro mi profesión";
 }
 function openProposal(title="",area=""){
  const panel=$("suggest");panel.hidden=false;panel.open=true;
  if(title||$("rg-search").value.trim())$("occupation").value=(title||$("rg-search").value.trim()).slice(0,120);
  if(area)$("suggest-area").value=area;
  $("suggest-status").textContent="";$("suggest-login").hidden=true;
  $("occupation").focus();panel.scrollIntoView({block:"start"});
 }
 $("propose").onclick=()=>openProposal();
 $("rg-search").oninput=filter;
 new MutationObserver(filter).observe($("program-catalog"),{childList:true});
 document.addEventListener("click",e=>{
  const interest=e.target.closest("[data-interest]");
  if(interest){openProposal(interest.dataset.interest,interest.dataset.area);return}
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