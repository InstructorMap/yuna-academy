import {PRACTICE_CASES as cases} from '../../acsa/assets/clinical-cases.mjs'
import {advanceProfile,initProfile} from '../../acsa/assets/profile-physiology.mjs'
import {writeFileSync} from 'node:fs'
if(cases.length!==50||new Set(cases.map(x=>x.id)).size!==50)throw Error("catalog")
const result=cases.map(scenario=>{
 const s={...scenario,scenario,physiology:{oxygenEffect:0,bloodLossIndex:0},equipment:{},clinical:{procedures:{}}}
 initProfile(s)
 const timeline=[]
 for(let i=0;i<=600;i++){
  if(i)advanceProfile(s)
  if(i%5===0)timeline.push([s.hr,s.sbp,s.dbp,s.spo2,s.rr,s.temp,s.stress||0].map(x=>+x.toFixed(3)))
 }
 return {...scenario,timeline}
})
writeFileSync('catalog.gd','extends RefCounted\nconst ITEMS='+JSON.stringify(result)+'\n')
writeFileSync('history.json',JSON.stringify(cases.map(c=>c.patient_history)))
