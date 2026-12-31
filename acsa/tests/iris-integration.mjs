import assert from "node:assert/strict";
import{readFileSync}from"node:fs";import vm from"node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const env=vm.createContext({});vm.runInContext(read("assets/iris-core-v1.js"),env);vm.runInContext(read("assets/iris-voice-v2.js"),env);
const core=env.IRISCore;assert.equal(core.version,"1.0.0");assert.equal(env.IRISVoice.version,"2.0.0");
const education=core.create({education:true,name:"ACSA"});let state=education.freshSession();
for(const [query,intent] of [["Hola","home"],["Qué cursos tienen","education-catalog"],["Cuánto cuesta","fees"],["Cómo ingreso","individual"],["Qué es XR","education-campus"],["Tiene validez oficial","verify"],["Tengo un instituto","institution"]]){const r=education.turn(query,state,{courses:[{title:"Paramédico Profesional",hours:1200}]});assert.equal(r.intent,intent,query);state=r.session;assert(!/categoría A[1-4]|REMAEP/.test(r.text),query)}
const catalog=education.turn("programas",state,{courses:[{title:"Paramédico Profesional",hours:1200}]});assert.match(catalog.text,/1?200 h|1200 h/);
assert.match(education.turn("precio",state).text,/no puedo confirmar un arancel/);
assert.match(education.turn("mi DNI es 12345678",state).text,/no ingreses datos personales/);
const registry=core.create({remaep:true,name:"REMAEP"});assert.match(registry.answer("home",registry.freshSession()).text,/REMAEP/);assert.equal(registry.turn("quiero matricularme",registry.freshSession()).intent,"individual");
assert.match(read("index.html"),/iris-core-v1[.]js/);assert.match(read("index.html"),/iris-voice-v2[.]js/);assert.match(read("assets/iris-acsa.mjs"),/globalThis.IRISCore/);assert.match(read("assets/iris-acsa.mjs"),/voiceCore.create/);assert.match(read("index.html"),/iris-acsa.mjs/);assert.match(read("assets/commerce-admin.mjs"),/action:"diagnostic"/);console.log("IRIS shared core education profile, registry isolation, voice and payment diagnostic wiring OK");
