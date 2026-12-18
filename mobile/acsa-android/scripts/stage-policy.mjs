// Only approved public editorial assets are added; private course materials remain excluded.
const allowed=/\.(?:html|js|mjs|css|svg|png|jpe?g|webp|avif|gif|ico|woff2?|ttf|glb|gltf|bin|ktx2|wasm|mp3|ogg|wav|webm|mp4)$/i;
const excluded=/(^|\/)(?:\.|private[-_]data|private[-_]materials|secrets?|credentials?|backups?|tests?)(?:\/|$)/i;
export function isPublicAppFile(p){
 if(excluded.test(p))return false;
 if(p==="acsa/assets/vendor/three-r186/LICENSE")return true;
 if((/^acsa\/[^/]+\.html$/i.test(p)||p.startsWith("acsa/assets/"))&&allowed.test(p))return true;
 if(/^acsa\/(?:formaciones|conocimiento|regisa|partners)\//.test(p)&&allowed.test(p))return true;
 if(p==="acsa/editorial/index.html"||p==="acsa/editorial/assets/index.html"||p==="acsa/editorial/audio/capitulo-piloto-kokoro.mp3")return true;
 if(/^acsa\/editorial\/assets\/[^/]+\.(?:webp|png|jpe?g|svg)$/i.test(p))return true;
 return /^acsa\/editorial\/materiales\/ACSA_(?:Manual_Capitulo_Piloto|Pocket_10_fichas_piloto)\.pdf$/.test(p);
}
