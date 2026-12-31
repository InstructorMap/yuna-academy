(()=>{"use strict";document.querySelectorAll("img[data-fallback]").forEach(img=>{function fallback(){if(img.dataset.fallback){const src=img.dataset.fallback;delete img.dataset.fallback;img.src=src}}img.addEventListener("error",fallback);if(img.complete&&!img.naturalWidth)fallback()});const menu=document.querySelector("#menu"),nav=document.querySelector("#nav");menu?.addEventListener("click",()=>{const open=nav.classList.toggle("open");menu.setAttribute("aria-expanded",String(open))});const filters=document.querySelector(".filters"),query=document.querySelector("#query"),select=document.querySelector("#filter"),buttons=[...document.querySelectorAll(".area")],empty=document.querySelector("#empty");let area="";const norm=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();function apply(){if(!query)return;let n=0;for(const c of document.querySelectorAll("[data-course]")){const show=(!area||c.dataset.course===area)&&norm(c.textContent).includes(norm(query.value.trim()));c.hidden=!show;if(show)n++}empty.hidden=n!==0;buttons.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.area===area)));select.value=area}function reveal(){if(!filters){location.href="./#catalogo";return}document.getElementById("catalogo").classList.remove("preview");document.getElementById("all")?.setAttribute("aria-expanded","true");filters.hidden=false;nav.classList.remove("open");menu.setAttribute("aria-expanded","false");document.querySelector("#catalogo").scrollIntoView();if(!matchMedia("(max-width: 760px)").matches)query.focus()}document.querySelector(".search-btn")?.addEventListener("click",reveal);document.querySelector("#all")?.addEventListener("click",()=>{area="";query.value="";apply();reveal()});document.addEventListener("acsa-catalog-updated",apply);query?.addEventListener("input",apply);select?.addEventListener("change",()=>{area=select.value;apply()});buttons.forEach(b=>b.addEventListener("click",()=>{area=area===b.dataset.area?"":b.dataset.area;apply();reveal()}))})();
;(() => {
  const catalog = document.getElementById("catalogo");
  const more = document.getElementById("more-courses");
  if (!catalog || !more) return;
  const all = document.getElementById("all");
  const mobile = matchMedia("(max-width: 760px)");
  const nav = document.getElementById("nav"), menu = document.getElementById("menu");
  function closeMenu() {
    nav.classList.remove("open");
    menu.setAttribute("aria-expanded","false");
    menu.setAttribute("aria-label","Abrir menú");
  }
  nav.addEventListener("click",closeMenu);
  menu.addEventListener("click",()=>menu.setAttribute("aria-label",nav.classList.contains("open")?"Cerrar menú":"Abrir menú"));
  document.addEventListener("keydown", e=>{
    if(e.key==="Escape" && nav.classList.contains("open")){closeMenu();menu.focus()}
  });
  more.addEventListener("click",()=>{
    if(catalog.classList.contains("preview")){
      all.click();
      catalog.querySelector("#query").focus({preventScroll:true});
    } else {
      all.click();
      catalog.classList.add("preview");
      catalog.querySelector(".filters").hidden=true;
      all.setAttribute("aria-expanded","false");
      all.focus({preventScroll:true});
    }
    update();
  });
  function update(){
    const count=catalog.querySelectorAll("[data-course]").length;
    const preview=catalog.classList.contains("preview");
    more.hidden=catalog.querySelector(".cards").hidden || (preview && count<=4);
    more.textContent=preview?"Ver los "+count+" cursos":"Mostrar menos";
    more.setAttribute("aria-expanded",String(!preview));
    all.textContent=preview?"Ver todos y filtrar":"Limpiar filtros";
  }
  document.addEventListener("acsa-catalog-updated",update);
  new MutationObserver(update).observe(catalog,{attributes:true,attributeFilter:["class"]});
  update();
  const folds=[];
  function fold(target,label){
    if(!target)return;
    const panel=document.createElement("details"),summary=document.createElement("summary");
    panel.className="home-fold";summary.textContent=label;
    target.before(panel);panel.append(summary,target);folds.push(panel);
  }
  function init(){
    fold(document.querySelector("#conocimiento"),"Guías y comparador de cursos");
    fold(document.querySelector("#preguntas-frecuentes"),"Preguntas frecuentes");
    fold(document.querySelector(".benefits"),"Beneficios para estudiantes");
    fold(document.querySelector("#institucional"),"Sobre ACSA y la certificación");
    fold(document.querySelector("main .asari-rnbd"),"Protección de datos · AAIP");
    fold(document.querySelector(".acsa-orientation"),"Orientación académica");
    function navigate(){
      const target=document.getElementById(location.hash.slice(1));
      const panel=target?.closest(".home-fold");
      if(panel){panel.open=true;panel.scrollIntoView()}
    }
    function layout(){for(const panel of folds)panel.open=!mobile.matches;navigate()}
    layout();mobile.addEventListener("change",layout);
    window.addEventListener("hashchange",navigate);
    nav.addEventListener("click",e=>{
      const hash=e.target.closest("a")?.hash;
      if(hash && hash===location.hash)navigate();
    });
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();