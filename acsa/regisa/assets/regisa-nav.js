(() => {
  const menu=document.getElementById("nav-toggle"), nav=document.getElementById("main-nav");
  const close=()=>{nav.classList.remove("expanded");menu.setAttribute("aria-expanded","false");menu.setAttribute("aria-label","Abrir menú")};
  menu.addEventListener("click",()=>{const open=menu.getAttribute("aria-expanded")!=="true";nav.classList.toggle("expanded",open);menu.setAttribute("aria-expanded",String(open));menu.setAttribute("aria-label",open?"Cerrar menú":"Abrir menú")});
  nav.addEventListener("click",e=>{if(e.target.closest("a"))close()});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&menu.getAttribute("aria-expanded")==="true"){close();menu.focus()}});
  window.matchMedia("(min-width: 901px)").addEventListener("change",close);
  document.getElementById("institution-cta")?.addEventListener("click",()=>{const target=document.getElementById("institution-request");if(!document.getElementById("user-panel").hidden){target.open=true;requestAnimationFrame(()=>target.scrollIntoView({behavior:"smooth",block:"start"}))}});
  document.getElementById("credentials-cta")?.addEventListener("click",e=>{if(!document.getElementById("user-panel").hidden){e.preventDefault();document.getElementById("my-credentials").scrollIntoView({behavior:"smooth",block:"start"})}});
  for(const tile of document.querySelectorAll("[data-profile]"))tile.addEventListener("click",()=>{const form=document.getElementById("application-form"),select=form?.querySelector('[name="target"]');if(select) select.value=tile.dataset.profile});
})();
