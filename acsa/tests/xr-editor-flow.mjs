import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {models,weights,criteria,report,exportRecords} from "../assets/xr-studio.mjs";
import {fields} from "../assets/xr-replies.mjs";
const nodes=[],rows=[];
class Node{
 constructor(tag){this.tag=tag;this.style={};this.dataset={};this.value="";this.listeners={};nodes.push(this)}
 append(){} prepend(){} replaceChildren(){} setAttribute(k,v){this[k]=v}
 addEventListener(k,v){this.listeners[k]=v}
 reset(){this.listeners.reset()} dispatchEvent(){}
}
const document={createElement:t=>new Node(t),getElementById:()=>null};
const db={from(){return {select(){return this},eq(){return this},maybeSingle(){return {data:{}}},order(){return this},limit(){return {data:[]}},insert(v){rows.push(v);return this},single(){return {data:{id:"qa"}}}}}};
const code=readFileSync(new URL("../assets/xr-scenario-editor.mjs",import.meta.url),"utf8").replace(/^import .*$/gm,"").replaceAll("export async","async");
const env={models,weights,criteria,report,exportRecords,fields,db,verifiedUser:async()=>({id:"qa"}),confirm:()=>true,document};
await Function(...Object.keys(env),code+";return mountScenarioEditor(document.createElement('main'))")(...Object.values(env));
const template=nodes.find(x=>x["aria-label"]==="Plantillas XR"),form=nodes.find(x=>x.tag==="form");
for(const m of models){
 template.value=m.xr_model;template.onchange();await form.onsubmit({preventDefault(){}});
 assert.equal(rows.at(-1)?.xr_model,m.xr_model);
 assert.deepEqual(rows.at(-1).weights,weights);
 assert.deepEqual(rows.at(-1).patient_history,m.patient_history);
}
nodes.find(x=>x.max===100&&x.min===0&&Number(x.value)===15).value=70;
await form.onsubmit({preventDefault(){}});
assert.equal(rows.length,8);
console.log("PASS formularios de ocho borradores y rechazo de ponderación inválida");
