import assert from 'node:assert/strict'
let ready,deadline
const preload=new Promise(resolve=>ready=resolve),audio=[]
globalThis.document={getElementById:()=>({})}
globalThis.CustomEvent=class {}
globalThis.window={dispatchEvent(){},ACSAKokoroClient:{
 preload:()=>preload,
 play:async(text,who,opts)=>{audio.push(text);opts.onStart(1)}
}}
globalThis.setTimeout=(fn,ms)=>{assert.equal(ms,4500);deadline=fn}
await import('../assets/voice.js')
const voice=window.ACSAVoice
const first=voice.speakMentor('primero','apollo')
await Promise.resolve()
deadline()
assert.equal(await first,'unavailable')
ready()
await Promise.resolve()
assert.deepEqual(audio,[])
assert.equal(await voice.speakMentor('segundo','patient'),'spoken')
assert.deepEqual(audio,['segundo'])
console.log('PASS carga lenta simulada sin reproducción tardía, segundo turno disponible')
