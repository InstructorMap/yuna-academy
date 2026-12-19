import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {intentOf, substantiveQuestion} from "../assets/pedagogic-dialogue.mjs";
import {patientReply} from "../assets/clinical-dialogue.mjs";
import {phrase} from "../assets/case-lines.mjs";
import {micMessage} from "../assets/case-check.mjs";
const code=readFileSync(new URL("../assets/voice.js",import.meta.url),"utf8");
const fields=Object.fromEntries(["consent","spoken","listen","stop","status","submit","local","typed","auto"].map(x=>[x,{checked:false,value:"",addEventListener(){}}]));
const root={dataset:{},querySelector:q=>fields[q.match(/"(.+?)"/)[1]]};
const document={hidden:false,querySelector:()=>root,addEventListener(){},removeEventListener(){}};
let r,orders=0,draft="";
class Rec{
  start(){r=this;this.onstart()}
  stop(){this.onend()}
  abort(){this.onend()}
  result(t,final){this.onresult({resultIndex:0,results:[Object.assign([{transcript:t}],{isFinal:final})]})}
}
const window={SpeechRecognition:Rec,addEventListener(){}};
new Function("window","document",code)(window,document);
const api=window.ACSAVoice;
const sim=api.create({mode:"sim",dispatch:()=>orders++,converse:()=>orders++,onIncomplete:t=>draft=t});
let updates=[];
let p=api.testMicrophone({update:e=>updates.push(e)});
r.onlevel(64);r.result("finalizar caso",true);assert.equal((await p).text,"finalizar caso");assert.equal(orders,0);
assert.deepEqual(updates,[{ready:true},{level:64}]);
p=api.testMicrophone();r.onerror({error:"not-allowed"});assert.match(micMessage((await p).error),/permiso/);
const controller=new AbortController();p=api.testMicrophone({signal:controller.signal});controller.abort();
r.result("iniciar caso",true);assert.equal((await p).error,"aborted");assert.equal(orders,0);
fields.consent.checked=true;sim.prepareImmersive();r.result("controlar sangrado",false);r.onend();
assert.equal(draft,"controlar sangrado");assert.equal(orders,0);assert(!sim.state.auto);assert(!sim.state.active);
for(const [say,id] of [["Daniel, ¿me escuchás? ¿Dónde te duele?","location"],["Hola, Daniel, ¿me escuchás? ¿Qué te pasó?","mechanism"],["Daniel ¿me escuchás? ¿Hace cuánto pasó?","timing"],["Daniel, ¿había un testigo?","witness"]]){
 const p=api.parseVoice(say,"sim");assert.equal(p.target,"patient");
 const question=substantiveQuestion(p.text);
 assert.notEqual(intentOf(question),"greeting");assert.equal(patientReply(question,{phase:"running",bleeding:true}).text,phrase(id))
}
assert.equal(api.parseVoice("¿Me escuchás, Sofía?","sim").target,"sophia");
assert.equal(api.parseVoice("Quiero hablar con Apolo","sim").id,"apollo_dialogue");
assert.equal(api.parseVoice("¿Qué le preguntamos a Daniel?","sim").target,undefined);
assert.equal(api.parseVoice("¿Qué hago con Daniel?","sim").target,undefined);
console.log("Preflight microphone isolation, permission, late result, partial speech, dialogue routing and patient replies OK");
