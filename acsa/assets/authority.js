"use strict";
document.getElementById("print-checklist")?.addEventListener("click",()=>window.print());
document.querySelectorAll("[data-copy]").forEach(button=>button.addEventListener("click",async()=>{
 const status=document.getElementById("copy-feedback");
 try{await navigator.clipboard.writeText(button.dataset.copy);if(status)status.textContent="Texto copiado."}
 catch{if(status)status.textContent="No se pudo copiar automáticamente. Podés seleccionar el texto de la tarjeta y copiarlo."}
}));
