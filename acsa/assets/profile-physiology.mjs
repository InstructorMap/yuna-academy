// Synthetic causal profiles. All rates and coefficients are arbitrary model
// parameters used for deterministic training tests; no validated medical values.
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const approach=(a,b,k)=>a+(b-a)*k;
const keys=["hr","sbp","dbp","spo2","rr","etco2","temp"];
const ranges=[[35,220],[35,220],[15,150],[60,100],[4,60],[5,75],[30,42]];
// Directional perturbations at maximum burden, keyed by physiological family.
const profiles={
 hemorrhage:{drift:[34,-42,-26,-5,9,-10,-.5],support:0},
 airway:{drift:[24,-16,-9,-24,12,17,0],support:1},
 respiratory:{drift:[22,-12,-6,-20,13,11,.2],support:1},
 cardiac:{drift:[28,-34,-18,-7,9,-6,0],support:.15},
 neuro:{drift:[-10,22,11,-7,-6,8,.1],support:.1},
 shock:{drift:[35,-44,-29,-8,12,-12,.9],support:.15},
 metabolic:{drift:[21,-15,-9,-4,7,-3,.2],support:.1},
 toxic:{drift:[-24,-25,-14,-21,-11,16,-.4],support:.8},
 thermal:{drift:[22,-20,-12,-3,7,-4,1.4],support:.05},
 trauma:{drift:[12,-5,-3,-1,5,-1,0],support:0}
};
export const PROFILE_MODEL="acsa-synthetic-profiles/2";
export function hasProfile(id){return Object.hasOwn(profiles,id)}
export function initProfile(s){s.physiologyModel=PROFILE_MODEL;s.physiology.burden=0;s.physiology.support=0;s.physiology.baseline=Object.fromEntries(keys.map(k=>[k,s[k]]))}
export function advanceProfile(s){
 const profile=profiles[s.scenario.clinical_profile],p=s.physiology,rate=clamp(Number(s.scenario.progression)||.0015,.0001,.01);
 if(s.bleeding)p.bloodLossIndex=clamp(p.bloodLossIndex+rate);
 // Bleeding control prevents new loss, not instant restoration. Other illnesses
 // continue to evolve. A contact is never a cure; only selected support affects the signal.
 if(s.scenario.clinical_profile==="hemorrhage")p.burden=clamp(p.burden+(s.bleeding?rate:0));
 else p.burden=clamp(p.burden+rate*(s.scenario.clinical_profile==="trauma"?.30:1));
 const assisted=!!s.clinical.procedures.ventilate?.active,oxygen=!!s.equipment.oxygen;
 p.oxygenEffect=approach(p.oxygenEffect,oxygen?1:0,.04);s.oxygenEffect=p.oxygenEffect;
 p.support=approach(p.support,assisted?profile.support:0,.06);
 const burden=p.burden, effective=clamp(burden-p.support*.23), thermalSign=s.scenario.clinical_profile==="thermal"&&p.baseline.temp<36?-1:1;
 const relief=p.oxygenEffect*profile.support*2.5+p.support*7;
 keys.forEach((k,i)=>{let target=p.baseline[k]+profile.drift[i]*burden*(k==="temp"?thermalSign:1);
 if(k==="spo2")target+=relief;if(k==="etco2")target-=Math.sign(profile.drift[i])*p.support*4;if(k==="rr")target-=Math.sign(profile.drift[i])*p.support*3;
 s[k]=approach(s[k],clamp(target,...ranges[i]),.09)});
 s.dbp=Math.min(s.dbp,s.sbp-1);
 s.stress=effective;s.clinical.burden=effective;
 s.clinical.rhythm=s.scenario.id==="cardiac-3"||s.scenario.clinical_profile==="cardiac"&&burden>.65?"irregular":"regular";
 s.clinical.consciousness=effective>=.88&&s.scenario.clinical_profile!=="trauma"?"unresponsive":effective>=.55?"confused":"alert";
 return s;
}

// Illustrative waveform phase: non-uniform intervals, not an ECG rhythm model.
export function rhythmPhase(time,hr,rhythm="regular"){
 if(!Number.isFinite(time)||!Number.isFinite(hr))return 0;
 const x=time*clamp(hr,35,220)/60,warped=rhythm==="irregular"?x+.16*Math.sin(x*1.7)+.11*Math.sin(x*.41):x;
 return ((warped%1)+1)%1;
}
