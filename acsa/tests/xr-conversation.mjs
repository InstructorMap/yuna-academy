import assert from 'node:assert/strict'
import {patientReply,mentorReply} from '../assets/clinical-dialogue.mjs'
import {contextReply} from '../assets/context-dialogue.mjs'
import {tutorRoute} from '../assets/pedagogic-dialogue.mjs'
import {chooseSpeaker} from '../assets/intelligence.mjs'
globalThis.window={}
await import('../assets/voice.js')
const parse=t=>window.ACSAVoice.parseVoice(t,'sim')
const s={phase:'running',bleeding:true,dialogue:[]}
const ask=(text,state=s)=>contextReply(text,state,{},'patient',patientReply,mentorReply).text
const p=parse('Daniel, ¿dónde te duele y cuánto del uno al diez?')
assert.equal(p.target,'patient')
assert.match(ask(p.text),/pierna.*número/)
assert.match(ask('¿Cómo te llamás y qué te pasó?'),/Daniel.*bicicleta/)
assert.match(ask('¿Te falta el aire y tenés alergias?'),/agitado.*pendiente/)
assert.match(ask('¿Y del 1 al 10?',{...s,dialogue:[{who:'patient',topic:'injury'}]}),/número/)
assert.doesNotMatch(ask(p.text,{...s,scenario:{}}),/bicicleta|pierna/)
assert.doesNotMatch(ask(p.text,{...s,phase:'finished'}),/pierna/)
assert.equal(parse('¿Conectar oxígeno?').kind,'conversation')
assert.equal(parse('No conectes oxígeno').kind,'conversation')
for(const name of ['apollo','sophia','both'])assert.ok(tutorRoute('¿Qué hago?',name,'patient',[],false,'running',chooseSpeaker).blocked)
assert.equal(parse('Apolo y Sofía, ¿qué opinan?').target,'both')
console.log('PASS diálogo compuesto, contexto, aislamiento de casos, órdenes y evaluación')
