import assert from "node:assert/strict";import {readFileSync} from "node:fs";import vm from "node:vm";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
for(const p of ["administracion","alumno","audiovisual","biblioteca","campus","centro-simulacion","comercial","creditos","editorial","evaluaciones","index","mentores","pagos","paramedico","programas","radiooperador","simulador","verificar-certificado"]){const html=read(p+".html");
 // The landing page uses the research portal revision. Other screens keep their own pinned revision.
 const styles=[...html.matchAll(/<link\b[^>]*href=["'][^"']*\/identity\.css\?v=(\d+)["'][^>]*>/g)].map(match=>match[1]);
 assert.deepEqual(styles,[p==="index"?"18":"17"],p+" identity stylesheet");
 assert(html.includes("logo-animated.svg?v=17"),p);assert(html.includes("acsa-identity-header"),p)}
for(const p of ["index","creditos","paramedico","biblioteca","audiovisual","editorial","programas","radiooperador","campus","alumno"]){const html=read(p+".html");assert.equal((html.match(/seasons\.js\?v=17/g)||[]).length,1,p);assert.equal((html.match(/seasons-premium\.js\?v=17/g)||[]).length,1,p)}
const match=read("assets/seasons.js").match(/function decorativeFallback\(now=Date\.now\(\)\)\{[\s\S]*?\}let loading=false/);assert(match);const fn=vm.runInNewContext("("+match[0].replace("let loading=false","")+")");
assert.equal(fn(Date.UTC(2026,11,1,2,59)),null);assert.equal(fn(Date.UTC(2026,11,1,3)).theme,"christmas");assert.equal(fn(Date.UTC(2026,11,12,3)).countdown,false);assert.equal(fn(Date.UTC(2026,11,26,3)),null);assert.equal(fn(Date.UTC(2027,0,1)),null);assert(fn(Date.UTC(2027,11,12)).decorative);
console.log("ACSA identity: 18 pages, 10 seasonal integrations and fallback dates OK");
