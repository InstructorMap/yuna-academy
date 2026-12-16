import {test} from "node:test";import assert from "node:assert/strict";import {advisor} from "../assets/iris-acsa-commercial.mjs";import {loginReturn} from "../assets/private-navigation.mjs";
const base={intent:"unrecognized",choices:[]};
test("Iris flexible quote and access route",()=>{const a=advisor()(base,"Puedo pagar por bloques el curso flexible");assert.equal(a.intent,"flexible");assert.match(a.text,/\$75\.000/);assert.match(a.text,/\$10\.000/);assert.match(a.text,/sin descuento ni Coins/);assert.ok(a.choices.some(c=>c[0]==="flexible-route"));});
test("Iris preserves Rewards",()=>{const a=advisor()(base,"ACSA Rewards coins");assert.equal(a.intent,"rewards");assert.ok(a.choices.some(c=>c[0]==="rewards-route"))});
test("no sensitive input or fake promises",()=>{assert.equal(advisor()(base,"123456789").intent,"private-input");assert.match(advisor()(base,"plan flexible").text,/no confirma pagos ni habilita material/);});
test("login return allows local flexible destination only",()=>{assert.equal(loginReturn("./flexible.html"),"./flexible.html");assert.equal(loginReturn("https://evil.example/flexible.html"),null);assert.equal(loginReturn("./../flexible.html"),null)});
