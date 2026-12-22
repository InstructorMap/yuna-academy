// Synthetic educational surrogate, not Pulse or clinically calibrated.
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const approach=(a,b,k)=>a+(b-a)*k;
export const PHYSIOLOGY_ID="acsa-trauma-surrogate/1";
export function initialPhysiology(){return {bloodLossIndex:0,compensation:0,perfusionDebt:0,oxygenEffect:0}}
export function advancePhysiology(s){
 const p=s.physiology;if(s.bleeding)p.bloodLossIndex=clamp(p.bloodLossIndex+(s.scenario?.progression??.003));const loss=p.bloodLossIndex;
 p.compensation=approach(p.compensation,clamp(loss*1.65),.055);
 p.perfusionDebt=clamp(p.perfusionDebt+(loss>.35?(loss-.35)*.0025:0)-(s.bleeding?0:Math.max(0,.35-loss)*.001));
 p.oxygenEffect=approach(p.oxygenEffect,s.equipment.oxygen?1:0,.035);s.oxygenEffect=p.oxygenEffect;
 s.stress=clamp(loss*.75+p.perfusionDebt*.35+p.compensation*.15);
 const collapse=clamp((loss-.72)/.28),debt=p.perfusionDebt;
 const target={hr:108+34*p.compensation+14*loss-30*collapse,sbp:104-46*loss-12*debt+5*p.compensation,dbp:70-32*loss-7*debt+3*p.compensation,spo2:clamp(97-4*loss-3*debt+1.5*p.oxygenEffect,70,99),rr:24+9*loss+5*debt,etco2:35-12*loss-5*debt,temp:36.5-.25*loss};
 // Synthetic time courses for classroom comparison only.
 const model=s.scenario?.xr_model;
 if(["air","child","chest","neuro"].includes(model)){
  const drift=clamp(s.t*s.scenario.progression);
  s.stress=drift;
  if(model==="air"||model==="child"){target.spo2-=10*drift;target.rr+=9*drift}
  if(model==="chest"){target.hr+=18*drift;target.sbp-=14*drift}
  if(model==="neuro"){target.sbp+=12*drift;target.hr+=6*drift}
 }
 const defaults={hr:108,sbp:104,dbp:70,spo2:97,rr:24,etco2:35,temp:36.5};const ranges={hr:[35,220],sbp:[35,220],dbp:[15,150],spo2:[60,100],rr:[4,60],etco2:[5,75],temp:[30,42]};for(const k of Object.keys(target)){const offset=(s.scenario?.[k]??defaults[k])-defaults[k];s[k]=approach(s[k],clamp(target[k]+offset,...ranges[k]),.075)}s.dbp=Math.min(s.dbp,s.sbp-1);return s;
}
export function derivedVitals(v){return {map:Math.round((v.sbp+2*v.dbp)/3),shockIndex:Math.round(v.hr/Math.max(1,v.sbp)*100)/100}}

