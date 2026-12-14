import {PDFDocument,StandardFonts,rgb,degrees} from "npm:pdf-lib@1.17.1";
import QRCode from "npm:qrcode@1.5.4";
const LOGO=["M291 231 257 314 279 314 287 295 319 295 327 315 350 314 313 231ZM302 252 313 279 292 279ZM70 231 34 314 56 315 65 295 97 295 105 314 128 314 92 231ZM81 252 92 279 70 280 70 278ZM228 230 216 232 206 238 202 242 199 248 197 255 198 261 200 268 205 273 216 278 238 285 241 288 242 293 239 296 236 298 232 299 225 299 215 295 206 288 194 301 200 307 208 312 219 315 232 316 244 313 250 310 256 305 259 300 262 295 262 290 262 283 260 277 255 272 248 268 221 260 218 256 218 252 222 248 232 247 242 250 251 256 262 244 256 238 248 234 240 231ZM159 230 150 231 142 234 134 238 128 244 124 251 120 258 118 267 118 276 119 283 122 292 130 304 138 310 144 313 153 315 162 316 172 314 182 309 189 302 195 292 180 285 174 292 165 298 156 298 148 295 142 288 138 280 137 271 140 261 143 255 146 252 154 248 159 247 167 248 174 253 179 259 194 249 188 241 180 235 169 231ZM191 132 185 134 182 138 182 141 190 146ZM196 102 197 124 208 118 211 114 211 112 210 110 206 106ZM178 74 176 78 176 81 177 84 182 89 191 93 191 72 186 72ZM172 24 172 70 170 70 142 53 136 57 141 57 141 64 138 72 132 79 126 82 126 92 156 110 124 129 121 135 116 142 126 160 127 155 130 149 138 141 141 145 144 151 146 163 170 148 171 194 213 194 214 148 238 162 239 152 242 145 246 141 254 150 258 160 268 142 262 134 258 128 229 110 257 92 257 82 252 79 245 72 243 65 242 58 248 57 242 53 214 70 212 70 212 24ZM193 46 198 48 201 51 202 54 201 58 196 62 196 96 211 104 214 106 216 111 216 116 212 121 206 125 196 130 196 160 194 162 192 161 191 160 191 152 180 146 177 141 177 137 178 134 183 130 191 126 191 99 177 91 172 86 170 81 172 74 176 70 182 67 191 66 191 62 186 59 185 54 188 49Z","M92 153 94 162 99 169 103 172 114 177 128 178 134 183 133 184 128 182 118 182 109 184 112 189 116 194 121 197 128 199 137 200 149 198 155 202 146 202 136 204 131 208 135 212 142 216 150 217 158 216 169 212 177 216 184 218 185 212 169 205 154 196 160 184 160 176 158 168 154 161 152 162 148 167 144 178 146 186 151 197 135 180 141 169 143 163 142 154 138 144 130 152 128 160 128 168 132 180 127 176 111 144 110 146 114 160 104 154ZM84 117 84 128 86 136 89 140 98 147 110 152 107 139 102 130 93 121ZM121 108 118 110 112 116 108 123 106 127 106 134 109 143 117 136 122 128 123 122 123 116ZM124 84 118 86 110 92 106 98 104 105 100 94 92 84 90 85 87 96 87 103 88 107 93 116 104 125 105 113 116 106 121 100 124 93ZM138 59 132 60 122 65 118 70 113 78 113 70 111 63 107 55 106 55 98 66 97 75 98 84 106 95 111 84 126 79 133 73 137 65ZM138 30 134 31 127 36 119 45 117 50 116 56 117 67 121 63 132 54 139 45 141 40 138 40Z","M46 350 Q192 298 337 350 Q192 318 46 350Z"];

const base=Deno.env.get("SUPABASE_URL")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const origins=new Set(["https://yuna-academy.vercel.app","https://acsaedu.com.ar","https://www.acsaedu.com.ar"]);
const uuid=(s:unknown):s is string=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const courseId=(s:unknown):s is string=>typeof s==="string"&&/^[a-z0-9-]{1,80}$/.test(s);
const mm=(n:number)=>n*72/25.4;
const legal="La presente documentación acredita la aprobación de una capacitación privada no formal impartida por ACSA, unidad educativa de ASARI SAS. No constituye título oficial ni habilitación profesional. No otorga, reemplaza ni sustituye matrículas, registros o autorizaciones profesionales exigidas por las autoridades competentes de cada jurisdicción.";
const navy=rgb(.035,.169,.314),deep=rgb(.02,.085,.16),gold=rgb(.76,.58,.22),red=rgb(.84,.1,.13),white=rgb(1,1,1),ink=rgb(.09,.17,.26),muted=rgb(.34,.42,.5);
function headers(req:Request){const o=req.headers.get("origin")||"";return {"Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Origin":origins.has(o)?o:"https://acsaedu.com.ar","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json"}}
function response(req:Request,body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:headers(req)})}
async function db(path:string,token=service){const r=await fetch(base+path,{headers:{apikey:service,Authorization:"Bearer "+token},signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error("db_"+r.status);return r.json()}
async function one(path:string){const rows=await db(path);if(!Array.isArray(rows)||rows.length!==1)throw Error("record_unavailable");return rows[0]}
async function asset(bucket:string,path:string){const r=await fetch(base+"/storage/v1/object/authenticated/"+bucket+"/"+path,{headers:{apikey:service,Authorization:"Bearer "+service},signal:AbortSignal.timeout(12000)});if(r.status===404||r.status===400)return null;if(!r.ok)throw Error("asset_unavailable");const b=new Uint8Array(await r.arrayBuffer());if(!b.length||b.length>1048576)throw Error("asset_size");return b}
function rows(text:string,font:any,size:number,width:number){const out:string[]=[];let line="";for(const word of String(text).split(/\s+/)){if(!word)continue;let rest=word;while(font.widthOfTextAtSize(rest,size)>width){if(line){out.push(line);line=""}let n=1;while(n<rest.length&&font.widthOfTextAtSize(rest.slice(0,n+1),size)<=width)n++;out.push(rest.slice(0,n));rest=rest.slice(n)}const candidate=line?line+" "+rest:rest;if(line&&font.widthOfTextAtSize(candidate,size)>width){out.push(line);line=rest}else line=candidate}if(line)out.push(line);return out}
function to64(bytes:Uint8Array){let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
function date(s:string){return new Date(s).toLocaleDateString("es-AR",{timeZone:"America/Argentina/Buenos_Aires"})}
async function render(data:any,kind:string){
 const doc=await PDFDocument.create(),regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
 const photo=data.photo?await doc.embedJpg(data.photo):null,academic=data.academic?await doc.embedPng(data.academic):null,general=data.general?await doc.embedPng(data.general):null;
 const matrix=QRCode.create(data.qrUrl,{errorCorrectionLevel:"M"}).modules;
 function page(w:number,h:number,back=false){const p=doc.addPage([w,h]);const rect=(x:number,y:number,width:number,height:number,color:any)=>p.drawRectangle({x,y:h-y-height,width,height,color});const line=(s:string,x:number,y:number,size:number,color=ink,f=regular)=>p.drawText(s,{x,y:h-y-size,size,font:f,color});const text=(s:string,x:number,y:number,width:number,size:number,color=ink,f=regular)=>{const a=rows(s,f,size,width);a.forEach((v,i)=>line(v,x,y+i*size*1.25,size,color,f));return y+a.length*size*1.25};
 const image=(img:any,x:number,y:number,width:number,height:number)=>{if(!img)return;const scale=Math.min(width/img.width,height/img.height);p.drawImage(img,{x:x+(width-img.width*scale)/2,y:h-y-(height+img.height*scale)/2,width:img.width*scale,height:img.height*scale})};
 const qr=(x:number,y:number,size:number)=>{rect(x,y,size,size,white);const cell=size/(matrix.size+8);for(let r=0;r<matrix.size;r++)for(let c=0;c<matrix.size;c++)if(matrix.get(r,c))rect(x+(c+4)*cell,y+(r+4)*cell,cell,cell,deep)};
 rect(0,0,w,h,back?deep:white);rect(0,0,w,3,gold);rect(0,h-3,w,3,gold);const m=w<300?7:25,hh=w<300?30:72;
 rect(m,m,w-2*m,hh,navy);rect(m,m+hh-2,w-2*m,2,gold);const side=hh-8,scale=side/384,lx=m+4,ly=h-m-4;rect(lx,m+4,side,side,white);
 p.drawSvgPath(LOGO[0],{x:lx,y:ly,scale,color:navy});
 p.drawSvgPath(LOGO[1],{x:lx,y:ly,scale,color:gold});
 const mirrored=LOGO[1].replace(/M[^Z]+Z/g,part=>{let index=0;return part.replace(/\d+/g,n=>String(index++%2===0?384-Number(n):Number(n)))});p.drawSvgPath(mirrored,{x:lx,y:ly,scale,color:gold});
 p.drawSvgPath(LOGO[2],{x:lx,y:ly,scale,color:red});
 line("ACSA",m+hh+5,m+2,w<300?12:28,white,bold);line("ASARI SAS",m+hh+5,m+(w<300?17:37),w<300?6:11,white);line("GDA",w-m-(w<300?29:73),m+4,w<300?11:22,gold,bold);
 if(w>=300)line("Gestión Documental Académica",m+hh+5,m+52,10,white);
 const stamp=(y:number)=>line(w<300?"ACSA · GDA · Documento institucional":"ACSA · GDA · Registro "+data.code,m,y,w<300?6.5:9,back?gold:navy,bold);
 return {p,w,h,rect,line,text,image,qr,stamp,m};
 }
 const title=data.course.title,holder=data.holder,hrs=data.course.hours;
 function ribbon(p:any,s:string,y:number,size:number){const n=rows(s,bold,size,p.w-p.m*2-14).length,hh=n*size*1.25+8;p.rect(p.m,y,p.w-p.m*2,hh,navy);p.rect(p.m,y,2,hh,gold);p.text(s,p.m+6,y+3,p.w-p.m*2-12,size,white,bold);return y+hh}
 function footer(p:any,y:number){p.image(academic,p.m,y,125,38);p.image(general,p.m+145,y,125,38);p.line("Dirección académica",p.m,y+40,9,muted);p.line("Dirección general",p.m+145,y+40,9,muted);p.qr(p.w-p.m-60,y-7,60);p.line("Verificación GDA",p.w-p.m-60,y+54,8,muted)}
 if(kind==="diploma"||kind==="all"){const p=page(mm(297),mm(210));p.line("DIPLOMA INSTITUCIONAL DIGITAL",25,120,25,navy,bold);p.line("Se deja constancia de la aprobación académica de",25,164,13);let y=p.text(holder,25,194,p.w-50,29,navy,bold);y=ribbon(p,title,Math.max(250,y+8),20);y=p.text("Carga registrada: "+hrs+" horas · Unidad horaria por confirmar",25,y+12,p.w-50,12);if(y+26>410)throw Error("diploma_overflow");p.line("Aprobación registrada: "+date(data.approvedAt),25,y+10,12,muted);footer(p,422);p.stamp(488);p.text(legal,25,512,p.w-50,8.5,muted)}
 if(kind==="analitico"||kind==="all"){let i=0;const units=data.units;do{const p=page(mm(210),mm(297));p.line("INFORME ANALÍTICO ACADÉMICO",25,112,19,navy,bold);let y=ribbon(p,title,144,14);y=p.text(holder,25,y+10,p.w-50,13,navy,bold);y=p.text("Carga registrada: "+hrs+" horas · Notas docentes en escala 0–100",25,y+5,p.w-50,10,muted)+15;
 p.rect(25,y,p.w-50,20,navy);p.line("Módulo y evidencia docente",31,y+4,10,white,bold);y+=23;
 const start=i;while(i<units.length){const u=units[i],detail=u.activities.length?u.activities.map((a:any)=>a.title+" — "+(a.grade===null?"Sin calificación":a.grade+"/100")).join(" · "):"Sin actividad evaluable asociada";const head=String(u.unit)+". "+u.title;const h=rows(head,bold,10,p.w-64).length*12.5+rows(detail,regular,9,p.w-64).length*11.25+12;
 if(y+h>p.h-172){if(i===start)throw Error("module_overflow");break}if(i%2===0)p.rect(25,y,p.w-50,h,rgb(.94,.96,.98));let yy=p.text(head,31,y+4,p.w-64,10,navy,bold);p.text(detail,31,yy+2,p.w-64,9);y+=h;i++}
 p.line("Calificaciones registradas por docentes · Sin promedio automático",25,p.h-166,9,muted);footer(p,p.h-142);p.stamp(p.h-77);p.text(legal,25,p.h-58,p.w-50,7.5,muted);
 }while(i<units.length)}
 if(kind==="credencial"||kind==="all"){const p=page(mm(85.6),mm(54));p.line("CREDENCIAL INSTITUCIONAL DE EGRESADO",7,42,7,navy,bold);const y=ribbon(p,title,52,7.3);p.rect(7,y+3,35,39,rgb(.9,.93,.96));p.image(photo,7,y+3,35,39);if(!photo)p.line("Sin foto",10,y+18,6,muted);const nameEnd=p.text(holder,47,y+3,p.w-91,7.4,navy,bold);if(nameEnd+12>p.h-17||y+47>p.h-17)throw Error("credential_overflow");p.line(hrs+" horas registradas",47,nameEnd+3,6,muted);p.qr(p.w-43,y+5,36);p.line("Verificar GDA",p.w-43,y+42,5,muted);p.stamp(p.h-13);
 const b=page(mm(85.6),mm(54),true);b.line("ALCANCE INSTITUCIONAL",7,42,8,gold,bold);if(b.text(legal,7,54,b.w-14,5.8,white)>b.h-28)throw Error("legal_overflow");b.line("ASARI SAS · No habilitante",7,b.h-25,6.5,white,bold);b.stamp(b.h-13)}
 doc.setTitle("ACSA GDA - Documentación institucional");doc.setAuthor("ASARI SAS");const stampDate=new Date(data.reservedAt);if(!Number.isFinite(stampDate.getTime()))throw Error("invalid_reservation_date");doc.setCreationDate(stampDate);doc.setModificationDate(stampDate);return doc.save();
}

async function rpc(name:string,body:unknown){const r=await fetch(base+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error("rpc_"+name);return r.json()}
async function digest(bytes:Uint8Array){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(b=>b.toString(16).padStart(2,"0")).join("")}
async function readStored(path:string){const r=await fetch(base+"/storage/v1/object/authenticated/acsa-gda-documents/"+path,{headers:{apikey:service,Authorization:"Bearer "+service},signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error("stored_file_unavailable");const bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length<100||bytes.length>20*1024*1024)throw Error("stored_file_invalid");return bytes}
async function uploadOrVerify(path:string,bytes:Uint8Array,expected:string){const r=await fetch(base+"/storage/v1/object/acsa-gda-documents/"+path,{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/pdf","x-upsert":"false"},body:bytes,signal:AbortSignal.timeout(25000)});if(!r.ok&&r.status!==409&&r.status!==400)throw Error("storage_write_failed");const stored=await readStored(path);if(await digest(stored)!==expected)throw Error("stored_file_hash_mismatch")}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:headers(req)});if(req.method!=="POST")return response(req,{error:"method"},405);
 try{
 const token=req.headers.get("authorization");if(!token?.startsWith("Bearer "))return response(req,{error:"auth_required"},401);
 let u:any;try{u=await db("/auth/v1/user",token.slice(7))}catch{return response(req,{error:"auth_required"},401)}
 if(!uuid(u?.id)||!u.email_confirmed_at||u.is_anonymous)return response(req,{error:"auth_required"},401);
 const admins=await db("/rest/v1/acsa_admins?select=user_id&user_id=eq."+u.id);if(admins.length!==1)return response(req,{error:"forbidden"},403);
 const b=await req.json();if(!["check","issue"].includes(b?.action)||!uuid(b.user_id)||!courseId(b.course_id))return response(req,{error:"invalid_request"},400);
 const gate=await one("/rest/v1/acsa_gda_release_control?select=issuance_enabled&singleton=eq.true");
 const j=await rpc("acsa_gda_issue_check",{p_user:b.user_id,p_course:b.course_id,p_admin:u.id});
 const ready=j.academic_ok===true&&j.finance_confirmed===true&&j.photo_available===true&&j.signatures_available===true&&j.evidence_complete===true;
 if(b.action==="check")return response(req,{enrollment_exists:j.enrollment_exists,academic_ok:j.academic_ok,finance_confirmed:j.finance_confirmed,photo_available:j.photo_available,signatures_available:j.signatures_available,unit_count:j.unit_count,unassigned_tasks:j.unassigned_tasks,modules_missing_evidence:j.modules_missing_evidence,evidence_complete:j.evidence_complete,issuance_enabled:gate.issuance_enabled===true,ready:ready&&gate.issuance_enabled===true});
 if(gate.issuance_enabled!==true)return response(req,{error:"issuance_disabled"},403);
 if(!ready||b.confirmation!=="CONFIRMAR EMISION GDA")return response(req,{error:"requirements_or_confirmation"},409);
 const reserved=await rpc("acsa_gda_reserve_issue",{p_user:b.user_id,p_course:b.course_id,p_admin:u.id});
 if(!uuid(reserved.package_id)||!uuid(reserved.code)||!reserved.holder_name||!reserved.course_title||!Number.isInteger(reserved.hours)||reserved.hours<=0||!Array.isArray(reserved.academic_evidence))throw Error("invalid_reserved_record");
 const [photo,academic,general]=await Promise.all([asset("acsa-gda-photos",b.user_id+"/photo.jpg"),asset("acsa-gda-signatures","academic.png"),asset("acsa-gda-signatures","general.png")]);
 if(!photo||!academic||!general)throw Error("required_assets_missing");
 const data={holder:reserved.holder_name,course:{title:reserved.course_title,hours:reserved.hours},completed:true,units:reserved.academic_evidence,photo,academic,general,approvedAt:reserved.certificate_issued_at,reservedAt:reserved.reserved_at,code:reserved.code,qrUrl:"https://yuna-academy.vercel.app/acsa/gda-verificar.html?code="+reserved.code};
 // Generate all four documents before writing. A partial upload is not published and requires review.
 const generated=[];
 for(const [kind,name] of [["diploma","diploma.pdf"],["analitico","analitico.pdf"],["credencial","credencial.pdf"],["all","gda.pdf"]]){const bytes=await render(data,kind);if(bytes.length<100||bytes.length>20*1024*1024)throw Error("invalid_pdf_size");generated.push({name,bytes})}
 const manifest:Record<string,string>={};for(const f of generated)manifest[f.name]=await digest(f.bytes);
 if(await rpc("acsa_gda_bind_manifest",{p_package:reserved.package_id,p_admin:u.id,p_manifest:manifest})!==true)throw Error("manifest_unconfirmed");
 for(const f of generated)await uploadOrVerify(reserved.package_id+"/"+f.name,f.bytes,manifest[f.name]);
 const result=await rpc("acsa_gda_finalize_issue",{p_package:reserved.package_id,p_admin:u.id});
 return response(req,result);
 }catch{return response(req,{error:"issuance_or_check_unavailable",message:"No se confirma una emisión. Revisar el registro y los archivos privados antes de reintentar."},422)}
});
