// [motor Hz, overtone Hz, filtered noise Hz, modulation Hz, modulation depth, noise gain]
const profiles={
 ambulance:[58,116,435,.19,.28,.74],
 helicopter:[38,76,265,5.3,.62,.91],
 hospital:[0,0,710,.13,.07,.32],
 street:[0,0,370,.24,.43,.88],
 home:[0,0,290,.08,.08,.21]
};
export function acousticProfile(id){return Object.hasOwn(profiles,id)?id:"home"}
export function roomTone(ctx,master,name,level){
 const legacy=name==="legacy";
 const [base,harmonic,filterHz,rate,depth,hiss]=legacy?[48,96]:profiles[acousticProfile(name)];
 const nodes=[],sources=[];
 function link(node,target){nodes.push(node);node.connect(target);return node}
 const bus=link(ctx.createGain(),master);
 bus.gain.value=level;
 function oscillator(hz,target){
  const osc=link(ctx.createOscillator(),target);osc.frequency.value=hz;sources.push(osc);return osc;
 }
 function gain(value,target){const n=link(ctx.createGain(),target);n.gain.value=value;return n}
 const mix=gain(1,bus);
 if(!legacy&&ctx.createBuffer&&ctx.createBiquadFilter&&ctx.createBufferSource){
  const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*2.7),ctx.sampleRate),a=buffer.getChannelData(0);
  let seed=111;
  for(let j=0;j<a.length;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;a[j]=seed/2147483648-1}
  const band=link(ctx.createBiquadFilter(),gain(hiss,mix));band.type="lowpass";band.frequency.value=filterHz;band.Q.value=.37;
  const src=link(ctx.createBufferSource(),band);src.buffer=buffer;src.loop=true;sources.push(src);
  oscillator(rate,gain(depth,mix.gain));
 }
 if(base){
  const engine=oscillator(base,gain(.11,mix));
  oscillator(harmonic,gain(legacy?.1:.049,mix)).type=legacy?"triangle":"sine";
  if(!legacy&&ctx.createBufferSource)oscillator(.115,gain(base*.048,engine.frequency));
 }
 for(const n of sources)n.start();
 let stopped=false;
 return {name,priority(busy){
  const value=level*(busy?.18:1);
  if(bus.gain.setTargetAtTime)bus.gain.setTargetAtTime(value,ctx.currentTime,.065);
  else bus.gain.value=value;
 },stop(){
  if(stopped)return;stopped=true;
  for(const n of sources)try{n.stop()}catch{}
  for(const n of nodes)n.disconnect();
 }};
}
