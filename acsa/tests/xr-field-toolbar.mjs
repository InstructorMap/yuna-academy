import assert from "node:assert/strict";
import {mountFieldControls} from "../assets/field-controls.mjs";
class Elem {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.attrs={};this.value="";this.hidden=false;this.disabled=false;this.textContent="";this.classes=new Set();this.classList={add:id=>this.classes.add(id),remove:id=>this.classes.delete(id),contains:id=>this.classes.has(id)}}
 append(...items){this.children.push(...items)}
 insertBefore(item,before){const i=this.children.indexOf(before);if(i<0)this.children.push(item);else this.children.splice(i,0,item)}
 setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}
 querySelector(s){return this.querySelectorAll(s)[0]||null}
 querySelectorAll(s){return this.children.flatMap(x=>[...(s==="button"&&x.tag==="button"?[x]:s===".ux-stage"&&x.className==="ux-stage"?[x]:[]),...x.querySelectorAll(s)])}
}
const workspace=new Elem("section"),stage=new Elem("div");stage.className="ux-stage";workspace.append(stage);
let fullListener,keydown;
globalThis.document={querySelector:s=>s===".ux-workspace"?workspace:null,querySelectorAll:()=>[],createElement:t=>new Elem(t),addEventListener:(e,cb)=>{if(e==="fullscreenchange")fullListener=cb}};
globalThis.window={addEventListener:(e,cb)=>{if(e==="keydown")keydown=cb}};
const state={mode:"3d"},game={phase:"running"};let selected="ambulance",steps=0;
const field={get state(){return state},stepStation:d=>steps+=d},room={field,get environment(){return selected},setEnvironment(id){selected=id;return true}};
const controls=mountFieldControls({getRoom:()=>room,close(){},load(){},getSnapshot:()=>game,navigate(){}});
const bar=workspace.children.find(x=>x.className==="field-scene-bar");const [select,full]=bar.children;assert.equal(select.children.length,5);assert(select.disabled);controls.availability("ready");assert(!select.disabled);
select.value="hospital";select.onchange();assert.equal(selected,"hospital");
await full.onclick();assert(workspace.classList.contains("xr-workspace-expanded"));assert.equal(full.attrs["aria-pressed"],"true");keydown({key:"Escape"});assert(!workspace.classList.contains("xr-workspace-expanded"));
await full.onclick();await full.onclick();assert(!workspace.classList.contains("xr-workspace-expanded"));
state.mode="360";controls.paint(state);assert(select.disabled);const buttons=workspace.children.find(x=>x.className==="field-status").children;const next=buttons.find(x=>x.dataset.field==="station-next");assert(!next.hidden);next.onclick();assert.equal(steps,1);
state.armed="gauze";controls.paint(state);assert(next.disabled);state.armed=null;state.mode="3d";controls.paint(state);assert(next.hidden);assert(!select.disabled);
workspace.requestFullscreen=async()=>{document.fullscreenElement=workspace;fullListener()};document.exitFullscreen=async()=>{document.fullscreenElement=null;fullListener()};
await full.onclick();assert.equal(document.fullscreenElement,workspace);await full.onclick();assert.equal(document.fullscreenElement,null);
console.log("XR toolbar: environment selection, station controls, contact lock, fullscreen API and CSS fallback OK (DOM doubles)");
