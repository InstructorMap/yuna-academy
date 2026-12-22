import assert from "node:assert/strict";
import {limitTextures} from "../assets/xr-textures.mjs";
let draws=0;
const img={width:4096,height:2048},map={isTexture:true,image:img},compressed={...map,isCompressedTexture:true};
const root={traverse:fn=>fn({material:[{map},{map},{map:compressed}]})};
assert.equal(limitTextures(root,1024,()=>({getContext:()=>({drawImage(){draws++}})})),4096*2048-1024*512);
assert.equal(draws,1);assert.equal(map.image.height,512);assert.equal(compressed.image,img);
assert.equal(limitTextures(root),0);
map.image=img;assert.equal(limitTextures(root,1024,()=>null),0);assert.equal(map.image,img);
console.log("PASS texture sizing, reuse, exclusions, fallback");

