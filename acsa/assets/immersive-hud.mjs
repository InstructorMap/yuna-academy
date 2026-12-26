// Keep original controls and their listeners, including the voice and team clients.
export function installHUD(experience){
 const w=document.getElementById("ux-workspace"),q=s=>w.querySelector(s);
 const el=(tag,cls,txt="")=>{const n=document.createElement(tag);n.className=cls;n.textContent=txt;return n};
 const head=el("header","xr-head"),brand=el("div","xr-brand","ACSA ");
 brand.append(el("span","","XR"));
 const title=q(".ux-case-title strong"),clock=q("#clock"),nav=q(".ux-nav"),mic=q(".ux-mic"),actors=q(".case-actors");
 const time=el("div","xr-time");time.append(title,clock);
 const menu=el("details","xr-menu"),summary=el("summary","","Vista"),sheet=el("section","xr-sheet");
 const chat=el("details","xr-chat"),person=el("summary","","Daniel"),talk=el("section","xr-sheet");
 const bar=q(".field-scene-bar"),full=q('[data-field="fullscreen"]'),modes=q(".field-modes"),gear=q('[data-field="gear"]');
 const options=q(".ux-top-actions"),voice=q(".ux-voice-bar");
 const stage=q(".ux-stage"),scene=q("#case-scene"),events=q(".ux-events");
 const dock=el("div","xr-dock"),notices=el("div","xr-notices");
 const views=q(".ux-scene-quick");views.classList.add("xr-angles");
 sheet.append(bar,modes,views,options,q("#finish"),q("#phase"),q(".ux-case-title"));
 menu.append(summary,sheet);talk.append(actors,voice,q(".ux-voice-status"));chat.append(person,talk);
 head.append(brand,time,q("#start"),q("#pause"),menu,full);
 nav.insertBefore(mic,q('[data-panel="mentors"]'));dock.append(nav,chat);
 notices.append(q(".ux-feedback"),q(".field-status"),q(".ux-composer"),q(".ux-mic-permission"),q(".ux-confirm"));
 w.append(head,dock,gear,notices);w.classList.add("xr-live");
 const iconPaths={patient:"M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a8 5 0 0 1 16 0v2",equipment:"M3 7h18v14H3zM9 7V4h6v3M12 11v6M9 14h6",monitor:"M2 4h20v16H2zM3 13h5l2-5 4 9 2-5h5",mentors:"M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v7",mic:"M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3"};
 for(const b of nav.children){
  const path=iconPaths[b.dataset.panel||"mic"];
  b.style.setProperty("--glyph",'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>')+'")');
 }
 const close=()=>{chat.open=menu.open=false};
 for(const [a,b] of [[menu,chat],[chat,menu]])a.addEventListener("toggle",()=>{if(a.open){b.open=false;experience.closePanel()}});
 w.addEventListener("pointerdown",e=>{if(!menu.contains(e.target)&&!chat.contains(e.target))close()},true);
 w.addEventListener("keydown",e=>{if(e.key==="Escape"){close();experience.closePanel()}});
 sheet.addEventListener("click",e=>{if(e.target.closest("button"))close()});
 talk.addEventListener("click",e=>{if(e.target.closest("button"))close()});
 nav.addEventListener("click",close);
 const update=()=>{
  const target=actors.querySelector('[aria-pressed="true"]');
  person.textContent=target?.textContent||"Diálogo";
  summary.textContent=modes.querySelector('[aria-pressed="true"]')?.textContent.split(" ")[0]||"Vista";
  full.title=full.textContent;full.setAttribute("aria-label",full.title);
 };
 new MutationObserver(update).observe(actors,{subtree:true,attributes:true,attributeFilter:["aria-pressed"]});
 new MutationObserver(update).observe(modes,{subtree:true,attributes:true,attributeFilter:["aria-pressed"]});
 new MutationObserver(update).observe(full,{subtree:true,childList:true});update();
 const feedback=q(".ux-feedback");let timer;
 new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{feedback.hidden=true},8500)}).observe(feedback,{childList:true});
 new MutationObserver(()=>{if(!q(".ux-side").hidden)close()}).observe(q(".ux-side"),{attributes:true,attributeFilter:["hidden"]});
}
