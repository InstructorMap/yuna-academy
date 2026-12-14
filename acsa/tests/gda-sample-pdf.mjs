import assert from "node:assert/strict";
import {buildSamplePdf} from "../assets/gda-sample-pdf.mjs";
const course={id:"tecc",title:"Medicina Táctica Urbana (TECC)",hours:50},units=Array.from({length:12},(_,i)=>({title:"Módulo "+(i+1)+" · Evaluación clínica y razonamiento prehospitalario"}));
for(const [kind,count] of [["all",4],["diploma",1],["analitico",1],["credencial",2]]){
 const b=buildSamplePdf({course,units,kind}),s=new TextDecoder().decode(b);assert.ok(s.startsWith("%PDF-1.4"));assert.match(s,new RegExp("/Type /Pages /Count "+count+"\\b"));
 const x=Number(s.match(/startxref\n(\d+)/)[1]);assert.equal(s.slice(x,x+4),"xref");
 const offsets=s.slice(x).split("\n").filter(l=>/^\d{10} 00000 n /.test(l));for(const [i,l] of offsets.entries())assert.ok(s.slice(Number(l.slice(0,10))).startsWith((i+1)+" 0 obj"));
 if(kind==="credencial")assert.equal((s.match(/\/MediaBox \[0 0 242\.646 153\.071\]/g)||[]).length,2);
 assert.match(s,/4d5545535452412053494e2056414c4944455a/);
}
assert.throws(()=>buildSamplePdf({course,units,kind:"issued"}));
assert.throws(()=>buildSamplePdf({course:{...course,hours:0},units}));
console.log("GDA sample PDF: four formats, card dimensions, xref integrity and sample markers passed");