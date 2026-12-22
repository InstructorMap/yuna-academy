import test from "node:test";
import assert from "node:assert/strict";
import {isPublicAppFile} from "../scripts/stage-policy.mjs";
test("bundle official Kokoro voices and the public editorial pilot only",()=>{
 for(const p of ["acsa/assets/kokoro-core.mjs","acsa/assets/kokoro-client.mjs","acsa/assets/kokoro-worker.mjs","acsa/editorial/index.html","acsa/editorial/assets/apollo.webp","acsa/editorial/assets/sophia.webp","acsa/editorial/assets/acsa-logo.png","acsa/editorial/audio/capitulo-piloto-kokoro.mp3","acsa/editorial/materiales/ACSA_Manual_Capitulo_Piloto.pdf","acsa/editorial/materiales/ACSA_Pocket_10_fichas_piloto.pdf"])assert.ok(isPublicAppFile(p),p);
 for(const p of ["acsa/editorial/materiales/other.pdf","acsa/editorial/materiales/contenido.json","acsa/editorial/assets/generar_pdf.py","acsa/editorial/assets/manifest.json","acsa/editorial/private_materials/hidden.pdf","acsa/private/course.pdf","acsa/assets/secrets/config.js","acsa/assets/private-data/students.json","acsa/assets/other.pdf"])assert.ok(!isPublicAppFile(p),p);
});

 test("public discovery pages and personal payments are staged",()=>{for(const p of ["acsa/formaciones/index.html","acsa/conocimiento/index.html","acsa/regisa/index.html","acsa/regisa/assets/regisa.css","acsa/mis-pagos.html"])assert.ok(isPublicAppFile(p),p)});

test("XR runtime included, QA and SQL excluded",()=>{
 for(const f of ["assets/sim-ui.mjs","assets/sim-engine.mjs","assets/xr-studio.mjs","assets/xr-scenario-editor.mjs","assets/xr-replies.mjs","assets/physiology.mjs","assets/clinical-dialogue.mjs","assets/private-gate.mjs","assets/voice.js"])assert.ok(isPublicAppFile("acsa/"+f));
 for(const f of ["tests/xr-endurance.mjs","database/xr_assessment_v1.sql",".env"])assert.equal(isPublicAppFile("acsa/"+f),false);
});
