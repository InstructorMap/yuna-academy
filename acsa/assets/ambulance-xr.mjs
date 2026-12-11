import * as THREE from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {KTX2Loader} from "three/addons/loaders/KTX2Loader.js";
import {MeshoptDecoder} from "three/addons/libs/meshopt_decoder.module.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
export async function mountAmbulance(host,{onSelect}){
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;host.append(renderer.domElement);
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x101b27);scene.fog=new THREE.Fog(0x101b27,8,22);const camera=new THREE.PerspectiveCamera(46,1,.03,50);const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.minDistance=.6;controls.maxDistance=9;controls.maxPolarAngle=Math.PI/2.05;
 const pmrem=new THREE.PMREMGenerator(renderer),studio=new RoomEnvironment();const env=pmrem.fromScene(studio,.05);studio.dispose();pmrem.dispose();scene.environment=env.texture;scene.environmentIntensity=.72;
 scene.add(new THREE.HemisphereLight(0xe1f3ff,0x25374a,1.1));const key=new THREE.DirectionalLight(0xf3f6ff,1.6);key.position.set(4,6,3);scene.add(key);const fill=new THREE.DirectionalLight(0x82b9ef,.75);fill.position.set(-3,3,-3);scene.add(fill);
 const cabin=new THREE.Group(),outside=new THREE.Group();scene.add(cabin,outside);outside.visible=false;
 const mat=(color,roughness=.7,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const white=mat(0xc7ced3,.38,.08),floor=mat(0x8c9197,.88,.04),steel=mat(0xaab9c1,.25,.85),black=mat(0x1b242c,.46,.12),blue=mat(0x25445d,.72),red=mat(0x9d1926,.7),orange=mat(0xe5ae37,.35,.35),skin=mat(0xb18a6c),cloth=mat(0x496477),pants=mat(0x263c51);
 const textureSet=[];
 function surface(type){const c=document.createElement("canvas");c.width=c.height=256;const x=c.getContext("2d");let seed=37;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);const im=x.createImageData(256,256);for(let y=0;y<256;y++)for(let z=0;z<256;z++){const i=(y*256+z)*4;const grain=type==="metal"?Math.sin(y*2.6)*13+rnd()*10:type==="fabric"?Math.sin(y*1.5)*4+Math.sin(z*1.5)*4+rnd()*11:rnd()*28;const v=type==="rubber"?96+grain:210+grain;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}x.putImageData(im,0,0);if(type==="rubber"){x.fillStyle="#747b80";for(let y=12;y<256;y+=24)for(let z=12;z<256;z+=24){x.beginPath();x.arc(z,y,5,0,Math.PI*2);x.fill()}}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(type==="rubber"?7:2,type==="rubber"?12:2);t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());textureSet.push(t);return t}
 floor.map=surface("rubber");floor.bumpMap=floor.map;floor.bumpScale=.012;steel.roughnessMap=surface("metal");steel.bumpMap=steel.roughnessMap;steel.bumpScale=.002;blue.bumpMap=surface("fabric");blue.bumpScale=.006;cloth.bumpMap=blue.bumpMap;cloth.bumpScale=.004;
 const box=(parent,w,h,d,x,y,z,m)=>{const rad=Math.min(.035,w/5,h/5,d/5);const mesh=new THREE.Mesh(rad>.004?new RoundedBoxGeometry(w,h,d,2,rad):new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);parent.add(mesh);return mesh};
 const ell=(parent,x,y,z,sx,sy,sz,m)=>{const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),m);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);parent.add(mesh);return mesh};
 const cyl=(parent,r,h,x,y,z,m)=>{const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,20),m);mesh.position.set(x,y,z);parent.add(mesh);return mesh};
 const limb=(parent,a,b,r,m)=>{const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),d=q.clone().sub(p);const mesh=new THREE.Mesh(new THREE.CapsuleGeometry(r,Math.max(.015,d.length()-2*r),6,12),m);mesh.position.copy(p.clone().add(q).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());parent.add(mesh);return mesh};
 box(cabin,2.5,.12,4.6,0,-.06,0,floor);box(cabin,.12,2.05,4.6,-1.22,1.02,0,white);box(cabin,2.5,2.05,.12,0,1.02,-2.25,white);box(cabin,2.5,.12,.15,0,2.05,-2.25,steel);box(cabin,.10,.07,4.6,-1.17,1.95,0,steel);
 for(let i=0;i<8;i++)box(cabin,.035,.007,4.35,-1.05+i*.3,.008,0,steel);
 const glass=new THREE.MeshStandardMaterial({color:0x5489aa,transparent:true,opacity:.45,roughness:.25});box(cabin,.026,.54,1.10,-1.15,1.47,.78,glass);box(cabin,.026,.54,1.10,-1.15,1.47,-.7,glass);
 box(cabin,.50,.55,1.35,-.91,.28,-1.25,white);box(cabin,.53,.05,1.4,-.91,.58,-1.25,steel);for(let i=0;i<3;i++)box(cabin,.018,.12,.36,-.645,.15+i*.16,-1.25,blue);
 box(cabin,.48,.38,1.65,-.92,.20,.95,blue);box(cabin,.48,.11,1.65,-.92,.44,.95,black);box(cabin,.10,.48,1.65,-1.10,.72,.95,blue);
 // Cabin shell and clinical fittings; side/roof visible in interior view, hidden in cutaway.
 const shell=new THREE.Group();cabin.add(shell);
 const ceiling=box(shell,2.46,.09,4.46,0,2.10,0,white);
 box(shell,.10,2.05,4.45,1.22,1.02,0,white);
 box(shell,2.36,.64,.10,0,1.74,2.20,white);
 for(const x of [-.62,.62]){box(shell,1.12,1.39,.10,x,.70,2.20,white);box(shell,.90,.50,.025,x,1.62,2.14,glass);box(shell,.025,.49,.045,x-.48,1.62,2.12,steel);box(shell,.36,.035,.07,x,.94,2.10,steel)}
 const lightmat=new THREE.MeshStandardMaterial({color:0xeaf6ff,emissive:0xd9efff,emissiveIntensity:2.1,roughness:.32});
 for(const x of [-.77,.77])for(const z of [-1.45,.0,1.45]){box(shell,.24,.025,.80,x,2.035,z,lightmat)}
 for(const z of [-1.4,.95]){const l=new THREE.PointLight(0xd3eaff,10,5,2);l.position.set(0,1.96,z);cabin.add(l)}
 const warm=new THREE.PointLight(0xffc78b,2.5,3,2);warm.position.set(-.88,1.3,-1.2);cabin.add(warm);
 const cabinets=new THREE.Group();cabin.add(cabinets);
 for(const z of [-1.55,-.77,.01,.79,1.57]){box(cabinets,.39,.39,.74,-.98,1.81,z,white);box(cabinets,.025,.33,.66,-.765,1.81,z,blue);box(cabinets,.035,.025,.24,-.74,1.69,z,steel)}
 for(const z of [-1.60,-1.18,-.76]){box(cabinets,.025,.36,.38,-.64,.28,z,white);box(cabinets,.045,.032,.18,-.61,.38,z,steel)}
 for(const z of [-1.8,-.05,1.65]){box(cabinets,.035,.64,.045,-1.12,1.16,z,steel)}
 const railMat=mat(0xa6b5bf,.28,.75);limb(cabinets,[-.99,1.40,-2.05],[-.99,1.40,2.0],.018,railMat);
 const shelf=box(cabinets,.43,.045,.78,-.93,1.02,-1.56,steel);
 for(let i=0;i<4;i++){const supply=box(cabinets,.24,.15,.15,-.96,1.13,-1.84+i*.17,i%2?white:blue);box(cabinets,.015,.065,.10,-.83,1.14,-1.84+i*.17,white)}
 const panel=box(cabinets,.035,.28,.45,-1.13,1.18,-.18,black);for(let i=0;i<4;i++)box(cabinets,.042,.035,.065,-1.10,1.15,-.32+i*.09,i===0?red:lightmat);
 const signCanvas=document.createElement("canvas");signCanvas.width=512;signCanvas.height=128;const sx=signCanvas.getContext("2d");sx.fillStyle="#142b40";sx.fillRect(0,0,512,128);sx.fillStyle="#e6c58b";sx.font="bold 42px Arial";sx.fillText("ACSA  XR",24,53);sx.fillStyle="#dce9f1";sx.font="18px Arial";sx.fillText("UNIDAD DE ENTRENAMIENTO",25,91);const signTex=new THREE.CanvasTexture(signCanvas);signTex.colorSpace=THREE.SRGBColorSpace;textureSet.push(signTex);const sign=new THREE.Mesh(new THREE.PlaneGeometry(.72,.18),new THREE.MeshBasicMaterial({map:signTex}));sign.position.set(.45,1.82,-2.175);cabin.add(sign);
 const bed=new THREE.Group();bed.position.set(.26,0,.12);cabin.add(bed);box(bed,.62,.12,2.02,0,.60,0,orange);box(bed,.58,.12,1.94,0,.71,0,black);box(bed,.32,.085,.34,0,.81,-.79,white);for(const x of [-.25,.25]){limb(bed,[x,.14,-.72],[x,.60,.63],.035,steel);limb(bed,[x,.14,.72],[x,.60,-.63],.035,steel);for(const z of [-.73,.73]){const w=cyl(bed,.095,.055,x,.095,z,black);w.rotation.z=Math.PI/2;}}for(const x of [-.34,.34])limb(bed,[x,.77,-.65],[x,.77,.45],.026,steel);
 const patient=new THREE.Group();bed.add(patient);ell(patient,0,.91,-.73,.103,.105,.14,skin);ell(patient,0,.90,-.57,.075,.07,.09,skin);const chest=ell(patient,0,.91,-.32,.223,.14,.28,cloth);ell(patient,0,.88,.02,.19,.105,.19,pants);
 for(const side of [-1,1]){limb(patient,[side*.18,.92,-.43],[side*.23,.85,-.14],.065,cloth);limb(patient,[side*.23,.85,-.14],[side*.21,.85,.06],.047,skin);ell(patient,side*.21,.85,.10,.042,.036,.06,skin);limb(patient,[side*.095,.88,.13],[side*.105,.84,.49],.085,pants);limb(patient,[side*.105,.84,.49],[side*.11,.82,.82],.065,pants);ell(patient,side*.11,.82,.91,.075,.075,.13,black);}
 const marker=ell(patient,.12,.91,.51,.076,.022,.085,red);marker.visible=true;
 const bag=new THREE.Group();bag.position.set(-.88,.78,-1.33);cabin.add(bag);box(bag,.38,.32,.53,0,0,0,red);box(bag,.4,.055,.55,0,.18,0,black);limb(bag,[-.10,.19,0],[.10,.19,0],.025,black);box(bag,.018,.035,.48,.20,.035,0,white);
 const radio=new THREE.Group();radio.position.set(-.89,.69,-.81);cabin.add(radio);box(radio,.15,.21,.14,0,0,0,black);box(radio,.10,.05,.009,0,.035,.075,blue);cyl(radio,.012,.18,.05,.17,0,black);
 const oxygen=new THREE.Group();oxygen.position.set(-.88,0,1.9);cabin.add(oxygen);cyl(oxygen,.13,.64,0,.38,0,white);ell(oxygen,0,.7,0,.13,.09,.13,white);cyl(oxygen,.035,.09,0,.79,0,steel);
 const mon=new THREE.Group();mon.position.set(-.55,1.22,-2.05);cabin.add(mon);box(mon,.70,.45,.15,0,0,0,black);
 const canvas=document.createElement("canvas");canvas.width=512;canvas.height=300;const cx=canvas.getContext("2d");const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;const screen=new THREE.Mesh(new THREE.PlaneGeometry(.62,.35),new THREE.MeshBasicMaterial({map:tex}));screen.position.z=.081;mon.add(screen);for(let i=0;i<4;i++)ell(mon,-.24+i*.16,-.20,.08,.018,.012,.012,orange);
 const hit=new THREE.Group();cabin.add(hit);const markers={};const pickers=[];
 function hotspot(id,position,r){const o=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),new THREE.MeshBasicMaterial({color:0x6bdcff,transparent:true,opacity:.065,depthWrite:false}));o.position.set(...position);o.userData.zone=id;hit.add(o);markers[id]=o;pickers.push(o)}
 hotspot("head",[.26,1.06,-.61],.12);hotspot("chest",[.26,1.08,-.20],.16);hotspot("leg",[.38,1.01,.63],.14);hotspot("monitor",[-.55,1.25,-1.84],.17);hotspot("bag",[-.88,.96,-1.33],.16);hotspot("radio",[-.89,.88,-.81],.10);
 const base=box(outside,10,.10,11,0,-.05,0,floor);let exteriorLoaded=false,exteriorLoading=false,disposed=false,selected=null,currentView="interior",raf=0,ktx=null,exteriorName="";
 const loadingLabel=document.createElement("div");loadingLabel.style.cssText="position:absolute;bottom:10px;left:10px;right:10px;color:white;font:12px Arial;pointer-events:none;text-shadow:0 1px 4px black";host.append(loadingLabel);
 function exterior(){
 if(exteriorLoaded||exteriorLoading)return;exteriorLoading=true;loadingLabel.textContent="Cargando exterior detallado CC0…";
 function accept(g,name){if(disposed){disposeObject(g.scene);return}const model=g.scene;const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3()),scale=6.3/Math.max(size.x,size.y,size.z,.001);model.scale.setScalar(scale);model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);outside.add(model);exteriorLoaded=true;exteriorLoading=false;exteriorName=name;if(currentView==="exterior")loadingLabel.textContent=name}
 function fallback(){if(disposed)return;if(currentView==="exterior")loadingLabel.textContent="Exterior detallado no disponible; cargando respaldo local.";new GLTFLoader().load("./assets/ambulance-kenney.glb",g=>accept(g,"Exterior de respaldo · Kenney CC0"),undefined,()=>{exteriorLoading=false;if(currentView==="exterior")loadingLabel.textContent="No se pudo cargar el exterior."})}
 try{ktx=new KTX2Loader().setTranscoderPath("https://cdn.jsdelivr.net/npm/three@0.186.0/examples/jsm/libs/basis/").detectSupport(renderer);new GLTFLoader().setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder).load("https://tevy.dev/models/ambulance/v1/lod0.glb",g=>accept(g,"Exterior detallado · tevy v1 CC0"),undefined,fallback)}catch{fallback()}
 }
 const resize=()=>{const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};const observer=new ResizeObserver(resize);observer.observe(host);resize();
 function view(mode){currentView=mode;const ext=mode==="exterior",cut=mode==="cutaway";cabin.visible=!ext;outside.visible=ext;shell.visible=!ext&&!cut;loadingLabel.textContent="";
 controls.enablePan=ext||cut;controls.enableZoom=true;controls.minDistance=ext?2:.12;controls.maxDistance=ext?12:cut?9:2.6;controls.minPolarAngle=.28;controls.maxPolarAngle=ext||cut?Math.PI/2.05:Math.PI/2+.22;
 camera.fov=ext?46:cut?49:70;camera.updateProjectionMatrix();
 if(ext){exterior();if(exteriorLoaded)loadingLabel.textContent=exteriorName;camera.position.set(6.4,3.7,6.2);controls.target.set(0,1.1,0)}
 else if(mode==="patient"){camera.position.set(.91,1.48,1.05);controls.target.set(.26,.89,.0)}
 else if(mode==="monitor"){camera.position.set(.26,1.46,-.96);controls.target.set(-.55,1.22,-2.05)}
 else if(cut){camera.position.set(3.8,3.0,4.5);controls.target.set(-.10,.74,0)}
 else{camera.position.set(.94,1.60,1.88);controls.target.set(.12,1.05,-.68)}
 controls.update()
 }
 view("interior");
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let down=null;
 function pd(e){down={x:e.clientX,y:e.clientY}}function pu(e){if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>9||currentView==="exterior"){down=null;return}down=null;const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const found=ray.intersectObjects(pickers,false)[0];if(found)onSelect(found.object.userData.zone)}
 renderer.domElement.addEventListener("pointerdown",pd);renderer.domElement.addEventListener("pointerup",pu);renderer.domElement.addEventListener("pointercancel",()=>down=null);
 function highlight(id){selected=id;for(const [k,o] of Object.entries(markers)){o.material.color.set(k===id?0xf8cb67:0x6bdcff);o.material.opacity=k===id?.25:.065}}
 let lastState=null,lastVitals=null;
 function sync(s,v){lastState=s;lastVitals=v;marker.visible=s.bleeding;document.getElementById("room-state").textContent=s.phase==="running"?"Caso activo · "+s.t+" s":s.phase==="finished"?"Caso finalizado":"Caso en pausa / preparado";cx.fillStyle="#020a0d";cx.fillRect(0,0,512,300);cx.font="bold 18px Arial";cx.fillStyle="#dce9ee";cx.fillText("ACSA SIM · SINTÉTICO",16,26);const rows=[["FC",v.hr,"#62f8a1"],["SpO₂",v.spo2,"#6bd9ff"],["EtCO₂",v.etco2,"#f1ce72"],["PA",v.sbp+"/"+v.dbp,"#ffffff"]];rows.forEach(([label,val,color],i)=>{const y=65+i*59;cx.fillStyle=color;cx.font="18px Arial";cx.fillText(label,18,y);cx.font="bold 36px monospace";cx.fillText(String(val),365,y+10);cx.strokeStyle=color;cx.beginPath();for(let x=0;x<280;x++){const p=(x/74)%1;const amp=i===0?(Math.exp(-Math.pow((p-.30)/.045,2))*24-Math.exp(-Math.pow((p-.38)/.05,2))*9):i===1?Math.sin(p*Math.PI)**2*20:i===2?(p>.2&&p<.8?19:0):3;const yy=y+13-amp;x?cx.lineTo(x+75,yy):cx.moveTo(x+75,yy)}cx.stroke()});tex.needsUpdate=true}
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");function draw(t){if(disposed)return;if(lastState?.phase==="running"&&!reduced.matches)chest.scale.y=.14*(1+.033*Math.sin(t/1000*(lastVitals?.rr||24)/60*2*Math.PI));else chest.scale.y=.14;controls.update();if(!["exterior","cutaway"].includes(currentView)){camera.position.x=THREE.MathUtils.clamp(camera.position.x,-1.02,1.04);camera.position.y=THREE.MathUtils.clamp(camera.position.y,.58,1.97);camera.position.z=THREE.MathUtils.clamp(camera.position.z,-1.98,2.02);camera.lookAt(controls.target)}renderer.render(scene,camera);raf=requestAnimationFrame(draw)}raf=requestAnimationFrame(draw);
 function disposeObject(o){o.traverse(n=>{if(n.isMesh){n.geometry?.dispose();for(const m of Array.isArray(n.material)?n.material:[n.material]){if(m){for(const key of ["map","normalMap","roughnessMap","metalnessMap","aoMap","emissiveMap"])m[key]?.dispose();m.dispose()}}}})}
 function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);observer.disconnect();controls.dispose();renderer.domElement.removeEventListener("pointerdown",pd);renderer.domElement.removeEventListener("pointerup",pu);disposeObject(scene);tex.dispose();for(const t of textureSet)t.dispose();env.dispose();ktx?.dispose();renderer.dispose();renderer.domElement.remove();loadingLabel.remove()}
 return {view,sync,highlight,dispose};
}
