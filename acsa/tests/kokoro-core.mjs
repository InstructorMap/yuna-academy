import assert from "node:assert/strict";
import {profile,optionsFor,synthesize,wav,normalize} from "../assets/kokoro-core.mjs";
assert.equal(optionsFor("apollo").length,5);assert.equal(profile("apollo").voice,"em_alex");assert.equal(profile("sophia","em_santa").voice,"ef_dora");assert.equal(profile("patient").voice,"em_santa");assert.match(normalize("RCP y ABCDE"),/erre ce pe/);
const seen=[];class Tensor{constructor(type,data,dims){Object.assign(this,{type,data,dims})}}
const ctx={ort:{Tensor},session:{inputNames:["input_ids"],outputNames:["waveform"],async run(input){seen.push(input.style.data[0]);return {waveform:{data:Float32Array.of(...Array(2400).fill(.1))}}}},espeak:{phonemes:()=> "a"},vocab:{a:1,".":4,"?":6," ":16},loadVoice:async voice=>new Float32Array(510*256).fill(voice==="em_alex"?1:voice==="em_santa"?3:5)};
const sound=await synthesize(ctx,"Hola. ¿Qué observaste?","apollo","em_alex50_santa50");assert(seen.every(x=>x===2));assert(sound.length>2400);assert.equal(new DataView(wav(sound)).getUint32(24,true),24000);console.log("Kokoro core: perfiles, mezcla ponderada, español, segmentación y WAV OK");
