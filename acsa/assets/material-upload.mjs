export const MAX_FILE_BYTES=50000000;
export const FORMATS=Object.freeze({pdf:["pdf","application/pdf"],pptx:["pptx","application/vnd.openxmlformats-officedocument.presentationml.presentation"],ppt:["ppt","application/vnd.ms-powerpoint"],docx:["docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document"],doc:["doc","application/msword"],mp4:["mp4","video/mp4"],audio:["mp3","audio/mpeg"]});
export function materialKind(format){return format==="mp4"?"video":format}
export async function validateFile(file,format){
const spec=FORMATS[format];if(!spec||!file||!file.size||file.size>MAX_FILE_BYTES||!file.name.toLowerCase().endsWith("."+spec[0]))throw Error("Seleccioná un archivo del formato indicado, de hasta 50 MB.");
const b=new Uint8Array(await file.slice(0,16).arrayBuffer()),text=new TextDecoder().decode(b);
if(format==="pdf"&&!text.startsWith("%PDF-"))throw Error("El archivo no tiene cabecera PDF válida.");
if(["docx","pptx"].includes(format)&&!(b[0]===80&&b[1]===75&&b[2]===3&&b[3]===4))throw Error("El archivo no tiene estructura Office moderna válida.");
if(["doc","ppt"].includes(format)&&![208,207,17,224,161,177,26,225].every((v,i)=>b[i]===v))throw Error("El archivo no tiene estructura Office clásica válida.");
if(format==="mp4"&&String.fromCharCode(...b.slice(4,8))!=="ftyp")throw Error("El archivo no tiene cabecera MP4 válida.");
if(format==="audio"&&!(text.startsWith("ID3")||(b[0]===255&&(b[1]&224)===224)))throw Error("El archivo no tiene cabecera MP3 válida.");
return spec;
}
export function validateLink(value){const u=new URL(value);if(u.protocol!=="https:"||u.username||u.password||u.href.length>2000)throw Error("Ingresá una URL HTTPS válida.");return u.href}
export async function uploadMaterial(db,file,path,mime,onProgress=()=>{}){
if(file.size<=6*1024*1024){onProgress(0);const r=await db.storage.from("acsa-private-pdf").upload(path,file,{contentType:mime,upsert:false});if(r.error)throw r.error;onProgress(100);return}
const {data,error}=await db.auth.getSession();if(error||!data.session?.access_token)throw Error("Sesión vencida. Volvé a ingresar.");
const {Upload}=await import("https://cdn.jsdelivr.net/npm/tus-js-client@4.3.1/+esm");
await new Promise((resolve,reject)=>{const upload=new Upload(file,{endpoint:"https://mlqnagmbbtmcounefmvz.storage.supabase.co/storage/v1/upload/resumable",retryDelays:[0,1000,3000,5000,10000],headers:{authorization:"Bearer "+data.session.access_token,"x-upsert":"false"},uploadDataDuringCreation:true,removeFingerprintOnSuccess:true,storeFingerprintForResuming:false,chunkSize:6*1024*1024,metadata:{bucketName:"acsa-private-pdf",objectName:path,contentType:mime,cacheControl:"3600"},onError:reject,onProgress:(sent,total)=>onProgress(Math.round(sent/total*100)),onSuccess:()=>{onProgress(100);resolve()}});upload.start()});
}
