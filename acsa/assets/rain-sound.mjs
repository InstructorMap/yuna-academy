export function rainSound(){
 let ctx,gain,active=false,enabled=true;
 function set(on){enabled=on;if(gain)gain.gain.setTargetAtTime(active&&enabled&&!document.hidden?.085:0,ctx.currentTime,.15)}
 const visibility=()=>set(enabled);
 async function toggle(on){
  if(!ctx){
   ctx=new AudioContext();const buffer=ctx.createBuffer(2,ctx.sampleRate*4,ctx.sampleRate);
   for(let channel=0;channel<2;channel++){
    const a=buffer.getChannelData(channel);
    for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
   }
   const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
   filter.frequency.value=2400;source.buffer=buffer;source.loop=true;
   gain=ctx.createGain();gain.gain.value=0;source.connect(filter).connect(gain).connect(ctx.destination);source.start();
   document.addEventListener('visibilitychange',visibility)
  }
  await ctx.resume();active=!active;set(on)
 }
 return {toggle,set,get active(){return active},dispose(){document.removeEventListener('visibilitychange',visibility);ctx?.close()}}
}
