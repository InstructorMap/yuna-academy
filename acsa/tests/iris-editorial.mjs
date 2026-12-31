import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {editorialGuide} from "../assets/iris-editorial.mjs";
import {advisor} from "../assets/iris-acsa-commercial.mjs";
const read=path=>readFileSync(new URL(path,import.meta.url),"utf8");
assert.equal(read("../assets/iris-editorial.mjs"),read("../../regisa/assets/iris-editorial.mjs"));
for(const page of ["/","/editorial/index.html","/editorial/autores.html","/editorial/panel.html","/obras.html"]){
 const ask=editorialGuide(page);
 for(const [q,match,dest] of [
 ["Quiero publicar mi tesis",/resumen/,"panel.html#proponer"],
 ["¿Y cuánto sale?",/350.000.*590.000.*890.000/,"#publicar"],
 ["plan multimedia",/narración/,"plan=multimedia"],
 ["regalías",/70 %.*30 %.*netos/,"panel.html"],
 ["revisión técnica",/195.000/,"#calcular"],
 ["corrección editorial",/5.800/,"#calcular"],
 ["¿cuánto cuesta registrar un libro?",/49.000.*85.000/,"#aranceles"],
 ["¿cómo verifico el QR?",/privado/,"#verificar"],
 ["ACSA editorial DNDA",/No acredita aprobación/,"obras.html"],
 ["quiero comprar un libro",/Mercado Pago/,"#coleccion"],
 ["mi biblioteca",/acreditarse/,"biblioteca.html"]]){
 const a=ask(q);assert.match(a.text,match,q);assert.ok(a.links[0][1].includes(dest),q)}
 assert.equal(ask("precio del curso de paramédico"),undefined);
 assert.equal(ask("cuánto cuesta"),undefined);
}
assert.equal(advisor()({intent:"private-input"},"publicar mi libro 12345678").intent,"private-input");
console.log("Iris editorial OK");
