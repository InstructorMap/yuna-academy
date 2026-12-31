import assert from 'node:assert/strict';
import * as T from '../assets/vendor/three-r186/build/three.module.js';
import {nightRoad} from '../assets/night-road.mjs';
for(const low of [true,false]){
 const root=new T.Group(),night=nightRoad(T,root,{low});
 root.updateMatrixWorld(true);
 let drops,road;
 root.traverse(o=>{
  if(o.isLineSegments)drops=o.geometry.attributes.position;
  if(o.material?.isShaderMaterial)road=o.material;
  if(o.isMesh&&!o.isInstancedMesh)assert(!new T.Box3().setFromObject(o).intersectsBox(new T.Box3(new T.Vector3(-.1,.82,-.75),new T.Vector3(.6,1.3,.96))));
 });
 assert.equal(drops.count,low?720:2500);
 for(let i=0;i<150;i++)night.tick(i*17);
 assert(drops.array.every(Number.isFinite));
 const before=road.uniforms.time.value;night.tick(3000,true);
 assert.equal(before,road.uniforms.time.value);night.dispose();
}
console.log('Night street: geometry, clearance, two rain budgets and motion pause passed');
