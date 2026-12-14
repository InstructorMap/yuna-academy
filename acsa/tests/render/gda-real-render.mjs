// Actual PDF-lib and QR libraries. Synthetic names and a deliberately unregistered QR only.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createRequire,stripTypeScriptTypes} from "node:module";
const req=createRequire(join(process.env.GDA_RENDER_DEPS,"package.json"));
const {PDFDocument,StandardFonts,rgb,degrees}=req("pdf-lib"),QRCode=req("qrcode");
const source=readFileSync(new URL("../../edge/acsa-gda-issue/index.ts",import.meta.url),"utf8").replace(/^import .*$/gm,"");
const a=source.indexOf("async function rpc(");assert.ok(a>0);
// pdf-lib validates Array with instanceof; keep test and library in the same realm.
const render=Function("Deno","PDFDocument","StandardFonts","rgb","degrees","QRCode",stripTypeScriptTypes(source.slice(0,a),{mode:"strip"})+"\nreturn render;")({env:{get:()=>""}},PDFDocument,StandardFonts,rgb,degrees,QRCode);
const courses=[{"id":"ciencias","title":"Fundamentos de ciencias de la salud","hours":80,"units":3},{"id":"deportivo","title":"Paramédico Deportivo","hours":50,"units":4},{"id":"geriatria","title":"Emergencias geriátricas","hours":20,"units":3},{"id":"imv","title":"Gestión de Incidentes con Múltiples Víctimas","hours":24,"units":3},{"id":"instructor","title":"Instructor de emergencias: didáctica y simulación","hours":40,"units":3},{"id":"obstetricia","title":"Emergencias obstétricas","hours":24,"units":3},{"id":"pap","title":"Primeros auxilios psicológicos","hours":12,"units":3},{"id":"paramedico","title":"Paramédico Profesional","hours":1200,"units":12},{"id":"pediatria","title":"Emergencias pediátricas y neonatales","hours":40,"units":3},{"id":"pru","title":"Primer Respondiente Urbano","hours":24,"units":4},{"id":"rcp","title":"RCP, DEA y Primeros Auxilios","hours":12,"units":3},{"id":"rescate","title":"Rescate urbano y vehicular: coordinación sanitaria","hours":24,"units":3},{"id":"roe","title":"Radiooperador de Emergencias","hours":50,"units":12},{"id":"sva","title":"Soporte Vital Avanzado","hours":40,"units":3},{"id":"tecc","title":"Medicina Táctica Urbana (TECC)","hours":50,"units":4},{"id":"trauma","title":"Atención del Trauma Prehospitalario","hours":40,"units":3}];
const dir=mkdtempSync(join(tmpdir(),"acsa-render-"));
const code="00000000-0000-4000-8000-000000000000",qrUrl="https://yuna-academy.vercel.app/acsa/gda-verificar.html?code="+code;
function run(cmd,args){const r=spawnSync(cmd,args,{encoding:"utf8",timeout:30000});assert.equal(r.status,0,r.stderr);return r.stdout}
try{
 run("python3",["-c","from PIL import Image,ImageDraw; import sys; d=sys.argv[1]; im=Image.new('RGB',(100,150),'#ccddee'); ImageDraw.Draw(im).text((5,30),'FIXTURE',fill='black'); im.save(d+'/photo.jpg'); im=Image.new('RGBA',(160,40),'white'); ImageDraw.Draw(im).text((5,5),'SIN FIRMA - PRUEBA',fill='black'); im.save(d+'/signature.png')",dir]);
 const photo=new Uint8Array(readFileSync(join(dir,"photo.jpg"))),sig=new Uint8Array(readFileSync(join(dir,"signature.png")));
 for(const c of courses){
  const data={holder:"PRUEBA SIN VALIDEZ",course:c,completed:true,units:Array.from({length:c.units},(_,i)=>({unit:i+1,title:"Unidad "+(i+1)+" - Evidencia de prueba",activities:[{title:"Evaluación sintética",grade:80}]})),photo,academic:sig,general:sig,approvedAt:"2026-01-01T00:00:00Z",reservedAt:"2026-01-01T00:00:00Z",code,qrUrl};
  const faces=[];const bytes=await render(data,"credencial",faces),pdf=await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(),2,c.id);assert.equal(faces.length,2,c.id);assert.ok(Math.abs(pdf.getPage(0).getWidth()-242.646)<.01,c.id);assert.ok(faces[0].includes("PRUEBA SIN VALIDEZ"),c.id);
  const retry=await render(data,"credencial",[]);assert.deepEqual(Buffer.from(bytes),Buffer.from(retry),c.id+" deterministic retry");
  const full=await PDFDocument.load(await render(data,"all"));assert.ok(full.getPageCount()>=4,c.id);
  const file=join(dir,c.id+".pdf");writeFileSync(file,bytes);const prefix=join(dir,c.id);
  run("pdftoppm",["-f","1","-l","1","-r","300","-png",file,prefix]);
  const png=prefix+"-1.png";const decoded=run("zbarimg",["--quiet","--raw",png]).trim();assert.equal(decoded,qrUrl,c.id+" QR readable");
  console.log("Actual GDA render and QR:",c.id);
 }
 console.log("GDA real renderer: "+courses.length+" courses, PDF dimensions, deterministic retry and decoded QR passed");
}finally{rmSync(dir,{recursive:true,force:true})}
