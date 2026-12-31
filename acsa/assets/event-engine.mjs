// Training-only events. Thresholds are fictional scenario settings, NOT clinical alarm standards.
export function createEventEngine(){let generation=null,lastPhase=null,lastAlert="",lastGuide=0,lastEventCount=0;return {update(s,v,mode,gen){
 if(gen!==generation){generation=gen;lastPhase=null;lastAlert="";lastGuide=0;lastEventCount=0}
 const running=s.phase==="running",events=s.events||[],lastActivity=events.filter(e=>e.action!=="inicio"&&e.action!=="fin").at(-1);let effects=[];
 if(running&&lastPhase==="running"&&events.length>lastEventCount){effects=events.slice(lastEventCount).filter(e=>/^(monitor_on|monitor_off|oxygen_on|oxygen_off|bag_open|bag_close|defib_on|defib_off|control|reevaluar|recursos|pulse_check|pressure_check|ventilate|ventilate_off|splint_apply)$/.test(e.action)).map(e=>e.action)}
 lastEventCount=events.length;lastPhase=s.phase;
 if(!running){lastAlert="";return {running:false,monitor:false,alarm:false,alert:null,guide:false,effects:[]}}
 const alarm=s.equipment?.monitor===true&&(v.hr>=130||v.sbp<=90||v.spo2<=94),alarmLevel=alarm?(v.hr>=145||v.sbp<=80||v.spo2<=90?"high":"warning"):"none",stress=Number(s.stress)||0;
 const recent=[...(s.samples||[])].reverse().find(x=>x.t<=s.t-(s.scenario?.library?45:25));const improving=!!recent&&!s.bleeding&&((v.sbp>=recent.sbp+3&&v.hr<=recent.hr-3)||(s.scenario?.library&&v.spo2>=recent.spo2+2));
 const deteriorating=!!recent&&((v.sbp<=recent.sbp-3&&v.hr>=recent.hr+3)||v.spo2<=recent.spo2-3||stress>=(recent.stress??stress)+(s.scenario?.library ? .045 : .075));
 const educational=mode==="guided",kind=educational?(deteriorating?"deterioration":improving?"improvement":stress>=.45&&(s.bleeding||s.scenario?.library)?"warning":""):"";
 const alert=kind==="deterioration"?{kind,title:s.scenario?"El paciente está empeorando":"Daniel está empeorando",text:"Revisá tus observaciones y prioridades."}:kind==="improvement"?{kind,title:"Evolución favorable simulada",text:"Compará las mediciones y reevaluá."}:kind==="warning"?{kind,title:"El caso sigue evolucionando",text:"Contrastá los hallazgos registrados."}:null;
 const alertChanged=kind!==lastAlert;lastAlert=kind;const idle=s.t-(lastActivity?.t??0);const guide=educational&&idle>=35&&s.t-lastGuide>=45;if(guide)lastGuide=s.t;
 return {running,guideEligible:educational&&idle>=35,monitor:s.equipment?.monitor===true,oxygen:s.equipment?.oxygen===true,alarm,alarmLevel,rr:v.rr,alert,alertChanged,guide,effects,hr:v.hr,spo2:v.spo2};
 }}}