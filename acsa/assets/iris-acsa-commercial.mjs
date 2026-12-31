import {editorialGuide} from "./iris-editorial.mjs?v=1";
// ACSA public guidance. Private messages never become URLs or analytics.
const norm=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const aliases={paramedico:"paramedico|paramedicos",deportivo:"deportiv",roe:"radio ?operador",tecc:"tactic",pap:"psicologic",rcp:"primeros auxilios|dea",pru:"primer respondiente",geriatria:"geriat",obstetricia:"obstetr",pediatria:"pediatr|neonat",imv:"multiples victimas",sva:"soporte vital",instructor:"instructor",ciencias:"ciencias de la salud"};
function match(q,rows){
 const exact=rows.find(c=>q===norm(c.id)||q===norm(c.title))||rows.find(c=>q.includes(norm(c.title)));
 if(exact)return exact;
 return rows.find(c=>c.id!=="paramedico"&&c.id!=="rcp"&&((" "+q+" ").includes(" "+c.id+" ")||(aliases[c.id]&&new RegExp(aliases[c.id]).test(q))))
 || rows.find(c=>c.id==="rcp"&&/\brcp\b|\bdea\b|primeros auxilios/.test(q))
 || rows.find(c=>c.id==="paramedico"&&/paramedic/.test(q));
}
export function advisor(){
 let course;
 const editorial=editorialGuide(globalThis.location?.pathname);
 return (result,query="",knowledge={})=>{
 const q=norm(query),rows=knowledge.courses||[],intent=result.intent;
 if(intent==="private-input"||/\d{6,}|@/.test(query))return {intent:"private-input",text:"Por seguridad, no ingreses datos personales, contraseñas ni información de pacientes. Podés preguntar por el nombre de un curso.",choices:[["home","Volver al inicio"]]};
 const info=editorial(query);
 if(info)return {intent:"editorial",text:info.text,links:info.links,choices:[...info.links.map(([label],i)=>["press-"+i,label]),["whatsapp","Consultar por WhatsApp"],["home","Inicio"]]};
 if(/partners?|afiliado|comision/.test(q))return {intent:"partners",text:"Podés solicitar el ingreso al programa de Partners. La aprobación es individual. Las comisiones requieren cobros verificados y al menos 15 días de retención. Los partners aprobados con saldo disponible pueden solicitar retiros desde $20.000 ARS. La transferencia requiere revisión manual.",choices:[["benefits-route","Conocer el programa"],["home","Inicio"]]};
 if(/flexib|pagar por partes|pago por partes|pagar.*bloque|pago.*bloque|fraccion|desbloque|10 mil|10000/.test(q))return {intent:"flexible",course,text:"Con el plan flexible de Paramédico, abonás una inscripción de $75.000 y después avanzás a tu ritmo, con bloques desde $10.000. Cada módulo tiene tres bloques de $10.000 y tres de $15.000. La GDA son $75.000 al finalizar. Esta modalidad es sin descuento ni Coins. IRIS orienta: no confirma pagos ni habilita material. Consultá la disponibilidad en Mi plan.",choices:[["flexible-route","Ver plan flexible de Paramédico"],["tariffs-route","Ver otros aranceles"],["home","Volver al inicio"]]};
 if(/rewards|\bcoins?\b|embajador|recomend|referid/.test(q))return {intent:"rewards",course,text:"Los alumnos habilitados pueden compartir su enlace desde Rewards. Quien recibe la invitación puede registrar la recomendación con una inscripción pendiente. La emisión depende de metas verificadas, recaudación y presupuesto aprobado. Podés usar saldo disponible en cuotas elegibles hasta el 20 %.",choices:[["rewards-route","Abrir ACSA Rewards"],["tariffs-route","Ver aranceles"],["home","Volver al inicio"]]};
 const found=match(q,rows);
 if(["home","farewell"].includes(intent)&&!found&&!q.match(/curso|cuota|precio|whatsapp/)){course=null;return intent==="home"?{...result,choices:[...result.choices,["authors-route","Publicar con ACSA"],["store-route","Tienda editorial"],["ropi-route","Registrar una obra"],["rewards-route","ACSA Rewards"],["flexible-route","Paramédico · plan flexible"],["whatsapp","Hablar con ACSA por WhatsApp"]]}:result}
 if(found)course=found;
 if((/que cursos|ver cursos|otro curso|cambiar curso/.test(q))&&!found)course=null;
 const c=course,n=c&&knowledge.plans?.[c.id];
 const answer=(text,choices=[])=>({intent,text,course:c,choices:[...choices,["team-consult","Consultar al equipo"],["whatsapp","Hablar con ACSA por WhatsApp"],["home","Volver al inicio"]]});
 const fees=["tariffs-route",c?"Ver arancel e inscribirme":"Consultar aranceles"];
 const catalog=["catalog-route",c?"Ver programa":"Ver todos los programas"];
 const login=["campus-route","Ingresar o crear mi cuenta"];
 const plan=n?("El plan mensual de "+c.title+" tiene "+n+(n===1?" cuota académica.":" cuotas académicas.")+" "):"";
 if(found&&q===norm(found.title))return answer(c.title+" · "+Number(c.hours).toLocaleString("es-AR")+" horas. "+plan+"Consultá los módulos, modalidad y requisitos en el programa.",[catalog,fees]);
 if(/whats|asesor|hablar con|humano|contacto|persona real|soporte(?! vital)|no pude pagar|rechaz|ya pague|comprobante/.test(q)||intent==="human")return answer("Podés continuar con el equipo de ACSA. WhatsApp abre un borrador que podés revisar antes de enviarlo. No se comparte el chat.");
 if(/gda|diploma|analitico|legajo/.test(q))return answer("La Gestión Documental Académica (GDA) comprende diploma institucional, informe analítico y credencial digital. Requiere aprobación académica y cumplir las condiciones económicas. Es formación privada sin habilitación profesional.",[["gda-route","Mi legajo GDA"],["gda-verify-route","Verificar GDA"]]);
 if(intent==="verify"||/certific|titulo|validez|habilita/.test(q))return answer("Las capacitaciones de ACSA son privadas. El certificado está sujeto a aprobación académica y no equivale a un título oficial ni a una matrícula profesional.",[["gda-verify-route","Verificar GDA"],["verify-route","Verificar constancia"]]);
 if(/beneficio|bonific|descuento|bombero|referid|beca/.test(q))return answer("El pago total tiene un 20 % de descuento. Los beneficios por elegibilidad requieren aprobación y no se acumulan. Verificá tu cotización antes de pagar.",[fees]);
 if(intent==="fees"||/precio|cuota|arancel|pago|pagar|cuesta|sale|valor|costo|cuanto vale/.test(q)&&!/cuanto dura/.test(q)){
 if(!/cuanto dura|cuantas horas/.test(q))return answer(plan+"En el plan mensual primero abonás la inscripción. Las cuotas se pagan por separado y la GDA al finalizar. También podés elegir pago total. Podés ver precios de referencia sin registro. Ingresá para confirmar tu plan."+(c?"":" Decime qué curso te interesa para consultar sus cuotas."),[fees,login]);
 }
 if(intent==="individual"||/anot|inscri|matricul|requisit/.test(q))return answer((c?"Para inscribirte en "+c.title+", ingresá":"Ingresá")+" con tu cuenta verificada o creala en Mi campus. Elegí la formación, revisá el plan y seguí a Mercado Pago. Confirmá el estado en Mis obligaciones antes de repetir un pago.",[fees,login]);
 if(c&&(found||/duracion|dura|horas|temario|modulos|programa/.test(q)))return answer(c.title+" · "+Number(c.hours).toLocaleString("es-AR")+" horas. "+plan+"En el programa podés consultar los módulos y los requisitos.",[catalog,fees]);
 if(intent==="education-catalog"||/curso|formacion|catalogo|programas/.test(q))return answer("¿Qué te interesa estudiar? Podés elegir una formación o escribir su nombre.",[["ask-paramedico","Paramédico Profesional"],["ask-rcp","RCP y DEA"],["ask-roe","Radiooperador de Emergencias"],catalog]);
 if(intent==="institution"||intent==="unrecognized"||result.choices.some(([id])=>id==="contact-route"))return answer("Puedo orientarte sobre cursos, inscripción, cuotas, certificados, libros y publicaciones. También podés consultar directamente al equipo.",[catalog,fees]);
 return result;
 };
}
