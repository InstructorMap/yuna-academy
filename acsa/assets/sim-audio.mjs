import {roomTone,acousticProfile} from "./room-tone.mjs?v=1";
// Original synthesized acoustic profiles; not recordings or clinically validated alarms.
export function effectProfile(action){return ({monitor_on:"plug",monitor_off:"unplug",oxygen_on:"valve",oxygen_off:"valveoff",bag_open:"zip",bag_close:"zipclose",defib_on:"test",defib_off:"unplug",control:"cloth",reevaluar:"confirm",recursos:"radio"})[action]||"confirm"}
export function pulsePitch(spo2){return 390+Math.max(0,Math.min(100,Number(spo2)||0))*5.5}
export function alarmPattern(level){return level==="high"?{interval:2.7,notes:[[960,0,.12],[960,.17,.12],[1200,.34,.18],[960,.66,.12],[1200,.83,.18]]}:{interval:4.5,notes:[[680,0,.17],[820,.24,.18]]}}
export function createSimAudio({host=globalThis}={}){let ctx=null,master=null,enabled=false,state=null,voice=false,nextPulse=0,nextAlarm=0,nextBreath=0,lastAlarm="",ambient=null,noiseBuffer=null;const levels={monitor:.32,alarm:.45,effects:.22,ambient:.08},nodes=new Map();let category="effect",audioEpoch=0;
 const now=()=>ctx?.currentTime||0,ready=()=>enabled&&ctx?.state==="running"&&master;
 function play(o,level,duration,delay=0,attack=.012,filter=null){if(!ready()||level<=0)return;const g=ctx.createGain(),t=now()+delay;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(Math.max(.0002,level*(voice ? .16 : 1)),t+Math.min(attack,duration*.35));g.gain.exponentialRampToValueAtTime(.0001,t+duration);if(filter){o.connect(filter);filter.connect(g)}else o.connect(g);g.connect(master);nodes.set(o,category);o.onended=()=>{nodes.delete(o);try{o.disconnect();filter?.disconnect();g.disconnect()}catch{}};o.start(t);o.stop(t+duration+.02)}
 function tone(freq,duration,level,delay=0,type="sine"){if(!ready()||level<=0)return;const o=ctx.createOscillator();o.type=type;o.frequency.value=freq;play(o,level,duration,delay)}
 function noise(duration,level,delay=0,frequency=1100,attack=.025){if(!ready()||level<=0)return;if(!ctx.createBuffer||!ctx.createBufferSource||!ctx.createBiquadFilter){tone(frequency,duration,level*.4,delay,"triangle");return}if(!noiseBuffer){noiseBuffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*2),ctx.sampleRate);const a=noiseBuffer.getChannelData(0);let seed=7291;for(let i=0;i<a.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;a[i]=(seed/4294967296)*2-1}}const o=ctx.createBufferSource(),filter=ctx.createBiquadFilter();o.buffer=noiseBuffer;filter.type="bandpass";filter.frequency.value=frequency;filter.Q.value=.65;play(o,level,duration,delay,attack,filter)}
 function stopCategory(name){for(const [o,k] of nodes){if(name&&k!==name)continue;try{o.stop()}catch{}nodes.delete(o)}if(!name||name==="pulse")nextPulse=0;if(!name||name==="alarm")nextAlarm=0;if(!name||name==="breath")nextBreath=0}function stopTones(){stopCategory()}
 let flow=null;
 function stopFlow(){
  if(!flow)return;
  const {src,band,gain}=flow;flow=null;
  try{src.stop()}catch{}
  src.disconnect();band.disconnect();gain.disconnect();
 }
 function syncFlow(){
  if(!ready()||!state?.running||!state.oxygen||voice||levels.ambient<=0){stopFlow();return}
  if(flow||!ctx.createBufferSource||!ctx.createBiquadFilter||!ctx.createBuffer)return;
  const src=ctx.createBufferSource(),band=ctx.createBiquadFilter(),gain=ctx.createGain();
  const buffer=ctx.createBuffer(1,Math.round(ctx.sampleRate*1.5),ctx.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.63;
  src.buffer=buffer;src.loop=true;band.type="bandpass";band.frequency.value=2450;band.Q.value=.82;
  gain.gain.setValueAtTime(0,now());gain.gain.linearRampToValueAtTime(levels.ambient*.55,now()+.18);
  src.connect(band);band.connect(gain);gain.connect(master);src.start();flow={src,band,gain};
 }
 function stopAmbient(){stopFlow();ambient?.stop();ambient=null}
 function ambientState(){
  syncFlow();
  if(!ready()||!state?.running||voice||levels.ambient<=0){stopAmbient();return}
  // Older callers omit environment and expect the original two-oscillator mix.
  const name=state.environment===undefined?"legacy":state.environment?acousticProfile(state.environment):null;
  if(ambient&&ambient.name!==name){ambient.stop();ambient=null}
  if(!name)return;
  if(!ambient)ambient=roomTone(ctx,master,name,levels.ambient);
  ambient.priority(!!state.alarm||state.alert?.kind==="deterioration");
 }
 async function toggle(){const ticket=++audioEpoch;if(enabled){enabled=false;stopTones();stopAmbient();return false}try{const C=host.AudioContext||host.webkitAudioContext;if(!C)return false;if(!ctx){ctx=new C();master=ctx.createGain();master.gain.value=.55;master.connect(ctx.destination)}await ctx.resume();if(ticket!==audioEpoch)return false;enabled=ctx.state==="running";ambientState();return enabled}catch{return false}}
 function setLevel(k,v){if(Object.hasOwn(levels,k)){if(k==="alarm"&&Number(v)===0)stopCategory("decline");levels[k]=Math.max(0,Math.min(1,Number(v)||0));if(k==="ambient"){stopCategory("breath");stopAmbient();ambientState()}else if(levels[k]===0)stopCategory(({monitor:"pulse",alarm:"alarm",effects:"effect"})[k])}}
 function setVoice(v){const next=!!v;if(next===voice)return;voice=next;stopCategory("pulse");stopCategory("alarm");stopCategory("breath");ambientState()}
 function effect(action){const v=levels.effects,p=effectProfile(action);switch(p){case"plug":noise(.036,v*.85,0,2600);noise(.05,v*.62,.045,1150);tone(720,.09,v,.115);break;case"unplug":noise(.055,v*.6,0,1600);tone(430,.10,v,.07);break;case"valve":noise(.052,v*.85,0,1250);noise(.035,v*.6,.06,2750);noise(.56,v*.7,.085,2200,.14);break;case"valveoff":noise(.17,v*.6,0,1600);noise(.035,v*.7,.19,2600);break;case"zip":case"zipclose":for(let i=0;i<5;i++)noise(.045,v*.42,i*.045,p==="zip"?1500+i*170:2200-i*170);break;case"test":tone(550,.07,v,0);tone(780,.07,v,.11);tone(1050,.15,v,.22);break;case"cloth":noise(.22,v*.6,0,820,.055);break;case"radio":noise(.11,v*.65,0,2300);tone(540,.1,v,.12,"triangle");noise(.07,v*.45,.24,1900);break;default:tone(510,.10,v);tone(680,.11,v,.12)}}
 function update(s){const previous=state;state=s;if(!s.running){stopTones();stopAmbient();lastAlarm="";return}if(s.alarm||s.alert?.kind!=="deterioration")stopCategory("decline");ambientState();const a=s.alarm?(s.alarmLevel||"warning"):"none";if(a!==lastAlarm){stopCategory("alarm");lastAlarm=a}if(previous?.monitor&&!s.monitor)stopCategory("pulse");if(previous?.oxygen&&!s.oxygen)stopCategory("breath");if(!ready())return;category="effect";for(const e of s.effects||[])effect(e);if(s.alertChanged&&s.alert?.kind==="deterioration"&&!s.alarm){
 category="decline";
 for(const [hz,delay,d] of alarmPattern("warning").notes)tone(hz,d,levels.alarm,delay,"triangle");
 category="effect";
}
if(s.guide&&!s.alert){tone(660,.12,levels.effects);tone(520,.12,levels.effects,.17)}if(s.alertChanged&&s.alert&&s.alert.kind!=="deterioration"){const good=s.alert.kind==="improvement";tone(good?530:440,.16,levels.effects);tone(good?790:330,.18,levels.effects,.19)}}
 function tick(){if(!ready()||!state?.running)return;const t=now();if(state.monitor&&t>=nextPulse){category="pulse";tone(pulsePitch(state.spo2),.075,levels.monitor);nextPulse=t+60/Math.max(35,Math.min(220,state.hr||80))}if(state.alarm&&t>=nextAlarm){category="alarm";const a=alarmPattern(state.alarmLevel);for(const [hz,delay,d]of a.notes)tone(hz,d,levels.alarm,delay,"triangle");nextAlarm=t+a.interval}if(!voice&&state.rr>0&&t>=nextBreath){category="breath";const period=60/Math.max(8,Math.min(50,state.rr));noise(Math.min(.65,period*.4),levels.ambient*.45,0,550,.12);if(state.oxygen)noise(Math.min(.8,period*.5),levels.ambient*.18,.1,1900,.1);nextBreath=t+period}}
 function stop(){audioEpoch++;state=null;enabled=false;stopTones();stopAmbient();lastAlarm=""}
 return {toggle,setLevel,setVoice,update,tick,stop,get enabled(){return enabled}}}
