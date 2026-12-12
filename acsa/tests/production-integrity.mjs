import assert from "node:assert/strict";
import {readFileSync,existsSync,readdirSync} from "node:fs";
import {fileURLToPath} from "node:url";
import path from "node:path";
import vm from "node:vm";
const root=fileURLToPath(new URL("../",import.meta.url));
const read=p=>readFileSync(path.join(root,p),"utf8");
const json=p=>JSON.parse(read(p));
const ctx=vm.createContext({window:{}});
for(const p of ["exam-engine.js","sim-center-engine.js","sim-center-data.js","tutor-engine.js","tutor-data.js"])vm.runInContext(read("assets/"+p),ctx,{filename:p});
const {ACSAExamEngine:E,ACSASimEngine:S,ACSASimCenter:D,ACSATutorEngine:T,ACSATutorData:TD}=ctx.window;
const catalog=json("assets/library-catalog.json"),curr=json("assets/curriculum-v1.json"),exam=json("assets/exam-bank.json"),media=json("assets/audiovisual-catalog.json");
const ids=new Set(catalog.resources.map(r=>r.id));
assert.equal(ids.size,catalog.resources.length);
for(const r of catalog.resources.filter(r=>r.hosting==="local"))assert(existsSync(path.join(root,r.url)),r.url);
for(const p of curr.programs){assert.equal(p.totalHours,p.units.reduce((n,u)=>n+Object.values(u.hours).reduce((a,b)=>a+b,0),0));for(const u of p.units)for(const id of [...u.requiredDraft,...u.supplemental,...(u.audiovisual||[])])assert(ids.has(id),id)}
for(const q of [...exam.bank,...exam.cases.flatMap(c=>c.stages)]){assert(q.options[q.correct]);for(const id of q.refs)assert(ids.has(id),id)}
for(const r of media.records)assert(ids.has(r.id),r.id);
for(const p of readdirSync(root).filter(p=>p.endsWith(".html"))){for(const m of read(p).matchAll(/(?:href|src)=["'](\.\/[^"'#?]*)(?:[?#][^"']*)?["']/g)){const f=path.resolve(root,m[1]);assert(f.startsWith(root)||f===path.resolve(root),p+": "+m[1]);assert(existsSync(f),p+": "+m[1])}}
for(const [mode,n] of Object.entries({module:8,roe:12,partial1:18,partial2:18,final:36})){for(let i=0;i<20;i++){const q=E.build(exam.bank,mode,1+i%12);assert.equal(q.length,n);assert.equal(new Set(q.map(x=>x.id)).size,n);assert(q.every(x=>x.options[x.correct]===exam.bank.find(y=>y.id===x.id).options[exam.bank.find(y=>y.id===x.id).correct]));assert.equal(E.score(q,q.map(x=>x.correct)).passed,true);assert.equal(E.score(q,[]).passed,false);if(mode==="final")assert.equal(new Set(q.map(x=>x.module)).size,12)}}
for(const c of [...D.cases,...D.dispatch]){let state={i:0,score:0,done:false,history:[]};for(const s of c.stages)state=S.advance(state,c,s.correct);assert.equal(state.score,c.stages.length);assert(state.done);assert.equal(S.advance(state,c,0),null)}
for(const r of D.rhythms)for(let i=0;i<600;i++)assert(Number.isFinite(S.wave(r.id,i/100)));
for(const p of TD.programs)for(const u of p.units)for(const who of ["apollo","sophia"])assert(T.response(u,who,"Fundamento una decisión",0,"debate").text);
console.log("ACSA: integridad curricular, referencias, enlaces, evaluación, simulación y tutoría OK");
