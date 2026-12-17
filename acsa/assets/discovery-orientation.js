"use strict";
const form=document.querySelector("#orientation"), result=document.querySelector("#orientation-result");
const routes={
 initial:[["RCP, DEA y Primeros Auxilios","rcp-dea-primeros-auxilios"],["Primer Respondiente Urbano","primer-respondiente-urbano"]],
 clinical:[["Paramédico Profesional","paramedico-profesional"],["Fundamentos de ciencias de la salud","fundamentos-ciencias-salud"]],
 coordination:[["Radiooperador de Emergencias","radiooperador-emergencias"],["Instructor de emergencias","instructor-emergencias"]]
};
form.addEventListener("submit",event=>{
 event.preventDefault();
 const values=new FormData(form), goal=values.get("goal"), exp=values.get("experience"), priority=values.get("priority");
 if(!Object.hasOwn(routes,goal)||!exp||!priority)return;
 const heading=document.createElement("h3"); heading.textContent="Formaciones para explorar";
 const list=document.createElement("ul");
 for(const [name,slug] of routes[goal]){const li=document.createElement("li"), a=document.createElement("a");a.href="/formaciones/"+slug+".html";a.textContent=name;li.append(a);list.append(li)}
 const note=document.createElement("p");note.textContent=exp==="start"?"Si estás empezando, consultá conocimientos previos y requisitos antes de elegir.":"Si ya contás con capacitación, consultá cómo se relaciona con los requisitos del programa.";
 const next=document.createElement("a");const selected={flexible:["Organizar el estudio con guardias","estudiar-con-guardias.html"],content:["Comparar el catálogo",null],scope:["Comprender la certificación privada","certificacion-privada.html"]}[priority];next.textContent=selected[0];next.href=selected[1]?"/conocimiento/"+selected[1]:"/formaciones/";
 result.replaceChildren(heading,list,note,next);result.hidden=false;
});
