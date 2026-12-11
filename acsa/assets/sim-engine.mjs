export function createEngine(){
 let s;const reset=()=>{s={t:0,phase:"ready",stress:0,bleeding:true,hr:108,sbp:104,dbp:70,spo2:97,rr:24,etco2:35,temp:36.5,events:[],samples:[]};return snap()};
 const snap=()=>JSON.parse(JSON.stringify(s));const vitals=()=>Object.fromEntries(["hr","sbp","dbp","spo2","rr","etco2","temp"].map(k=>[k,k==="temp"?s[k]:Math.round(s[k])]));
 const log=(action,reason="",detail="")=>s.events.push({t:s.t,action,reason,detail,vitals:vitals()});
 const sample=()=>s.samples.push({t:s.t,...vitals()});reset();
 const start=()=>{if(s.phase==="ready"){log("inicio");sample()}if(["ready","paused"].includes(s.phase))s.phase="running";return snap()};
 const pause=()=>{if(s.phase==="running")s.phase="paused";return snap()};
 const finish=()=>{if(["running","paused"].includes(s.phase)){s.phase="finished";log("fin");sample()}return snap()};
 function step(n=1){if(!Number.isInteger(n)||n<1||n>60)throw Error("invalid step");for(let i=0;i<n&&s.phase==="running";i++){s.t++;s.stress=Math.max(0,Math.min(1,s.stress+(s.bleeding?.003:-.0015)));const k=s.stress;const target={hr:108+45*k,sbp:104-50*k,dbp:70-34*k,spo2:97-6*k,rr:24+12*k,etco2:35-13*k};for(const key in target)s[key]+=(target[key]-s[key])*.075;if(s.t%5===0)sample();if(s.t>=600)finish()}return snap()}
 function act(action,reason=""){if(s.phase!=="running")return {ok:false,detail:"Iniciá o reanudá el caso."};const details={evaluar:"Exploración virtual: paciente consciente, pálido, con sangrado externo ficticio visible.",control:"Se activa la transición de control del sangrado simulado; la respuesta no es instantánea.",reevaluar:"Nueva observación registrada; compará la tendencia.",recursos:"Solicitud virtual registrada; no se contactó a ningún servicio."};if(!Object.hasOwn(details,action)||typeof reason!=="string"||reason.length>1000||s.events.length>=200)return {ok:false,detail:"Acción no disponible."};if(action==="control"){if(!s.bleeding)return {ok:false,detail:"El evento ya está controlado."};s.bleeding=false}log(action,reason.trim(),details[action]);sample();return {ok:true,detail:details[action]}}
 function annotate(i,reason){if(!Number.isInteger(i)||!s.events[i]||["inicio","fin"].includes(s.events[i].action)||typeof reason!=="string"||reason.length>1000||!reason.trim())return false;s.events[i].reason=reason.trim();return true}
 return {snapshot:snap,vitals,start,pause,finish,reset,step,act,annotate};
};
