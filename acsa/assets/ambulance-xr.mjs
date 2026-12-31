import {nightRoad} from "./night-road.mjs";
import {rainSound} from "./rain-sound.mjs";
import {createPlacement,smoothPinch} from "./bedside-tools.mjs?v=1";
import {createBedside,bedsideVisible} from "./bedside.mjs?v=2";
import {installWindows} from "./transit.mjs?v=1";
import {finishCabin,daylight} from "./cabin-finish.mjs?v=1";
import {createRenderBudget} from "./render-budget.mjs?v=1";
import {rhythmPhase} from "./profile-physiology.mjs?v=1";
import {ENVIRONMENTS,environmentId,stationPose,buildEnvironment} from "./clinical-environments.mjs?v=2";
import {retain,rollback,traySlot,motionAllowed} from "./xr-grips.mjs?v=1";
import {KIT,buildKit} from "./field-kit.mjs?v=2";
import {createFieldRoom} from "./field-room.mjs?v=7";
import * as THREE from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {KTX2Loader} from "three/addons/loaders/KTX2Loader.js";
import {MeshoptDecoder} from "three/addons/libs/meshopt_decoder.module.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {limitTextures} from "./xr-textures.mjs?v=1";
import {ASSETS,readAsset} from "./clinical-assets.mjs?v=5";
import {createPatientAnimation,characterCapabilities} from "./character-rig.mjs?v=1";
import {breathStep} from "./daniel-face.mjs?v=1";
import {createRuntimePatientRig} from "./patient-runtime-rig.mjs?v=5";
import {PATIENT_FLOOR_OFFSET,PATIENT_LENGTH_METRES,AR_LAYOUT,AR_HOTSPOTS,estimateStablePlacement,patientDistance,anchorPose} from "./ar-clinical.mjs?v=4";
import {GRABBABLE,menuRow,dwellStep,pinchState,nearestPortable,floorRayPoint} from "./xr-interaction.mjs?v=4";
import {cameraPreset,cameraLimits,cameraFov} from "./clinical-camera.mjs?v=10";
import {fitMask,maskGeometry,fittedLead,hosePath} from "./clinical-connections.mjs?v=1";
import {CONTACTS,orientedContact,contactHeight,trunkRoute} from "./accessory-layout.mjs?v=2";
import {CLINICAL_TOOLS,contactZone,contactAction,eligibleContact,canConfirmContact} from "./clinical-interaction.mjs?v=2";
import {createARVision} from "./vision-ui.mjs?v=2";
import {makeTrackingGuard,calibrationResult,createDepthGloves} from "./spatial-integration.mjs?v=1";
import {HAND_EDGES} from "./vision-engine.mjs?v=1";
import {createTrackedGloves} from "./tracked-gloves.mjs?v=1";
import {createTutorSeat} from "./mentor-team.mjs?v=1";
import {createMentorBodies} from "./mentor-body.mjs?v=3";
export async function mountAmbulance(host,{onSelect,fieldNotice=()=>{},fieldChange=()=>{},onAssetStatus=()=>{},onXRStatus=()=>{},onXRMenu=()=>null,onXRAction=()=>({ok:false,detail:"No disponible"}),onXRFrame=()=>{},lowPower=false}){
 const renderer=new THREE.WebGLRenderer({antialias:!lowPower,alpha:true,powerPreference:lowPower?"low-power":"default"});renderer.setPixelRatio(Math.min(devicePixelRatio||1,lowPower?1:1.4));try{renderer.xr.enabled=true;renderer.xr.setFramebufferScaleFactor(.85);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.86;host.append(renderer.domElement);
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x101b27);scene.fog=new THREE.Fog(0x101b27,8,22);const camera=new THREE.PerspectiveCamera(46,1,.03,50);const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.minDistance=.6;controls.maxDistance=9;controls.maxPolarAngle=Math.PI/2.05;
 let env=null;if(!lowPower){let pmrem,studio;try{pmrem=new THREE.PMREMGenerator(renderer);studio=new RoomEnvironment();env=pmrem.fromScene(studio,.05);scene.environment=env.texture;scene.environmentIntensity=.46}catch(e){console.warn("ACSA lighting fallback",e)}finally{studio?.dispose();pmrem?.dispose()}}
 scene.add(new THREE.HemisphereLight(0xe7eff5,0x39434a,.64));const key=new THREE.DirectionalLight(0xfff4e8,.72);key.position.set(4,6,3);scene.add(key);const fill=new THREE.DirectionalLight(0xb7d4e8,.32);fill.position.set(-3,3,-3);scene.add(fill);
 const cabin=new THREE.Group(),outside=new THREE.Group();scene.add(cabin,outside);outside.visible=false;
 const mat=(color,roughness=.7,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const white=mat(0xc3c9cc,.59,.03),floor=mat(0x929ba1,.91,.02),steel=mat(0x9ba9b0,.39,.72),black=mat(0x20272b,.67,.06),blue=mat(0x304d60,.79),red=mat(0x9d1926,.7),orange=mat(0xe5ae37,.35,.35),skin=mat(0xb18a6c),cloth=mat(0x496477),pants=mat(0x263c51);
 const textureSet=[];
 function surfaceTexture(type){const c=document.createElement("canvas");c.width=c.height=256;const x=c.getContext("2d");let seed=37;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);const im=x.createImageData(256,256);for(let y=0;y<256;y++)for(let z=0;z<256;z++){const i=(y*256+z)*4;const grain=type==="metal"?Math.sin(y*2.6)*13+rnd()*10:type==="fabric"?Math.sin(y*1.5)*4+Math.sin(z*1.5)*4+rnd()*11:rnd()*28;const v=type==="rubber"?96+grain:210+grain;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}x.putImageData(im,0,0);if(type==="rubber"){x.fillStyle="#747b80";for(let y=12;y<256;y+=24)for(let z=12;z<256;z+=24){x.beginPath();x.arc(z,y,5,0,Math.PI*2);x.fill()}}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(type==="rubber"?3:2,type==="rubber"?5:2);t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());textureSet.push(t);return t}
 floor.map=surfaceTexture("rubber");floor.bumpMap=floor.map;floor.bumpScale=.003;steel.roughnessMap=surfaceTexture("metal");steel.bumpMap=steel.roughnessMap;steel.bumpScale=.002;blue.bumpMap=surfaceTexture("fabric");blue.bumpScale=.006;cloth.bumpMap=blue.bumpMap;cloth.bumpScale=.004;
 const box=(parent,w,h,d,x,y,z,m)=>{const rad=Math.min(.035,w/5,h/5,d/5);const mesh=new THREE.Mesh(rad>.004?new RoundedBoxGeometry(w,h,d,2,rad):new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);parent.add(mesh);return mesh};
 const ell=(parent,x,y,z,sx,sy,sz,m)=>{const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),m);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);parent.add(mesh);return mesh};
 const cyl=(parent,r,h,x,y,z,m)=>{const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,20),m);mesh.position.set(x,y,z);parent.add(mesh);return mesh};
 const limb=(parent,a,b,r,m)=>{const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),d=q.clone().sub(p);const mesh=new THREE.Mesh(new THREE.CapsuleGeometry(r,Math.max(.015,d.length()-2*r),6,12),m);mesh.position.copy(p.clone().add(q).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());parent.add(mesh);return mesh};
 box(cabin,2.5,.12,4.6,0,-.06,0,floor);const leftWall=box(cabin,.12,2.05,4.6,-1.22,1.02,0,white),rearWall=box(cabin,2.5,2.05,.12,0,1.02,-2.25,white);box(cabin,2.5,.12,.15,0,2.05,-2.25,steel);box(cabin,.10,.07,4.6,-1.17,1.95,0,steel);
 // Recessed stretcher tracks rather than decorative rails across the entire floor.
 for(const x of [.02,.50]){box(cabin,.052,.009,2.20,x,.005,.12,steel);box(cabin,.022,.010,2.20,x,.006,.12,black)}
 const skirting=mat(0x46535a,.84);box(cabin,.065,.13,4.40,-1.15,.065,0,skirting);box(cabin,2.32,.13,.065,0,.065,-2.16,skirting);
 const glass=new THREE.MeshStandardMaterial({color:0x5489aa,transparent:true,opacity:.45,roughness:.25});box(cabin,.026,.54,1.10,-1.15,1.47,.78,glass);box(cabin,.026,.54,1.10,-1.15,1.47,-.7,glass);
 box(cabin,.50,.55,1.35,-.91,.28,-1.25,white);box(cabin,.53,.05,1.4,-.91,.58,-1.25,steel);for(let i=0;i<3;i++)box(cabin,.018,.12,.36,-.645,.15+i*.16,-1.25,blue);
 box(cabin,.48,.38,1.65,-.92,.20,.95,blue);box(cabin,.48,.11,1.65,-.92,.44,.95,black);box(cabin,.10,.48,1.65,-1.10,.72,.95,blue);
 // Cabin shell and clinical fittings; side/roof visible in interior view, hidden in cutaway.
 const shell=new THREE.Group();cabin.add(shell);
 const ceiling=box(shell,2.46,.09,4.46,0,2.10,0,white);
 box(shell,.10,2.05,4.45,1.22,1.02,0,white);
 box(shell,2.36,.64,.10,0,1.74,2.20,white);
 for(const x of [-.62,.62]){box(shell,1.12,1.39,.10,x,.70,2.20,white);box(shell,.90,.50,.025,x,1.62,2.14,glass);box(shell,.025,.49,.045,x-.48,1.62,2.12,steel);box(shell,.36,.035,.07,x,.94,2.10,steel)}
 const lightmat=new THREE.MeshStandardMaterial({color:0xeaf6ff,emissive:0xd9efff,emissiveIntensity:.85,roughness:.32});
 for(const x of [-.77,.77])for(const z of [-1.45,.0,1.45]){box(shell,.24,.025,.80,x,2.035,z,lightmat)}
 for(const z of [-1.4,.95]){const l=new THREE.PointLight(0xe6f2ff,1.56,3.35,2);l.position.set(z<0 ? .32:-.48,1.96,z);cabin.add(l)}
 const warm=new THREE.PointLight(0xffe3c4,.88,3.15,2);warm.position.set(-.52,1.68,-1.65);cabin.add(warm);
 const cabinets=new THREE.Group(),upperCabinets=new THREE.Group();cabin.add(cabinets,upperCabinets);
 // Interior architecture: sealed wall joints, padded seat seams, equipment mounts and ceiling rails.
 const gasket=mat(0x4c5b63,.83),trim=mat(0x71818a,.57,.25),upholstery=mat(0x354d5d,.86);
 upholstery.bumpMap=blue.bumpMap;upholstery.bumpScale=.0025;
 for(const z of [-1.95,-.48,1.25])box(cabinets,.012,1.61,.014,-1.153,1.02,z,gasket);
 for(const z of [-.85,.66]){box(shell,.013,1.82,.016,1.158,1.03,z,gasket)}
 for(const x of [-.95,.95]){limb(shell,[x,2.00,-1.93],[x,2.00,1.93],.019,steel);for(const z of [-1.72,0,1.72])box(shell,.09,.055,.10,x,2.04,z,trim)}
 for(const z of [.35,.95,1.55]){box(cabinets,.44,.085,.55,-.91,.495,z,upholstery);box(cabinets,.085,.41,.55,-1.04,.76,z,upholstery)}
 for(const z of [.09,1.79])limb(cabinets,[-.69,.48,z],[-.69,.77,z],.017,steel);
 for(const z of [-1.61,-1.18,-.76])box(cabinets,.009,.30,.012,-.625,.27,z+.19,gasket);
 for(const x of [-.62,.62]){box(shell,.018,1.35,.014,x+.52,.70,2.138,gasket);box(shell,.23,.09,.025,x,.77,2.132,trim);}
 // Diffuse local contact shadows: inexpensive on mobile and stable in cutaway mode.
 const shadowCanvas=document.createElement("canvas");shadowCanvas.width=shadowCanvas.height=128;const sc=shadowCanvas.getContext("2d");const grad=sc.createRadialGradient(64,64,5,64,64,63);grad.addColorStop(0,"rgba(5,12,18,.66)");grad.addColorStop(.48,"rgba(5,12,18,.38)");grad.addColorStop(1,"rgba(5,12,18,0)");sc.fillStyle=grad;sc.fillRect(0,0,128,128);const shadowTex=new THREE.CanvasTexture(shadowCanvas);textureSet.push(shadowTex);
 function contact(parent,x,y,z,w,d,opacity){const m=new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});const o=new THREE.Mesh(new THREE.PlaneGeometry(w,d),m);o.rotation.x=-Math.PI/2;o.position.set(x,y,z);parent.add(o);return o}
 contact(cabin,.26,.015,.12,1.36,2.85,.85);contact(cabin,-.90,.014,-1.25,.80,1.80,.55);contact(cabin,-.90,.014,.95,.80,1.90,.55);
 for(const z of [-1.55,-.77,.01,.79,1.57]){box(upperCabinets,.39,.39,.74,-.98,1.81,z,white);box(upperCabinets,.025,.33,.66,-.765,1.81,z,blue);box(upperCabinets,.035,.025,.24,-.74,1.69,z,steel)}
 for(const z of [-1.60,-1.18,-.76]){box(cabinets,.025,.36,.38,-.64,.28,z,white);box(cabinets,.045,.032,.18,-.61,.38,z,steel)}
 for(const z of [-1.8,-.05,1.65]){box(cabinets,.035,.64,.045,-1.12,1.16,z,steel)}
 const railMat=mat(0xa6b5bf,.28,.75);limb(cabinets,[-.99,1.40,-2.05],[-.99,1.40,2.0],.018,railMat);
 const shelf=box(cabinets,.43,.045,.78,-.93,1.02,-1.56,steel);
 for(let i=0;i<4;i++){const supply=box(cabinets,.24,.15,.15,-.96,1.13,-1.84+i*.17,i%2?white:blue);box(cabinets,.015,.065,.10,-.83,1.14,-1.84+i*.17,white)}
 const panel=box(cabinets,.035,.28,.45,-1.13,1.18,-.18,black);for(let i=0;i<4;i++)box(cabinets,.042,.035,.065,-1.10,1.15,-.32+i*.09,i===0?red:lightmat);
 const signCanvas=document.createElement("canvas");signCanvas.width=512;signCanvas.height=128;const sx=signCanvas.getContext("2d");sx.fillStyle="#142b40";sx.fillRect(0,0,512,128);sx.fillStyle="#e6c58b";sx.font="bold 42px Arial";sx.fillText("ACSA  XR",24,53);sx.fillStyle="#dce9f1";sx.font="18px Arial";sx.fillText("UNIDAD DE ENTRENAMIENTO",25,91);const signTex=new THREE.CanvasTexture(signCanvas);signTex.colorSpace=THREE.SRGBColorSpace;textureSet.push(signTex);const sign=new THREE.Mesh(new THREE.PlaneGeometry(.72,.18),new THREE.MeshBasicMaterial({map:signTex}));sign.position.set(.45,1.82,-2.175);cabin.add(sign);
 const bed=new THREE.Group();bed.position.set(.26,0,.12);cabin.add(bed);contact(bed,0,.775,0,.69,1.85,.36);box(bed,.78,.12,2.02,0,.60,0,orange);box(bed,.76,.12,1.94,0,.71,0,black);box(bed,.32,.085,.34,0,.81,-.79,white);for(const x of [-.25,.25]){limb(bed,[x,.14,-.72],[x,.60,.63],.035,steel);limb(bed,[x,.14,.72],[x,.60,-.63],.035,steel);for(const z of [-.73,.73]){const w=cyl(bed,.095,.055,x,.095,z,black);w.rotation.z=Math.PI/2;}}for(const x of [-.34,.34])limb(bed,[x,.77,-.65],[x,.77,.45],.026,steel);
 const patient=new THREE.Group();bed.add(patient);const fallbackHead=ell(patient,0,.91,-.73,.103,.105,.14,skin);ell(patient,0,.90,-.57,.075,.07,.09,skin);const chest=ell(patient,0,.91,-.32,.223,.14,.28,cloth);ell(patient,0,.88,.02,.19,.105,.19,pants);
 for(const side of [-1,1]){limb(patient,[side*.18,.92,-.43],[side*.23,.85,-.14],.065,cloth);limb(patient,[side*.23,.85,-.14],[side*.21,.85,.06],.047,skin);ell(patient,side*.21,.85,.10,.042,.036,.06,skin);limb(patient,[side*.095,.88,.13],[side*.105,.84,.49],.085,pants);limb(patient,[side*.105,.84,.49],[side*.11,.82,.82],.065,pants);ell(patient,side*.11,.82,.91,.075,.075,.13,black);}
 // Fabric and individual ambient contact shadows follow the cot across rooms.
 const linen=mat(0xaabec2,.96);linen.bumpMap=blue.bumpMap;linen.bumpScale=.002;
 box(bed,.728,.026,1.894,0,.767,0,linen);
 contact(bed,0,.782,-.245,.72,1.04,.67);
 for(const sign of [-1,1])contact(bed,.102*sign,.782,.484,.28,.93,.52);
 contact(bed,0,.855,-.77,.30,.30,.42);
 const marker=ell(bed,.12,.94,.51,.060,.015,.065,mat(0x782c32,.98));marker.visible=true;const detailHuman=new THREE.Group();bed.add(detailHuman);let faceSeconds=0,patientSpeaking=false,humanVisual=null,patientAnimation=null,runtimeRig=null,lastPatientTurns=0,breathMeshes=[],skinMaterials=[],headSign=1,breathPhase=0,headCue=0,displayStress=0,lastMotion=0,lastMotionSample=0,motionSpeed=1;const belt=mat(0x252a30,.9);for(const z of [-.40,.36]){box(bed,.76,.025,.035,0,.77,z,belt);box(bed,.06,.033,.05,.26,.795,z,steel)}for(const x of [-.34,.34])limb(bed,[x,.43,-.83],[x,.43,.83],.024,steel);
 const bag=new THREE.Group();bag.position.set(-.88,.78,-1.33);cabin.add(bag);box(bag,.38,.32,.53,0,0,0,red);box(bag,.4,.055,.55,0,.18,0,black);limb(bag,[-.10,.19,0],[.10,.19,0],.025,black);box(bag,.018,.035,.48,.20,.035,0,white);
 const radio=new THREE.Group();radio.position.set(-.89,.69,-.81);cabin.add(radio);box(radio,.15,.21,.14,0,0,0,black);box(radio,.10,.05,.009,0,.035,.075,blue);cyl(radio,.012,.18,.05,.17,0,black);
 const oxygen=new THREE.Group();oxygen.position.set(-.88,0,1.72);cabin.add(oxygen);cyl(oxygen,.13,.64,0,.38,0,white);ell(oxygen,0,.7,0,.13,.09,.13,white);cyl(oxygen,.035,.09,0,.79,0,steel);cyl(oxygen,.065,.045,0,.055,0,black);cyl(oxygen,.13,.045,0,.11,0,mat(0x397b76,.55));box(oxygen,.10,.055,.065,0,.855,0,steel);cyl(oxygen,.038,.025,0,.90,0,black);for(let i=0;i<6;i++){const a=i*Math.PI/3;ell(oxygen,Math.cos(a)*.037,.90,Math.sin(a)*.037,.008,.018,.008,black)}const gauge=new THREE.Mesh(new THREE.CylinderGeometry(.041,.041,.018,24),steel);gauge.rotation.x=Math.PI/2;gauge.position.set(0,.825,.063);oxygen.add(gauge);const dial=new THREE.Mesh(new THREE.CircleGeometry(.034,24),new THREE.MeshBasicMaterial({color:0xe7e9e4}));dial.position.set(0,.825,.074);oxygen.add(dial);box(oxygen,.004,.024,.003,-.006,.829,.076,black).rotation.z=-.55;const outlet=cyl(oxygen,.013,.045,.065,.825,0,steel);outlet.rotation.z=Math.PI/2;
 const defib=new THREE.Group();defib.position.set(-.70,.98,-1.56);cabin.add(defib);const defibFallback=new THREE.Group();defib.add(defibFallback);box(defibFallback,.32,.23,.23,0,.115,0,orange);box(defibFallback,.27,.12,.015,0,.15,.125,black);for(let i=0;i<3;i++)ell(defibFallback,-.075+i*.075,.055,.13,.016,.016,.008,steel);limb(defibFallback,[-.1,.25,0],[.1,.25,0],.016,black);const oxygenDetailed=new THREE.Group();oxygenDetailed.position.set(-.88,0,1.72);cabin.add(oxygenDetailed);for(const z of [-.20,.20]){box(bag,.405,.028,.045,0,.17,z,black);box(bag,.02,.29,.045,.20,0,z,black)}for(let i=0;i<5;i++)box(radio,.085,.006,.01,0,-.012-i*.011,.077,steel);for(let i=0;i<3;i++)ell(radio,-.027+i*.027,-.082,.079,.009,.009,.004,orange);
 const mon=new THREE.Group();mon.position.set(.65,1.30,-1.98);cabin.add(mon);box(mon,.70,.45,.15,0,0,0,mat(0x8e969a,.38,.15));
 const canvas=document.createElement("canvas");canvas.width=512;canvas.height=300;const cx=canvas.getContext("2d");const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;const screen=new THREE.Mesh(new THREE.PlaneGeometry(.62,.35),new THREE.MeshBasicMaterial({map:tex}));screen.position.z=.083;mon.add(screen);
 // E5: lightweight original procedural training accessories, independent of optional GLBs.
 const training=new THREE.Group();cabin.add(training);
 const rubberCable=mat(0x26353c,.8),teal=mat(0x247d83,.38),amber=mat(0xd1a34b,.45),pad=mat(0xc6d2d5,.65);
 const sensors=new THREE.Group(),o2Mask=new THREE.Group();bed.add(sensors,o2Mask);
 const electrodeBacking=mat(0xd9e2df,.82),leadMat=mat(0x263239,.56),leadColors=[mat(0xd9dedc,.65),mat(0xc44136,.7),mat(0x2f857d,.7)];
 const maskShell=new THREE.MeshPhysicalMaterial({color:0xb7e0e2,transparent:true,opacity:.37,roughness:.19,metalness:0,depthWrite:false,side:THREE.DoubleSide});
 const hoseMat=new THREE.MeshStandardMaterial({color:0x92c6bf,roughness:.35,transparent:true,opacity:.85,depthWrite:false});
 const softRim=mat(0x89aaa7,.72),accessoryRay=new THREE.Raycaster();let accessoriesDirty=true;
 function emptyAccessories(group){for(const child of [...group.children]){child.traverse(o=>{if(o.isMesh)o.geometry?.dispose()});group.remove(child)}}
 function tube(parent,pts,radius,material){const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)),false,"centripetal");const m=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.min(48,Math.max(16,pts.length*6)),radius,6,false),material);parent.add(m);return m}
 function surface(p){if(!humanVisual)return p.y;bed.updateWorldMatrix(true,true);const origin=bed.localToWorld(new THREE.Vector3(p.x,1.55,p.z));const direction=new THREE.Vector3(0,-1,0).transformDirection(bed.matrixWorld);accessoryRay.set(origin,direction);accessoryRay.near=0;accessoryRay.far=1;const hit=accessoryRay.intersectObject(humanVisual,true)[0];return contactHeight(hit?bed.worldToLocal(hit.point.clone()).y:null,p.y)}
 function rebuildAccessories(){accessoriesDirty=false;emptyAccessories(sensors);emptyAccessories(o2Mask);scene.updateMatrixWorld(true);
 const flipped=headSign<0,monitorEnd=bed.worldToLocal(mon.localToWorld(new THREE.Vector3(.27,-.18,.085))).toArray(),side=monitorEnd[0]<0?-1:1,join=[side*.39,.87,flipped?.57:-.57];
 for(let i=0;i<CONTACTS.length;i++){const p=orientedContact(CONTACTS[i],flipped),y=surface(p);const disc=new THREE.Group();sensors.add(disc);disc.position.set(p.x,y,p.z);
 ell(disc,0,0,0,.027,.0035,.026,electrodeBacking);ell(disc,0,.004,0,.012,.004,.012,leadColors[i]);ell(disc,0,.009,0,.006,.005,.006,steel);tube(sensors,fittedLead([p.x,y+.01,p.z],[join[0],join[1]+i*.007,join[2]+i*.012],i,surface),.0029,leadColors[i])}
 box(sensors,.035,.048,.087,join[0],join[1],join[2],leadMat);tube(sensors,trunkRoute(join,monitorEnd,side),.0042,leadMat);
 const finger=orientedContact({x:.21,y:.89,z:.10},flipped),fy=surface(finger);box(sensors,.037,.018,.048,finger.x,fy,finger.z,blue);box(sensors,.037,.005,.048,finger.x,fy+.011,finger.z,pad);tube(sensors,fittedLead([finger.x,fy+.007,finger.z],[join[0],join[1]-.012,join[2]+.03],3,surface),.0026,leadMat);
 const cuff=orientedContact({x:-.23,y:.85,z:-.24},flipped),cy=surface(cuff)-.026;const wrap=new THREE.Mesh(new THREE.CylinderGeometry(.060,.060,.10,24,1,true),blue);wrap.rotation.x=Math.PI/2;wrap.position.set(cuff.x,cy,cuff.z);sensors.add(wrap);box(sensors,.047,.006,.065,cuff.x,cy+.06,cuff.z,pad);tube(sensors,fittedLead([cuff.x,cy+.05,cuff.z],[join[0],join[1]-.018,join[2]-.025],4,surface),.004,leadMat);
 const mask=fitMask(THREE,flipped,!!runtimeRig?.face,surface),{geo,rim}=maskGeometry(THREE);
 o2Mask.add(mask);mask.add(new THREE.Mesh(geo,maskShell));tube(mask,rim,.0033,softRim);
 for(const side of [-1,1]){
  tube(mask,[[side*.043,0,.012],[side*.07,-.018,.01],[side*.085,-.051,-.012],[side*.073,-.1,-.02]],.004,softRim);
  box(mask,.009,.006,.017,side*.044,0,.012,pad);
  for(let i=0;i<3;i++)ell(mask,side*.029,.034,.003+i*.007,.0025,.0025,.0025,leadMat);
 }
 cyl(mask,.014,.017,0,.056,.008,softRim);
 cyl(mask,.011,.012,0,.068,.008,pad);
 const port=cyl(mask,.008,.029,0,.072,.019,hoseMat);port.rotation.x=Math.PI/2;
 const connector=new THREE.Vector3(0,.072,.033).applyQuaternion(mask.quaternion).add(mask.position).toArray();
 const source=oxygen.visible?oxygen:oxygenDetailed,oxygenEnd=bed.worldToLocal(source.localToWorld(new THREE.Vector3(.08,.825,0))).toArray();
 tube(o2Mask,hosePath(connector,oxygenEnd,flipped),.0045,hoseMat);
 }
 const inventory=new THREE.Group();bag.add(inventory);box(inventory,.32,.035,.43,0,.215,0,black);for(let i=0;i<3;i++){box(inventory,.075,.045,.18,-.10+i*.10,.25,-.08,i===1?teal:pad)}for(let i=0;i<2;i++)cyl(inventory,.028,.09,-.08+i*.15,.29,.12,pad);
 const defibIndicator=ell(training,-.70,1.28,-1.43,.025,.025,.015,amber);
 const monIndicator=ell(mon,.31,-.19,.09,.016,.016,.009,teal);
 // Visible detail on the fixed monitor, without changing its existing display.
 box(mon,.73,.025,.17,0,.237,0,steel);box(mon,.73,.025,.17,0,-.237,0,steel);for(let i=0;i<5;i++)box(mon,.025,.012,.012,-.28+i*.055,-.168,.086,steel);
 sensors.visible=o2Mask.visible=inventory.visible=defibIndicator.visible=monIndicator.visible=false;
 const hit=new THREE.Group();cabin.add(hit);const markers={};const pickers=[];
 function hotspot(id,position,r){const o=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),new THREE.MeshBasicMaterial({color:0x6bdcff,transparent:true,opacity:.065,depthWrite:false}));o.position.set(...position);o.userData.zone=id;hit.add(o);markers[id]=o;pickers.push(o)}
 hotspot("head",[.26,1.06,-.61],.12);hotspot("chest",[.26,1.08,-.20],.16);hotspot("leg",[.38,1.01,.63],.14);hotspot("hand",[.47,.90,.22],.065);hotspot("arm",[.03,.91,-.12],.075);hotspot("monitor",[.65,1.30,-1.87],.22);hotspot("bag",[-.88,.96,-1.33],.16);hotspot("radio",[-.89,.88,-.81],.10);hotspot("oxygen",[-.88,.83,1.70],.15);hotspot("defib",[-.70,1.12,-1.43],.15);
 // Recessed wall panel, transport storage and oxygen service panel.
 const navy=mat(0x183247,.52),rubberTrim=mat(0x202a32,.86);
 const road=installWindows({T:THREE,shell,box,mat,textureSet,lowPower});
 finishCabin({T:THREE,shell,box,cyl,tube,mat,steel,rubber:rubberTrim,textureSet,lowPower});
 // Wall contact under the monitor mount, clear of the movable instrument.
 const recess=new THREE.Mesh(new THREE.PlaneGeometry(1.02,.85),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,opacity:.93,depthWrite:false}));
 recess.position.set(.65,1.244,-2.178);shell.add(recess);
 box(shell,.76,.62,.056,.645,1.323,-2.148,navy);
 for(const x of [.365,.925])box(shell,.038,.63,.073,x,1.315,-2.098,steel);
 box(shell,.782,.058,.401,.644,1.01,-1.976,rubberTrim);
 box(shell,.775,.028,.042,.644,1.023,-1.764,steel);
 for(const z of [-1.5,-.5,.5,1.5]){
  box(shell,1.24,.014,.012,0,2.042,z,gasket);
  for(const x of [-.52,.52])box(shell,.055,.02,.92,x,2.03,z,lightmat);
 }
 // Fittings stay with the instruments and the cabin respectively.
 box(mon,.603,.37,.012,0,0,.076,black);
 for(const x of [-.338,.338])box(mon,.054,.492,.177,x,0,-.008,rubberTrim);
 for(const x of [-.21,.21])box(mon,.04,.095,.052,x,.274,0,black);
 box(mon,.45,.042,.052,0,.315,0,rubberTrim);
 for(let i=0;i<5;i++)box(mon,.039,.021,.015,-.20+i*.077,-.201,.081,i===4?teal:pad);
 // Insulated lead sockets and carry handle.
 for(let i=0;i<3;i++){
  const x=.30,y=.12-i*.075;
  const jack=cyl(mon,.021,.036,x,y,.096,leadColors[i]);jack.rotation.x=Math.PI/2;
  const pin=cyl(mon,.011,.04,x,y,.099,black);pin.rotation.x=Math.PI/2;
 }
 box(bag,.245,.12,.048,0,-.02,.279,red);
 box(bag,.09,.025,.012,0,-.02,.308,white);box(bag,.025,.09,.012,0,-.02,.309,white);
 for(const x of [-.13,.13]){box(bag,.023,.30,.014,x,0,.272,black);box(bag,.035,.047,.02,x,.06,.28,steel)}
 // Rear partition with gasketed privacy glazing, lower storage, door seams and latch.
 const frost=mat(0x82a4b6,.32,.18);frost.emissive.setHex(0x203646);
 box(shell,.99,.68,.055,-.29,1.40,-2.163,rubberTrim);
 box(shell,.935,.628,.036,-.29,1.40,-2.125,frost);
 
 for(const x of [-.85,.255])box(shell,.019,1.94,.023,x,1,-2.169,gasket);
 box(shell,.15,.055,.044,.116,.94,-2.14,steel);
 for(const y of [.23,.56,.89]){box(shell,.73,.305,.08,.68,y,-2.125,white);box(shell,.22,.03,.032,.68,y+.058,-2.07,steel)}
 // Soft stitched mattress and raised pillow around the existing patient.
 box(bed,.68,.037,1.9,0,.765,0,mat(0xc5d5db,.94));
 box(bed,.58,.087,.36,0,.815,-.77,mat(0xe0e8ee,.96));
 contact(bed,0,.861,-.745,.47,.34,.74);
 contact(bed,0,.786,-.22,.68,1.13,.82);
 for(const x of [-.34,.34]){
  tube(bed,[[x,.751,-.56],[x,.853,-.56],[x,.87,-.46],[x,.87,-.14],[x,.852,-.09],[x,.751,-.09]],.015,orange);
 }
 for(const side of [-1,1])for(const z of [-.6,.39])box(bed,.04,.086,.08,.344*side,.734,z,orange);
 const clinicalCore=new Set([bed,bag,radio,oxygen,oxygenDetailed,defib,mon,training,hit]);
 const architecture=new Map(cabin.children.filter(o=>!clinicalCore.has(o)).map(o=>[o,o.visible]));
 const environmentMeshes=new Map();let activeEnvironment="ambulance";
 let night=null,nightMode=false;
 const rainAudio=rainSound(),nightGroup=new THREE.Group();
 cabin.add(nightGroup);nightGroup.visible=false;
 const nightControls=document.createElement("span"),nightButton=document.createElement("button"),soundButton=document.createElement("button");
 nightButton.type=soundButton.type="button";nightControls.hidden=true;
 nightControls.append(nightButton,soundButton);
 nightControls.className="xr-weather";
 (document.querySelector(".xr-menu .xr-sheet")||document.querySelector(".field-scene-bar")||document.getElementById("view-interior")?.parentElement)?.append(nightControls);
 function streetMode(){
  const street=activeEnvironment==="street",on=street&&nightMode;
  nightControls.hidden=!street;nightButton.setAttribute("aria-pressed",String(on));nightButton.textContent=on?"Volver a calle diurna":"Siniestro nocturno";
  soundButton.hidden=!on;soundButton.textContent=rainAudio.active?"Silenciar lluvia":"Audio de lluvia";
  if(on&&!night){
    night=nightRoad(THREE,nightGroup,{low:lowPower});
    // Keep the original trolley under the monitor and defibrillator.
    const day=environmentMeshes.get("street");
    for(const item of day.children.filter(o=>o.userData.support))nightGroup.add(item.clone());
  }
  nightGroup.visible=on;rainAudio.set(on&&!arLayoutActive&&!disposed);
  const day=environmentMeshes.get("street");
  if(day)day.visible=street&&!on;
 }
 nightButton.onclick=()=>{if(!xrSession&&!field?.active){nightMode=!nightMode;streetMode();view("interior")}};
 soundButton.onclick=async()=>{try{await rainAudio.toggle(nightGroup.visible);streetMode()}catch{soundButton.textContent="Audio no disponible"}};
 function applyEnvironment(){const standard=activeEnvironment==="ambulance";for(const [o,visible] of architecture)o.visible=standard&&visible;for(const [id,g] of environmentMeshes)g.visible=id===activeEnvironment;streetMode();}
 function setEnvironment(id){if(disposed||xrSession||field?.active||!Object.hasOwn(ENVIRONMENTS,id))return false;if(id!==activeEnvironment){if(id!=="ambulance"&&!environmentMeshes.has(id)){const g=buildEnvironment(THREE,id,{box,mat,cyl});cabin.add(g);environmentMeshes.set(id,g)}activeEnvironment=id;}view("interior");setMentorState(mentorFrame,mentorPermit);return true}
 const base=box(outside,10,.10,11,0,-.05,0,floor);let exteriorLoaded=false,exteriorLoading=false,disposed=false,selected=null,currentView="interior",raf=0,ktx=null,exteriorName="";
 const loadingLabel=document.createElement("div");loadingLabel.style.cssText="position:absolute;bottom:10px;left:10px;right:10px;color:white;font:12px Arial;pointer-events:none;text-shadow:0 1px 4px black";host.append(loadingLabel);
 function exterior(){
 if(exteriorLoaded||exteriorLoading)return;exteriorLoading=true;loadingLabel.textContent="Cargando exterior detallado CC0…";
 function accept(g,name){if(disposed){disposeObject(g.scene);return}const model=g.scene;if(lowPower)limitTextures(model);const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3()),scale=6.3/Math.max(size.x,size.y,size.z,.001);model.scale.setScalar(scale);model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);outside.add(model);exteriorLoaded=true;exteriorLoading=false;exteriorName=name;if(currentView==="exterior")loadingLabel.textContent=name}
 function fallback(){if(disposed)return;if(currentView==="exterior")loadingLabel.textContent="Cargando ambulancia local…";new GLTFLoader().load("./assets/ambulance-kenney.glb",g=>accept(g,"Exterior de respaldo · Kenney CC0"),undefined,()=>{exteriorLoading=false;if(currentView==="exterior")loadingLabel.textContent="No se pudo cargar el exterior."})}
 if(lowPower||navigator.connection?.saveData||navigator.onLine===false){fallback();return}
 try{ktx=new KTX2Loader().setTranscoderPath("https://cdn.jsdelivr.net/npm/three@0.186.0/examples/jsm/libs/basis/").detectSupport(renderer);new GLTFLoader().setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder).load("https://tevy.dev/models/ambulance/v1/lod0.glb",g=>accept(g,"Exterior detallado · tevy v1 CC0"),undefined,fallback)}catch{fallback()}
 }
 const installed=new Map(),inflight=new Map();
 function bounds(o){o.updateMatrixWorld(true);return new THREE.Box3().setFromObject(o)}
 function fit(model,parent,target,base,flat){const pivot=new THREE.Group(),holder=new THREE.Group();holder.add(model);pivot.add(holder);let b=bounds(holder),s=b.getSize(new THREE.Vector3());if(flat&&s.x>s.z)holder.rotation.y=Math.PI/2;b=bounds(holder);s=b.getSize(new THREE.Vector3());const length=flat?s.z:s.y;if(!Number.isFinite(length)||length<.01||flat&&(s.y>length*.42||s.x>length*.67))throw Error("Dimensiones o pose inválidas");holder.scale.setScalar(target/length);b=bounds(holder);const c=b.getCenter(new THREE.Vector3());holder.position.set(-c.x,base-b.min.y,-c.z);parent.add(pivot);return pivot}
 function restoreBreath(){for(const m of breathMeshes){m.p.array.set(m.original);m.p.needsUpdate=true}for(const m of skinMaterials)m.mat.color.copy(m.original);breathMeshes=[];skinMaterials=[]}
 // The installed GLB is a static scan, not a rig. Deform only local thorax and head regions.
 // All deformation is computed from the undeformed geometry, never accumulated frame over frame.
 function prepareBreath(pivot){restoreBreath();bed.updateWorldMatrix(true,true);const inv=bed.matrixWorld.clone().invert(),materials=new Set();let budget=90000;
 pivot.traverse(m=>{if(!m.isMesh)return;for(const mat of Array.isArray(m.material)?m.material:[m.material]){if(mat?.color&&/\bskin\b/i.test(mat.name)&&!materials.has(mat)){materials.add(mat);skinMaterials.push({mat,original:mat.color.clone()})}}
 if(m.isSkinnedMesh||!m.geometry?.attributes?.position||m.geometry.attributes.position.count>budget)return;
 if(!m.userData.acsaBreathClone){m.geometry=m.geometry.clone();m.userData.acsaBreathClone=true}const p=m.geometry.attributes.position;if(p.isInterleavedBufferAttribute)return;budget-=p.count;
 const original=new Float32Array(p.array),delta=new Float32Array(p.array.length),head=new Float32Array(p.array.length),matrix=new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld),reverse=matrix.clone().invert(),q=new THREE.Vector3(),local=new THREE.Vector3();let active=false;
 for(let n=0;n<p.count;n++){q.fromBufferAttribute(p,n).applyMatrix4(matrix);const z=q.z*headSign,w=Math.exp(-Math.pow((z+.30)/.23,2)-Math.pow(q.x/.24,2))*THREE.MathUtils.smoothstep(q.y,.80,.99);
 local.copy(q);local.y+=w*.019;local.applyMatrix4(reverse);const i=n*3;delta[i]=local.x-original[i];delta[i+1]=local.y-original[i+1];delta[i+2]=local.z-original[i+2];
 // Small head turn around the neck, blended into the neck rather than translating the entire patient.
 const h=1-THREE.MathUtils.smoothstep(z,-.61,-.49),angle=.065*h,rz=q.z+.55*headSign;
 local.set(q.x*Math.cos(angle)+rz*Math.sin(angle),q.y,-q.x*Math.sin(angle)+rz*Math.cos(angle)-.55*headSign).applyMatrix4(reverse);
 head[i]=local.x-original[i];head[i+1]=local.y-original[i+1];head[i+2]=local.z-original[i+2];if(w>.015||h>.001)active=true}
 if(active){p.setUsage(THREE.DynamicDrawUsage);breathMeshes.push({p,original,delta,head})}})}
 function flipPatient(){if(!humanVisual)return;restoreBreath();humanVisual.rotation.y+=Math.PI;headSign*=-1;prepareBreath(humanVisual);accessoriesDirty=true}
 function animatePatient(t){const dt=lastMotion?Math.min(.1,Math.max(0,(t-lastMotion)/1000)):0;lastMotion=t;const running=lastState?.phase==="running"&&!reduced.matches;
 if(running){const simDt=dt*motionSpeed;faceSeconds+=dt;breathPhase=breathStep(breathPhase,simDt,lastVitals?.rr);headCue=Math.max(0,headCue-simDt);displayStress+=(THREE.MathUtils.clamp(lastState?.stress||0,0,1)-displayStress)*Math.min(1,simDt*2.5)}
 // Freeze during pause; reset explicitly at the beginning of each case.
 if(lastState?.clinical?.consciousness==="unresponsive")headCue=0;
 const inhale=(1-Math.cos(breathPhase))*.5,amp=reduced.matches?0:inhale*(1-.42*displayStress);
 const turn=reduced.matches||lastState?.clinical?.consciousness==="unresponsive"||headCue<=0?0:Math.sin(Math.PI*THREE.MathUtils.clamp(headCue/1.8,0,1));
 chest.scale.y=.14*(1+.10*amp);fallbackHead.rotation.y=.065*turn;fallbackHead.position.x=.012*turn;
 patientAnimation?.update({dt:dt*motionSpeed,phase:breathPhase,cue:headCue,running,reduced:reduced.matches,stress:displayStress});runtimeRig?.update({seconds:faceSeconds,speaking:patientSpeaking,unresponsive:lastState?.clinical?.consciousness==="unresponsive",breathing:lastVitals?.rr!==0,phase:breathPhase,cue:headCue,stress:displayStress,reduced:reduced.matches});if(t-lastMotionSample<65)return;lastMotionSample=t;
 for(const m of breathMeshes){const a=m.p.array;for(let n=0;n<a.length;n++)a[n]=m.original[n]+m.delta[n]*amp+m.head[n]*turn;m.p.needsUpdate=true}
 // Mild visual pallor only; not a diagnostic or physiologic model.
 for(const m of skinMaterials){m.mat.color.copy(m.original);m.mat.color.r*=.91-.13*displayStress;m.mat.color.g*=.775+.035*displayStress;m.mat.color.b*=.73+.115*displayStress}
 }
 async function loadAsset(id,file,{localOnly=false}={}){if(!ASSETS[id]||disposed||inflight.has(id))return false;const ctrl=new AbortController();inflight.set(id,ctrl);const timeout=setTimeout(()=>ctrl.abort(),25000);onAssetStatus(id,"loading","Cargando modelo…");let g,pivot;try{g=await readAsset(id,{file,signal:ctrl.signal,localOnly});if(disposed){disposeObject(g.scene);return false}if(ctrl.signal.aborted){disposeObject(g.scene);g=null;throw Error("Tiempo de carga agotado")}if(lowPower)limitTextures(g.scene);if(id==="patient")pivot=fit(g.scene,detailHuman,PATIENT_LENGTH_METRES,.78,true);else if(id==="oxygen")pivot=fit(g.scene,oxygenDetailed,1.02,0,false);else pivot=fit(g.scene,defib,.28,0,false);const old=installed.get(id);if(id==="patient"){const caps=characterCapabilities(g.scene,g.animations);const next=createPatientAnimation(THREE,g.scene,g.animations);const nextRuntime=!caps.articulated?createRuntimePatientRig(THREE,pivot,bed,{daniel:!file}):null;try{headSign=1;prepareBreath(pivot)}catch(e){next?.dispose();nextRuntime?.dispose();throw e}patientAnimation?.dispose();runtimeRig?.dispose();patientAnimation=next;runtimeRig=nextRuntime;humanVisual=pivot;renderer.domElement.dataset.face=runtimeRig?.face?"active":"none";patient.visible=false;const info=document.getElementById("patient-rig-status");if(info)info.textContent=caps.articulated?"Esqueleto detectado · "+caps.bones+" huesos · "+(caps.breathing?"respiración articulada":"sin clip de respiración")+" · "+(caps.response?"respuesta articulada":"sin clip de respuesta"):runtimeRig?"Articulación visual local · "+runtimeRig.meshes+" mallas / "+runtimeRig.vertices+" vértices · cabeza y tórax":"Modelo estático detallado · deformación aproximada";}if(id==="oxygen")oxygen.visible=false;if(id==="defib")defibFallback.visible=false;if(old){old.removeFromParent();disposeObject(old)}installed.set(id,pivot);accessoriesDirty=true;onAssetStatus(id,"ready",id==="patient"&&patientAnimation?"Modelo articulado cargado":file?"Modelo local cargado":"Modelo detallado cargado");return true}catch(e){if(pivot){pivot.removeFromParent();disposeObject(pivot)}else if(g)disposeObject(g.scene);if(id==="patient"&&humanVisual)prepareBreath(humanVisual);if(!disposed)onAssetStatus(id,installed.has(id)?"ready":"fallback",(installed.has(id)?"Se conservó el modelo previo":"Respaldo activo")+" · "+(ctrl.signal.aborted?"Tiempo de carga agotado":String(e.message||"Error de carga").slice(0,180)));return false}finally{clearTimeout(timeout);inflight.delete(id)}}
 let loadingPremium=false;async function loadPremium(){if(loadingPremium)return;loadingPremium=true;try{for(const id of ["patient","oxygen","defib"]){if(disposed)break;if(!installed.has(id))await loadAsset(id)}}finally{loadingPremium=false}}
 let field=null,xrSession=null,xrMode=null,xrPlaced=false,requesting=false,quality="auto",frameStart=0,frameCount=0,lastRender=0;const budget=createRenderBudget({width:host.clientWidth,height:host.clientHeight,dpr:devicePixelRatio||1,lowPower});let ratio=budget.ratio;const originalBackground=scene.background,originalFog=scene.fog;const savedView={mode:"interior",position:new THREE.Vector3(),target:new THREE.Vector3()};
 let framedView="interior",lastW=0,lastH=0;const resize=()=>{if(xrSession)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);ratio=budget.resize({width:w,height:h,dpr:devicePixelRatio||1});if(Math.abs(renderer.getPixelRatio()-ratio)>.005)renderer.setPixelRatio(ratio);if(w!==lastW||h!==lastH){renderer.setSize(w,h,false);lastW=w;lastH=h}camera.aspect=w/h;if(field?.camera&&field.state.mode==="native")return;camera.fov=cameraFov(framedView,camera.aspect);camera.updateProjectionMatrix()};const observer=new ResizeObserver(resize);observer.observe(host);resize();
 // In clinical views drag rotates the gaze around the provider, not the stretcher.
 const eye=new THREE.Vector3(),deltaEye=new THREE.Vector3();
 let fixedEye=false,focusDistance=1;
 controls.addEventListener("change",()=>{
  if(!fixedEye||!controls.enabled||xrSession||field?.active)return;
  const distance=controls.target.distanceTo(camera.position);
  deltaEye.subVectors(eye,camera.position);
  controls.target.add(deltaEye);camera.position.copy(eye);
  camera.zoom=THREE.MathUtils.clamp(focusDistance/Math.max(.01,distance),.84,1.85);
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 });
 function view(mode){if(xrSession||field?.active)return;if(mode==="exterior"&&activeEnvironment!=="ambulance")mode="interior";applyEnvironment();const p=cameraPreset(mode),limits=cameraLimits(p.name);if(p.name==="connections"&&headSign<0)for(const v of [p.position,p.target]){v[0]=.52-v[0];v[2]=.24-v[2]}
 currentView=framedView=p.name;const ext=p.name==="exterior",cut=p.name==="cutaway";cabin.visible=!ext;outside.visible=ext;fixedEye=false;camera.zoom=1;
 shell.visible=upperCabinets.visible=activeEnvironment==="ambulance"&&!ext&&!cut;loadingLabel.textContent="";
 controls.enableDamping=true;controls.enableRotate=limits.rotate;controls.enablePan=limits.pan;controls.enableZoom=limits.zoom;controls.minDistance=limits.rotate?limits.minDistance:.01;controls.maxDistance=limits.maxDistance;controls.minPolarAngle=limits.minPolarAngle;controls.maxPolarAngle=limits.maxPolarAngle;
 camera.fov=cameraFov(p.name,camera.aspect);camera.updateProjectionMatrix();if(ext){exterior();if(exteriorLoaded)loadingLabel.textContent=exteriorName}
 controls.enableDamping=false;controls.update();
 if(nightGroup.visible&&mode==="interior"){camera.position.set(-.72,1.62,2.6);controls.target.set(.15,1.12,-1.1)}else{camera.position.set(...p.position);controls.target.set(...p.target)}controls.update();camera.lookAt(controls.target);
 fixedEye=!ext&&!cut;eye.copy(camera.position);focusDistance=eye.distanceTo(controls.target);
 controls.enableDamping=true;controls.enablePan=!fixedEye;controls.rotateSpeed=fixedEye?-.38:1;
 if(fixedEye){controls.minDistance=focusDistance/1.85;controls.maxDistance=focusDistance/.84;controls.maxPolarAngle=2.65}
 }
 view("interior");
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let down=null;
 function pd(e){if(xrSession||field?.active)return;down={x:e.clientX,y:e.clientY}}function pu(e){if(xrSession||field?.active)return;if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>9||currentView==="exterior"){down=null;return}down=null;const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const found=ray.intersectObjects(pickers,false)[0];
 const instruments={monitor:mon,oxygen:oxygen.visible?oxygen:oxygenDetailed,defib,bag,radio};
 const precise=ray.intersectObjects(Object.values(instruments),true).find(h=>{
  for(let n=h.object;n;n=n.parent)if(!n.visible)return false;
  return true
 });
 let zone=found?.object.userData.zone;
 if(precise&&(!found||precise.distance<found.distance+.09)){
  let n=precise.object;while(n&&n.parent!==cabin)n=n.parent;
  zone=Object.keys(instruments).find(k=>instruments[k]===n)||zone;
 }
 // Select attached equipment through its own mesh, never apply an intervention on touch.
 const attached=[sensors,o2Mask].filter(g=>g.visible);
 if(attached.length){
  const contact=ray.intersectObjects(attached,true)[0];
  if(contact&&(!precise||contact.distance<precise.distance)&&(!humanVisual||!ray.intersectObject(humanVisual,true).some(h=>h.distance+.005<contact.distance))){
   let part=contact.object;while(part.parent!==bed&&part.parent)part=part.parent;
   zone=part===o2Mask?"oxygen":"monitor";
  }
 }
 if(zone)onSelect(zone)}
 renderer.domElement.addEventListener("pointerdown",pd);renderer.domElement.addEventListener("pointerup",pu);renderer.domElement.addEventListener("pointercancel",()=>down=null);
 function highlight(id){bedside.select(id);selected=id;if(id==="head"&&lastState?.phase==="running"&&!reduced.matches)headCue=1.8;for(const [k,o] of Object.entries(markers)){o.material.color.set(k===id?0xf8cb67:0x6bdcff);o.material.opacity=k===id?.25:.065}}
 let lastState=null,lastVitals=null;
 function sync(s,v,speed=1){nightButton.disabled=!!(xrSession||field?.active);if(s.phase==="ready"||lastState&&s.t<lastState.t){if(lastState&&(lastState.phase!=="ready"||s.t<lastState.t)){restoreMoved();hideClinicalTools()}faceSeconds=0;patientSpeaking=false;breathPhase=0;headCue=0;displayStress=0;patientAnimation?.reset();runtimeRig?.reset();lastPatientTurns=0}const turns=(s.dialogue||[]).filter(d=>d.who==="patient").length;if(s.phase==="running"&&turns>lastPatientTurns&&!reduced.matches)headCue=1.8;lastPatientTurns=turns;motionSpeed=THREE.MathUtils.clamp(Number(speed)||1,1,4);if(lastState&&s.t<lastState.t)placement.reset();lastState=s;lastVitals=v;
 const jobs={};
 if(s.phase==="running"&&!arLayoutActive&&currentView!=="exterior"&&currentView!=="tutors"){
  for(const task of Object.values(s.tasks||{}))if(task.end>s.t)jobs[task.who]={elapsed:s.t-task.start,left:task.end-s.t};
 }
 const working=Object.keys(jobs).length>0;
 crew.work(jobs);
 if(working||wasWorking)crew.show(working||(mentorPermit&&currentView==="tutors"&&activeEnvironment==="ambulance"&&!xrSession&&!field?.active),mentorFrame);
 wasWorking=working;placement.sync();if(s.phase!=="running"||s.clinical?.consciousness==="unresponsive")patientSpeaking=false;if(s.phase!=="running"&&xrSession){releaseAllVR();cancelARInput();clearContact()}field?.sync(s);marker.visible=s.bleeding;marker.scale.set(.041+.017*displayStress,.006,.046+.018*displayStress);const eq=s.equipment||{};if(accessoriesDirty&&(eq.monitor||eq.oxygen))rebuildAccessories();sensors.visible=monIndicator.visible=!!eq.monitor;o2Mask.visible=!!eq.oxygen;
 const connected=[eq.monitor?"monitor":"",eq.oxygen?"oxygen":""].filter(Boolean).join(" ");
 if(renderer.domElement.dataset.connected!==connected)renderer.domElement.dataset.connected=connected;defibIndicator.visible=!!eq.defib;inventory.visible=!!eq.bag;document.getElementById("room-state").textContent=""+(s.phase==="running"?"Caso activo · "+s.t+" s · FR "+v.rr+" rpm":s.phase==="finished"?"Caso finalizado":"Caso en pausa / preparado");cx.fillStyle="#020a0d";cx.fillRect(0,0,512,300);cx.font="bold 18px Arial";cx.fillStyle="#dce9ee";cx.fillText(eq.monitor?"ACSA SIM · CONECTADO":"ACSA SIM · TELEMETRÍA DOCENTE",16,26);const rows=[["FC",v.hr,"#62f8a1"],["SpO₂",v.spo2,"#6bd9ff"],["EtCO₂",v.etco2,"#f1ce72"],["PA",v.sbp+"/"+v.dbp,"#ffffff"]];rows.forEach(([label,val,color],i)=>{const y=65+i*59;cx.fillStyle=color;cx.font="18px Arial";cx.fillText(label,18,y);cx.font="bold 36px monospace";cx.fillText(String(val),365,y+10);cx.strokeStyle=color;cx.beginPath();for(let x=0;x<280;x++){const time=s.t+x/280*6,p=i===2?(time*v.rr/60)%1:rhythmPhase(time,v.hr,s.clinical?.rhythm);const amp=i===0?(Math.exp(-Math.pow((p-.30)/.045,2))*24-Math.exp(-Math.pow((p-.38)/.05,2))*9):i===1?Math.sin(p*Math.PI)**2*20:i===2?(p>.2&&p<.8?19:0):3;const yy=y+13-amp;x?cx.lineTo(x+75,yy):cx.moveTo(x+75,yy)}cx.stroke()});tex.needsUpdate=true}
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 // Existing mentor artwork on spatial display panels. These are 2D portraits in the 3D scene, not new human meshes.
 const placement=createPlacement(THREE,host,scene,camera,id=>{
  if(accessoriesDirty)rebuildAccessories();
  return id==="mask"?o2Mask.children[0]:sensors.children[0]
 },()=>lastState,onXRAction);
 const bedside=createBedside(THREE,scene),sight=new THREE.Vector3(),patientAxis=new THREE.Vector3(.303,-.28,-.595).normalize();
 let wasWorking=false;const crew=createTutorSeat(THREE,cabin);
 const mentorBodies=createMentorBodies(THREE,cabin,{autoLoad:!lowPower,onReady:()=>{if(!disposed)setMentorState(mentorFrame,mentorPermit)}});let mentorFrame=null,mentorPermit=false,lastMentorTick=0;const mentorPanels=new THREE.Group();cabin.add(mentorPanels);mentorPanels.position.set(.40,1.57,-2.145);mentorPanels.visible=false;
 let speakingMentor=null;const panels={};for(const [id,x] of [["apollo",-.24],["sophia",.24]]){const card=document.createElement("canvas");card.width=512;card.height=384;const ctx=card.getContext("2d"),map=new THREE.CanvasTexture(card);map.colorSpace=THREE.SRGBColorSpace;textureSet.push(map);const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.43,.3225),new THREE.MeshBasicMaterial({map}));mesh.position.x=x;mesh.userData.mentor=id;mentorPanels.add(mesh);const image=new Image();panels[id]={ctx,map,image,loaded:false};image.onload=()=>{if(disposed)return;panels[id].loaded=true;paintMentor(id)};image.src="./assets/"+id+"-estado-neutral.png";paintMentor(id)}

 function paintMentor(id){const p=panels[id];if(!p)return;const {ctx,map,image,loaded}=p;ctx.fillStyle="#081b2c";ctx.fillRect(0,0,512,384);if(loaded){const w=image.naturalWidth,h=image.naturalHeight,k=Math.min(512/w,320/h);ctx.drawImage(image,(512-w*k)/2,8,w*k,h*k)}ctx.fillStyle=speakingMentor===id?"#d6b478":"#53748c";ctx.fillRect(0,330,512,54);ctx.fillStyle="#ffffff";ctx.font="bold 30px Arial";ctx.fillText(id.toUpperCase()+(speakingMentor===id?" · HABLANDO":""),18,367);map.needsUpdate=true}
 function setMentorState(frame,allowed){mentorFrame=frame;mentorPermit=!!allowed;const seated=mentorPermit&&currentView==="tutors"&&activeEnvironment==="ambulance"&&!xrSession&&!field?.active;crew.show(seated||wasWorking,frame);const body=mentorBodies.set(frame,!seated&&mentorPermit&&!arLayoutActive&&currentView!=="exterior");mentorPanels.visible=!!xrSession&&xrMode==="immersive-vr"&&mentorPermit&&!!frame&&!body;for(const child of mentorPanels.children)child.visible=child.userData.mentor===frame?.who;return body}
 function mentorSpeech(e){const d=e.detail||{};mentorBodies.voice(d);crew.voice(d);if(d.who==="patient"&&d.phase!=="progress")patientSpeaking=d.phase==="start"&&lastState?.phase==="running";if(d.who==="patient"&&d.phase==="start"&&lastState?.phase==="running"&&!reduced.matches){headCue=1.8;return}if(!panels[d.who])return;if(d.phase==="start")speakingMentor=d.who;else if(d.phase==="end"&&speakingMentor===d.who)speakingMentor=null;else return;for(const id of Object.keys(panels))paintMentor(id)}
 window.addEventListener("acsa:mentor-voice",mentorSpeech);
 const controllerRay=new THREE.Raycaster(),direction=new THREE.Vector3(),origin=new THREE.Vector3(),rotation=new THREE.Matrix4();
 // AR uses real-world hit testing and an isolated transparent overlay, not the ordinary page UI.
 let hitSource=null,arReady=false,arYaw=0,gazeId=null,gazeSince=0,gazeFired=false,lastViewer=null,arManual=false,floorEstimate=null,manualOffset=0;
 let worldAnchor=null,anchorRequest=null,anchorGeneration=0,spatialRef=null,trackingState="waiting",lastSpatialUpdate=0,placementMode="none";
 // Move the same scene objects temporarily into an independent life-size floor scene.
 // The patient stays under the original bed coordinate system for its local deformation.
 const arRoot=new THREE.Group();arRoot.name="ACSA clinical AR 1:1";arRoot.visible=false;scene.add(arRoot);
 const arLocator=new THREE.Mesh(new THREE.RingGeometry(.28,.30,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x72e5bb,side:THREE.DoubleSide,transparent:true,opacity:.8,depthWrite:false}));arLocator.position.y=.025;arRoot.add(arLocator);
 const originals=new Map(),bedVisibility=new Map();let arLayoutActive=false;
 const arEquipment={bag,radio,oxygen,oxygenDetailed,defib,mon,defibIndicator};
 function moveAR(object,position){originals.set(object,{parent:object.parent,position:object.position.clone(),quaternion:object.quaternion.clone(),scale:object.scale.clone()});arRoot.add(object);object.position.set(...position)}
 function enterClinicalAR(){if(arLayoutActive)return;arLayoutActive=true;rainAudio.set(false);const keep=new Set([patient,detailHuman,marker,sensors,o2Mask]);for(const child of bed.children)if(!keep.has(child)){bedVisibility.set(child,child.visible);child.visible=false}moveAR(bed,[0,-PATIENT_FLOOR_OFFSET,0]);for(const [id,object] of Object.entries(arEquipment))moveAR(object,AR_LAYOUT[id]);for(const [id,object] of Object.entries(markers))if(AR_HOTSPOTS[id])moveAR(object,AR_HOTSPOTS[id]);arRoot.scale.setScalar(1);arRoot.visible=false;cabin.visible=false;accessoriesDirty=true}
 function leaveClinicalAR(){if(!arLayoutActive)return;arRoot.visible=false;for(const [object,o] of originals){o.parent.add(object);object.position.copy(o.position);object.quaternion.copy(o.quaternion);object.scale.copy(o.scale)}for(const [object,visible] of bedVisibility)object.visible=visible;originals.clear();bedVisibility.clear();arRoot.position.set(0,0,0);arRoot.rotation.set(0,0,0);arLayoutActive=false;rainAudio.set(nightGroup.visible);accessoriesDirty=true}
 function placeClinical(pos,yaw,manual){spatialGuard.reset();restoreMoved();hideClinicalTools();clearAnchor();manualOffset=0;placementMode=manual?"estimated":"surface";anchorRequest=anchorPose(pos,yaw);arRoot.scale.setScalar(1);arRoot.position.set(pos.x,pos.y,pos.z);arRoot.rotation.set(0,yaw,0);arRoot.visible=true;bed.visible=true;detailHuman.visible=true;patient.visible=!humanVisual;arRoot.updateMatrixWorld(true);xrPlaced=true;arManual=manual;arReticle.visible=false;if(arPlace){arPlace.disabled=false;arPlace.textContent="Reubicar paciente"}if(arManualButton)arManualButton.textContent="Encontrar a Daniel";if(arHeight)arHeight.hidden=!manual;arMessage(manual?"XR 39 · Posición fija sobre suelo estimado. Ajustá la altura si hace falta.":"XR 39 · Posición fija sobre superficie detectada. Desplazate alrededor del paciente con cuidado.")}

 const arOverlay=document.getElementById("ar-overlay"),arHint=document.getElementById("ar-hint"),arPlace=document.getElementById("ar-place"),arManualButton=document.getElementById("ar-manual"),arHeight=document.getElementById("ar-height"),arUp=document.getElementById("ar-up"),arDown=document.getElementById("ar-down");
 const spatialGuard=makeTrackingGuard();let calibrationA=null;
 const arCalCapture=document.getElementById("ar-cal-capture"),arCalReset=document.getElementById("ar-cal-reset"),arCalStatus=document.getElementById("ar-cal-status");
 function clearCalibration(){calibrationA=null;if(arCalCapture)arCalCapture.textContent="Registrar punto A";if(arCalStatus)arCalStatus.textContent="Marcá dos puntos del piso separados por 1 m real. Calibración diagnóstica, no modifica la escala."}
 function captureCalibration(){if(xrPlaced||trackingState!=="tracked"||!arReady||!arReticle.visible){if(arCalStatus)arCalStatus.textContent="Reubicá al paciente primero y esperá una superficie detectada.";return}const p=new THREE.Vector3().setFromMatrixPosition(arReticle.matrix);if(!calibrationA){calibrationA=p.clone();arCalCapture.textContent="Registrar punto B";arCalStatus.textContent="Punto A guardado. Apuntá a la segunda marca física.";return}const d=calibrationResult(calibrationA,p);calibrationA=null;arCalCapture.textContent="Registrar punto A";arCalStatus.textContent=d?"Medición XR: "+d.horizontal.toFixed(2)+" m · desnivel "+Math.round(d.vertical*100)+" cm · "+(d.withinTolerance?"dentro de tolerancia de prueba":"fuera de tolerancia; revisá el seguimiento"):"Medición inválida."}
 arCalCapture?.addEventListener("click",captureCalibration);arCalReset?.addEventListener("click",clearCalibration);
 const arReticle=new THREE.Mesh(new THREE.RingGeometry(.065,.085,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x72e5bb,side:THREE.DoubleSide}));arReticle.matrixAutoUpdate=false;arReticle.visible=false;scene.add(arReticle);
 const gazeDot=new THREE.Mesh(new THREE.RingGeometry(.006,.010,24),new THREE.MeshBasicMaterial({color:0xe8c887,depthTest:false,transparent:true,opacity:.85}));gazeDot.visible=false;gazeDot.renderOrder=1000;scene.add(gazeDot);
 const trackedGloves=createTrackedGloves(THREE,scene),depthGloves=createDepthGloves(THREE,scene,HAND_EDGES),arVision=createARVision(renderer,depthGloves);let handVisualCount=-1;
 function updateHandVisualStatus(count){if(count===handVisualCount)return;handVisualCount=count;const el=document.getElementById("ar-glove-status");if(el)el.textContent=count?count+" "+(count===1?"mano virtual activa":"manos virtuales activas"):"Sin seguimiento de manos · interacción táctil disponible";}
 function arMessage(text){if(arHint)arHint.textContent=text;onXRStatus(text)}
 function placeOnSurface(){if(xrMode!=="immersive-ar"||!arReady||!arReticle.visible)return false;const pos=new THREE.Vector3().setFromMatrixPosition(arReticle.matrix);placeClinical(pos,arYaw,false);return true}
 function placeManual(){if(xrMode!=="immersive-ar"||!lastViewer||floorEstimate===null)return false;const p=lastViewer.position,o=lastViewer.orientation,q=new THREE.Quaternion(o.x,o.y,o.z,o.w),f=new THREE.Vector3(0,0,-1).applyQuaternion(q);manualOffset=0;const pos=estimateStablePlacement(p,f,floorEstimate);placeClinical(pos,pos.yaw,true);return true}
 arManualButton?.addEventListener("click",placeManual);const adjustHeight=delta=>{if(!xrPlaced||!arManual)return;const next=THREE.MathUtils.clamp(manualOffset+delta,-.8,.8);arRoot.position.y+=next-manualOffset;manualOffset=next;arMessage("XR 39 · Daniel · ajuste de altura "+Math.round(manualOffset*100)+" cm (aproximado).")};const raise=()=>adjustHeight(.05),lower=()=>adjustHeight(-.05);arUp?.addEventListener("click",raise);arDown?.addEventListener("click",lower);
 function placeOrReset(){if(xrPlaced){spatialGuard.reset();restoreMoved();hideClinicalTools();clearAnchor();placementMode="none";xrPlaced=false;arManual=false;arRoot.visible=false;arReady=false;if(arHeight)arHeight.hidden=true;if(arManualButton)arManualButton.textContent="Encontrar a Daniel";if(arPlace){arPlace.textContent="Colocar paciente";arPlace.disabled=true}arMessage("Buscá una superficie horizontal o usá colocación aproximada.")}else placeOnSurface()}
 arPlace?.addEventListener("click",placeOrReset);const arExit=document.getElementById("ar-exit");const exitFromOverlay=()=>stopXR();arExit?.addEventListener("click",exitFromOverlay);
 function preventOverlaySelect(e){if(e.target.closest("button, #ar-clinical-panel, #ar-manipulation"))e.preventDefault()}arOverlay?.addEventListener("beforexrselect",preventOverlaySelect);
 // VR action panel rendered in the actual immersive scene, with ray/dwell hit testing.
 const menuCanvas=document.createElement("canvas");menuCanvas.width=768;menuCanvas.height=512;
 const menuCtx=menuCanvas.getContext("2d"),menuTexture=new THREE.CanvasTexture(menuCanvas);menuTexture.colorSpace=THREE.SRGBColorSpace;textureSet.push(menuTexture);
 const xrPanel=new THREE.Mesh(new THREE.PlaneGeometry(.64,.427),new THREE.MeshBasicMaterial({map:menuTexture,side:THREE.DoubleSide,depthTest:false,transparent:true}));xrPanel.renderOrder=900;xrPanel.visible=false;scene.add(xrPanel);
 let menuZone="case",menuItems=[],menuSignature="",menuNotice="",menuConfirm=null,menuNeedsPose=false,dwell={id:null,since:0,fired:false};
 function clipped(t,n){const s=String(t||"");return s.length>n?s.slice(0,n-1)+"…":s}
 function paintXRMenu(force=false){if(!xrPanel.visible)return;const data=onXRMenu(menuZone)||{title:"Caso",items:[]};let items=data.items.slice(0,6);if(menuConfirm)items=[{id:"confirm_"+menuConfirm,label:menuConfirm==="case_finish"?"Confirmar finalización":"Confirmar registro simulado",enabled:true},{id:"cancel_control",label:"Cancelar",enabled:true}];const sig=JSON.stringify([data.title,items,menuNotice,menuConfirm]);if(!force&&sig===menuSignature)return;menuSignature=sig;menuItems=items;const x=menuCtx;x.clearRect(0,0,768,512);x.fillStyle="#081c2ef5";x.fillRect(0,0,768,512);x.strokeStyle="#d3b579";x.lineWidth=4;x.strokeRect(3,3,762,506);x.fillStyle="#f3d6a0";x.font="bold 34px Arial";x.fillText(clipped(menuConfirm?"Confirmar acción":data.title,34),24,45);x.fillStyle="#d4e4ef";x.font="22px Arial";x.fillText(clipped(menuNotice||data.subtitle||"Mirá o apuntá a una opción",58),24,88);items.forEach((a,i)=>{const y=112+i*62;x.fillStyle=a.enabled?"#183b53":"#25303a";x.fillRect(16,y,736,54);x.fillStyle=a.enabled?"#ffffff":"#a1aab0";x.font="bold 26px Arial";x.fillText(clipped(a.label,47),30,y+36)});menuTexture.needsUpdate=true}
 function openXRMenu(zone){if(xrMode!=="immersive-vr")return;vrContact=null;menuZone=zone;menuNotice="";menuConfirm=null;menuNeedsPose=true;xrPanel.visible=true;dwell={id:null,since:0,fired:false};paintXRMenu(true)}
 function positionMenu(pose){if(!menuNeedsPose||!pose)return;menuNeedsPose=false;const p=pose.transform.position,o=pose.transform.orientation,q=new THREE.Quaternion(o.x,o.y,o.z,o.w);const d=new THREE.Vector3(.28,-.04,-.86).applyQuaternion(q);xrPanel.position.set(p.x+d.x,p.y+d.y,p.z+d.z);xrPanel.quaternion.copy(q);xrPanel.updateMatrixWorld(true)}
 function rayTarget(ray){scene.updateMatrixWorld(true);if(xrPanel.visible&&!menuNeedsPose){const m=ray.intersectObject(xrPanel,false)[0];if(m){const i=menuRow(m.uv?.y,menuItems.length);return i>=0?"action:"+menuItems[i].id:null}}const hit=ray.intersectObjects(pickers,false)[0];return hit?"zone:"+hit.object.userData.zone:null}
 function activateTarget(target){if(!target)return;if(target.startsWith("zone:")){inspectXR(target.slice(5));return}const id=target.slice(7);if(!menuItems.some(a=>a.id===id&&a.enabled))return;if(id==="case_menu"){openXRMenu("case");return}if(["case_assessment","case_primary2","case_secondary"].includes(id)){openXRMenu(id);return}if(id==="case_exit"){stopXR();return}if(id==="control"||id==="case_finish"){menuConfirm=id;menuNotice=id==="case_finish"?"Finalizar el ejercicio":"Acción de entrenamiento, no procedimiento real";paintXRMenu(true);return}if(id==="cancel_control"){vrContact=null;menuConfirm=null;menuNotice="Acción cancelada";paintXRMenu(true);return}let r;if(id==="confirm_contact"){
 const tool=vrContact;vrContact=null;
 r=tool&&canConfirmContact(lastState,tool,atContact(tool),xrSession?.visibilityState==="visible")?onXRAction(contactAction(tool),{tool,source:"vr-contact"}):{ok:false,detail:"Contacto vencido. Volvé a colocar el material."};
 }else r=onXRAction(id==="confirm_control"?"control":id==="confirm_case_finish"?"case_finish":id);menuConfirm=null;menuNotice=clipped(r?.detail||"Acción no disponible",58);paintXRMenu(true)}
 function inspectXR(id){if(!id)return;if(xrMode==="immersive-vr"&&requestedTools.has(id)){highlight(id);onXRStatus(arNames[id]+" · Mantené la selección 0,4 s para mover.");return}onSelect(id);highlight(id);if(xrMode==="immersive-ar")arMessage("Objeto seleccionado. Elegí una acción simulada en el panel.");else{openXRMenu(id);onXRStatus("Objeto seleccionado: "+id+". Elegí una acción dentro de VR.")}}
 // Native tracked-pointer and hand-pinch long hold: move portable equipment only.
 const portable={bag:[bag,markers.bag],radio:[radio,markers.radio],defib:[defib,markers.defib,defibIndicator]};
 const holds=new Map(),moved=new Map(),claimed=new Set(),lastGrab=new Map();
 // AR manipulation is deliberately separate from clinical action dispatch.
 const arTake=document.getElementById("ar-take"),arCancel=document.getElementById("ar-cancel-move"),arResetTools=document.getElementById("ar-reset-tools"),arTool=document.getElementById("ar-tool"),arHandsState=document.getElementById("ar-hands-state");
 const arHandStates=new Map();let arTouch=null,lastHandStatus=0;
 const supplies={...CLINICAL_TOOLS,...KIT};
 const arNames={bag:"Bolso",radio:"Radio",defib:"Desfibrilador",...Object.fromEntries(Object.entries(supplies).map(([k,v])=>[k,v.name]))};
 function arCanMove(){return lastState?.phase==="running"&&xrMode==="immersive-ar"&&xrPlaced&&trackingState==="tracked"&&arRoot.visible&&xrSession?.visibilityState==="visible"}
 const clinicalProps={},requestedTools=new Set();let contactTool=null,completedTool=null,vrContact=null;
 const arRequestTool=document.getElementById("ar-request-tool"),arConfirmTool=document.getElementById("ar-confirm-tool"),arContactState=document.getElementById("ar-contact-state");
 for(const [id,t] of Object.entries({...CLINICAL_TOOLS,...KIT})){
  const g=new THREE.Group();g.name=t.name;g.position.set(...t.position);g.visible=false;arRoot.add(g);clinicalProps[id]=g;
  if(KIT[id])buildKit(id,g,box,cyl,mat);else if(id==="tourniquet"){box(g,.16,.028,.055,0,.012,0,mat(0x161c23,.85));box(g,.055,.028,.07,-.04,.035,0,mat(0x303741,.65));box(g,.10,.018,.023,.015,.052,0,mat(0x161c23,.55))}
  else if(id==="gauze"){for(let i=0;i<3;i++)box(g,.11,.009,.085,0,.006+i*.01,0,mat(0xe8e5d9,.95))}
  else{const roll=cyl(g,.045,.095,0,.047,0,mat(0xe3d9bf,.9));roll.rotation.z=Math.PI/2;}
  const m=new THREE.Mesh(new THREE.SphereGeometry(.09,12,8),new THREE.MeshBasicMaterial({color:0x72e5bb,transparent:true,opacity:.10,depthWrite:false}));m.userData.zone=id;g.add(m);m.position.y=.03;markers[id]=m;
  portable[id]=[g];
 }
 function availableTools(){return [...GRABBABLE,...requestedTools]}
 function nearestARPortable(point){let best=null,d=.24;for(const id of availableTools()){if(claimed.has(id))continue;const p=markers[id].getWorldPosition(new THREE.Vector3()),v=point.distanceTo(p);if(v<d){d=v;best=id}}return best}
 function clearContact(){contactTool=null;vrContact=null;if(arConfirmTool)arConfirmTool.disabled=true;if(arContactState)arContactState.textContent="Sin contacto simulado pendiente."}
 function hideClinicalTools(){vrRack.visible=false;clearContact();completedTool=null;for(const id of requestedTools){clinicalProps[id].visible=false;const i=pickers.indexOf(markers[id]);if(i>=0)pickers.splice(i,1);const opt=arTool?.querySelector('option[value="'+id+'"]');if(opt)opt.remove()}requestedTools.clear()}
 function requestClinicalTool(id){
  if(!xrSession&&field&&Object.hasOwn(supplies,id))return field.choose(id);
  if(!Object.hasOwn(supplies,id))return {ok:false,detail:"Instrumental desconocido."};
  if(!arCanMove()||lastState?.phase!=="running")return {ok:false,detail:"Iniciá el caso y colocá a Daniel en RA antes de solicitar material."};
  if(requestedTools.has(id)){if(arTool)arTool.value=id;return {ok:true,detail:arNames[id]+" ya está disponible."}}
  requestedTools.add(id);arRoot.add(clinicalProps[id]);clinicalProps[id].position.set(...supplies[id].position);clinicalProps[id].visible=true;pickers.push(markers[id]);
  if(arTool){const opt=document.createElement("option");opt.value=id;opt.textContent=arNames[id];arTool.append(opt);arTool.value=id}
  handNotice(arNames[id]+" disponible. Tomalo con pinza o por el panel táctil.");return {ok:true,detail:arNames[id]+" disponible junto a Daniel. No se registró tratamiento."}
 }
 function requestSelected(){const id=document.getElementById("ar-request-kind")?.value;const r=requestClinicalTool(id);if(arContactState)arContactState.textContent=r.detail}
 function atContact(id){const zone=markers[contactZone(id)];return requestedTools.has(id)&&!!zone&&eligibleContact(id,clinicalProps[id].getWorldPosition(new THREE.Vector3()),zone.getWorldPosition(new THREE.Vector3()))}
 function offerContact(id){if(contactTool||!atContact(id))return;contactTool=id;refreshContact();handNotice("Contacto virtual detectado. Confirmá el registro simulado en el panel.")}
 function refreshContact(){if(!contactTool)return;if(!atContact(contactTool)||!canConfirmContact(lastState,contactTool,true,arCanMove())){clearContact();return}if(arConfirmTool)arConfirmTool.disabled=false;if(arContactState)arContactState.textContent=arNames[contactTool]+" en contacto virtual con zona del caso. Confirmación pendiente."}
 function confirmContact(){const id=contactTool;if(!id||!atContact(id)||!canConfirmContact(lastState,id,true,arCanMove())){clearContact();return}const result=onXRAction(contactAction(id),{tool:id,source:"ar-contact"});if(result?.ok){completedTool=id;clearContact();if(arContactState)arContactState.textContent=result.detail;handNotice("Intervención sintética registrada; reevaluá al paciente.")}else if(arContactState)arContactState.textContent=result?.detail||"Registro no disponible."}

 function handNotice(msg){if(arHandsState)arHandsState.textContent=msg;onXRStatus(msg)}
 function snapshotTool(id){scene.updateMatrixWorld(true);return portable[id].map(o=>({o,world:o.getWorldPosition(new THREE.Vector3())}))}
 function moveTool(items,delta){for(const a of items){if(!moved.has(a.o))moved.set(a.o,a.o.position.clone());a.o.position.copy(a.o.parent.worldToLocal(a.world.clone().add(delta)))}}
 function releaseARHand(state,commit=false){if(state.id){if(!commit)rollback(state.items);claimed.delete(state.id);state.id=null;state.items=null;state.start=null}}
 function cancelTouch(){if(arTouch){claimed.delete(arTouch.id);arTouch=null;handNotice("Traslado táctil cancelado.")}if(arCancel)arCancel.disabled=true}
 function cancelARInput(){cancelTouch();for(const h of arHandStates.values()){releaseARHand(h);h.armed=false;h.closed=false}}
 function takeAR(){if(contactTool||!arCanMove()||arTouch||!availableTools().includes(arTool?.value)||claimed.has(arTool.value))return;clearContact();const id=arTool.value;claimed.add(id);arTouch={id};if(arCancel)arCancel.disabled=false;handNotice(arNames[id]+" seleccionado. Tocá un punto del suelo para dejarlo.")}
 function dropARAtRay(origin,direction){if(!arTouch||!arCanMove())return;if(contactZone(arTouch.id)){scene.updateMatrixWorld(true);const zone=markers[contactZone(arTouch.id)],hit=controllerRay.intersectObject(zone,false)[0];if(hit){const id=arTouch.id;const target=zone.getWorldPosition(new THREE.Vector3());const items=snapshotTool(id),p=clinicalProps[id].getWorldPosition(new THREE.Vector3());moveTool(items,target.clone().sub(p));cancelTouch();offerContact(id);return}}const point=floorRayPoint(origin,direction,arRoot.position.y);if(!point){handNotice("Apuntá hacia el suelo, cerca del paciente.");return}const target=new THREE.Vector3(point.x,point.y,point.z);const center=arRoot.getWorldPosition(new THREE.Vector3());if(Math.hypot(target.x-center.x,target.z-center.z)>2.5){handNotice("Elegí un lugar a menos de 2,5 m del paciente.");return}
 const id=arTouch.id,items=snapshotTool(id),marker=markers[id].getWorldPosition(new THREE.Vector3());const delta=new THREE.Vector3(target.x-marker.x,0,target.z-marker.z);moveTool(items,delta);cancelTouch();handNotice(arNames[id]+" colocado. No se registró tratamiento.")}
 function jointPoint(frame,ref,source,name){try{const space=source.hand.get(name);return space?frame.getJointPose?.(space,ref)?.transform.position:null}catch{return null}}
 function updateARHands(frame,ref,hands,t){
  const ready=arCanMove();if(arTake)arTake.disabled=!ready||!!contactTool||!!arTouch||!availableTools().includes(arTool?.value)||claimed.has(arTool?.value);if(arResetTools)arResetTools.disabled=!ready;if(arRequestTool)arRequestTool.disabled=!ready||lastState?.phase!=="running";
  if(!ready){cancelARInput();clearContact();arHandStates.clear();return}refreshContact();
  for(const [source,state] of arHandStates)if(!hands.includes(source)){releaseARHand(state);arHandStates.delete(source)}
  let tracked=0;
  for(const source of hands){let h=arHandStates.get(source);if(!h){h={closed:false,armed:false,id:null};arHandStates.set(source,h)}
   const thumb=jointPoint(frame,ref,source,"thumb-tip"),index=jointPoint(frame,ref,source,"index-finger-tip");
   if(!thumb||!index){h.filtered=null;releaseARHand(h);h.armed=false;h.closed=false;continue}
   tracked++;const closed=pinchState(h.closed,thumb,index),point=smoothPinch(h.filtered,new THREE.Vector3((thumb.x+index.x)/2,(thumb.y+index.y)/2,(thumb.z+index.z)/2),t-h.sampleTime);
   h.sampleTime=t;h.filtered=point.clone();
   if(!closed){if(h.id){const id=h.id;releaseARHand(h,true);if(contactZone(id)&&atContact(id))offerContact(id);else handNotice("Instrumental soltado. No se registró tratamiento.")}h.armed=true}
   if(closed&&!h.closed&&h.armed&&!contactTool){h.armed=false;const id=nearestARPortable(point);if(id){clearContact();claimed.add(id);h.id=id;h.start=point.clone();h.items=retain(snapshotTool(id));handNotice(arNames[id]+" agarrado con pinza. Abrí los dedos para soltar.")}}
   if(closed&&h.id){const delta=point.clone().sub(h.start);if(!motionAllowed(delta,1.5)){releaseARHand(h);h.armed=false;h.closed=true;handNotice("Movimiento fuera de alcance. Volvé a tomar el objeto.");continue}moveTool(h.items,delta)}
   h.closed=closed;
  }
  if(t-lastHandStatus>600&&!arTouch&&!Array.from(arHandStates.values()).some(h=>h.id)){lastHandStatus=t;if(arHandsState)arHandsState.textContent=tracked?"Manos detectadas · acercá pulgar e índice al instrumental.":"Sin manos WebXR detectadas · usá la alternativa táctil."}
 }
 arTake?.addEventListener("click",takeAR);arCancel?.addEventListener("click",cancelTouch);arResetTools?.addEventListener("click",restoreMoved);arRequestTool?.addEventListener("click",requestSelected);arConfirmTool?.addEventListener("click",confirmContact);

 function controllerTarget(ctrl){ctrl.updateMatrixWorld(true);rotation.extractRotation(ctrl.matrixWorld);direction.set(0,0,-1).applyMatrix4(rotation).normalize();origin.setFromMatrixPosition(ctrl.matrixWorld);controllerRay.set(origin,direction);return rayTarget(controllerRay)}
 const vrRack=new THREE.Group();cabin.add(vrRack);vrRack.visible=false;
 for(let i=0;i<4;i++)box(vrRack,.34,.022,1.48,-.84,.899+i*.26,.19,steel);
 for(const z of [-.53,.91])box(vrRack,.035,.62,.035,-1,.64+.52,z,white);
 function placeVRKit(){
  vrRack.visible=true;
  Object.keys(supplies).forEach((id,index)=>{
   const obj=clinicalProps[id];cabin.add(obj);obj.position.set(...traySlot(index));obj.visible=true;
   requestedTools.add(id);if(!pickers.includes(markers[id]))pickers.push(markers[id])
  })
 }
 function releaseAllVR(){for(const i of [...holds.keys()])releaseHold(i,false)}
 function beginHold(i,ctrl){if(vrContact||lastState?.phase!=="running"||holds.has(i)||xrMode!=="immersive-vr"||!xrPlaced)return;const target=controllerTarget(ctrl),id=target?.startsWith("zone:")?target.slice(5):null;if(!availableTools().includes(id)||claimed.has(id))return;holds.set(i,{id,ctrl,t:performance.now(),grabbed:false,items:[]})}
 function updateHolds(t){for(const [i,h] of holds){if(!h.ctrl.visible||lastState?.phase!=="running"){releaseHold(i,false);continue}if(!h.grabbed){if(claimed.has(h.id)){holds.delete(i);continue}if(t-h.t<400)continue;if(controllerTarget(h.ctrl)!=="zone:"+h.id){holds.delete(i);continue}h.grabbed=true;claimed.add(h.id);h.ctrl.updateMatrixWorld(true);h.start=new THREE.Vector3().setFromMatrixPosition(h.ctrl.matrixWorld);h.items=retain(portable[h.id].map(o=>{if(!moved.has(o))moved.set(o,o.position.clone());return {o,world:o.getWorldPosition(new THREE.Vector3())}}));xrPanel.visible=false;onXRStatus("Instrumental agarrado: "+arNames[h.id]+". Soltá para dejarlo en posición.")}const pos=new THREE.Vector3().setFromMatrixPosition(h.ctrl.matrixWorld),delta=pos.sub(h.start);if(!motionAllowed(delta,1.5)){releaseHold(i,false);continue}if(delta.length()>.85)delta.setLength(.85);for(const a of h.items){const dest=a.world.clone().add(delta);a.o.position.copy(a.o.parent.worldToLocal(dest))}}}
 function releaseHold(i,commit=true){const h=holds.get(i);if(!h)return;holds.delete(i);if(h.grabbed){claimed.delete(h.id);lastGrab.set(i,performance.now());if(!commit||lastState?.phase!=="running"||xrSession?.visibilityState!=="visible"){rollback(h.items);onXRStatus("Agarre interrumpido. Se restauró "+arNames[h.id]+".")}else if(!vrContact&&canConfirmContact(lastState,h.id,atContact(h.id),xrSession?.visibilityState==="visible")){openXRMenu("case");vrContact=h.id;menuConfirm="contact";menuNotice=arNames[h.id]+" · contacto virtual";paintXRMenu(true);onXRStatus("Confirmá el contacto en el panel.")}
 else onXRStatus(arNames[h.id]+" en posición. Sin intervención clínica.")}}
 function restoreMoved(){cancelARInput();clearContact();holds.clear();claimed.clear();lastGrab.clear();for(const [o,pos] of moved)o.position.copy(pos);moved.clear()}

 function resetInput(){restoreMoved();xrPanel.visible=false;menuNeedsPose=false;menuConfirm=null;dwell={id:null,since:0,fired:false};gazeId=null;gazeSince=0;gazeFired=false;gazeDot.visible=false;trackedGloves.hide();updateHandVisualStatus(0)}
 function updateXRInput(t,frame){if(!frame||!xrSession){trackedGloves.hide();updateHandVisualStatus(0);return}const ref=renderer.xr.getReferenceSpace();if(!ref){trackedGloves.hide();updateHandVisualStatus(0);return}const sources=Array.from(xrSession.inputSources||[]);const hands=sources.filter(s=>s.hand);let valid=false;try{const pose=frame.getViewerPose(ref);valid=!!pose&&!pose.emulatedPosition}catch{}const visible=xrSession.visibilityState==="visible"&&valid&&(xrMode!=="immersive-ar"||trackingState==="tracked");const count=trackedGloves.update(frame,ref,hands,visible,source=>!!arHandStates.get(source)?.id);updateHandVisualStatus(count);
 if(xrMode==="immersive-ar"){depthGloves.expire(t,visible&&!count);arVision.frame(t,frame,ref,xrSession,count,visible);updateARHands(frame,ref,hands,t);return}if(xrMode!=="immersive-vr"||!xrPlaced||!visible){releaseAllVR();gazeDot.visible=false;gazeId=null;gazeFired=false;return}const pose=frame.getViewerPose(ref);if(!pose){releaseAllVR();return}positionMenu(pose);paintXRMenu();updateHolds(performance.now());if(sources.some(s=>s.targetRayMode==="tracked-pointer"||s.hand)){gazeDot.visible=false;dwell={id:null,since:t,fired:false};return}const v=pose.transform;origin.set(v.position.x,v.position.y,v.position.z);const q=new THREE.Quaternion(v.orientation.x,v.orientation.y,v.orientation.z,v.orientation.w);direction.set(0,0,-1).applyQuaternion(q);controllerRay.set(origin,direction);const id=rayTarget(controllerRay);gazeDot.position.copy(origin).addScaledVector(direction,.72);gazeDot.quaternion.copy(q);gazeDot.visible=true;gazeDot.material.color.set(id?0x72e5bb:0xe8c887);dwell=dwellStep(dwell,id,t,id?.startsWith("action:")?2000:1500);if(dwell.activate)activateTarget(id)}

 const controllers=[0,1].map(i=>{const ctrl=renderer.xr.getController(i);scene.add(ctrl);const beam=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0),new THREE.Vector3(0,0,-1.8)]),new THREE.LineBasicMaterial({color:0xe8c887,transparent:true,opacity:.65}));ctrl.add(beam);beam.visible=false;ctrl.addEventListener("connected",()=>{beam.visible=true});ctrl.addEventListener("disconnected",()=>{beam.visible=false;releaseHold(i,false)});ctrl.addEventListener("selectstart",()=>beginHold(i,ctrl));ctrl.addEventListener("selectend",()=>releaseHold(i));ctrl.addEventListener("select",()=>{if(!xrSession||!xrPlaced||xrMode!=="immersive-vr"||holds.get(i)?.grabbed||performance.now()-(lastGrab.get(i)??-1000)<300)return;activateTarget(controllerTarget(ctrl))});return ctrl});
 function setQuality(mode){if(!["auto","low","high"].includes(mode))return;quality=mode;ratio=budget.reset({mode,width:host.clientWidth,height:host.clientHeight,dpr:devicePixelRatio||1});if(!xrSession)resize();frameCount=0;frameStart=0;onXRStatus("Calidad gráfica: "+({auto:"adaptativa",low:"ahorro",high:"alta"}[mode]))}
 function restoreXR(){arVision.stop();hideClinicalTools();clearSpatial();try{hitSource?.cancel()}catch{}hitSource=null;arReady=false;arReticle.visible=false;resetInput();if(arOverlay)arOverlay.hidden=true;lastViewer=null;arManual=false;floorEstimate=null;manualOffset=0;if(arHeight)arHeight.hidden=true;leaveClinicalAR();xrSession=null;mentorPanels.visible=false;setMentorState(mentorFrame,mentorPermit);window.dispatchEvent(new CustomEvent("acsa:xr-state",{detail:{active:false}}));xrMode=null;xrPlaced=false;requesting=false;controls.enabled=true;cabin.scale.setScalar(1);cabin.rotation.set(0,0,0);cabin.position.set(0,0,0);scene.background=originalBackground;scene.fog=originalFog;view(savedView.mode);camera.position.copy(savedView.position);controls.target.copy(savedView.target);controls.update();resize();field?.resumeCabin();onXRStatus("Sesión XR cerrada; el estado del caso se conserva.")}
 async function startXR(mode){if(disposed||requesting||xrSession||!navigator.xr||!["immersive-vr","immersive-ar"].includes(mode))return false;if(field?.active)field.suspend();field?.storeCabin();requesting=true;let session;try{savedView.mode=currentView;savedView.position.copy(camera.position);savedView.target.copy(controls.target);renderer.xr.setReferenceSpaceType("local");session=await navigator.xr.requestSession(mode,mode==="immersive-ar"?{optionalFeatures:["hit-test","dom-overlay","anchors","hand-tracking",...(document.getElementById("ar-vision-permission")?.checked?["camera-access","depth-sensing"]:[])],...(document.getElementById("ar-vision-permission")?.checked?{depthSensing:{usagePreference:["cpu-optimized"],dataFormatPreference:["float32","luminance-alpha"]}}:{}),...(arOverlay?{domOverlay:{root:arOverlay}}:{})}:{optionalFeatures:["hand-tracking"]});if(disposed){await session.end();return false}xrSession=session;xrMode=mode;xrPlaced=false;window.dispatchEvent(new CustomEvent("acsa:xr-state",{detail:{active:true,mode}}));controls.enabled=false;cabin.visible=true;outside.visible=false;leftWall.visible=rearWall.visible=true;shell.visible=upperCabinets.visible=mode==="immersive-vr";if(activeEnvironment!=="ambulance"){applyEnvironment();}if(mode==="immersive-ar"){clearSpatial();scene.background=null;scene.fog=null;enterClinicalAR();setMentorState(mentorFrame,mentorPermit);arReady=false;arReticle.visible=false;floorEstimate=null;manualOffset=0;if(arHeight)arHeight.hidden=true;if(arOverlay)arOverlay.hidden=false;if(arPlace){arPlace.disabled=true;arPlace.textContent="Colocar paciente"}if(arManualButton){arManualButton.disabled=true;arManualButton.textContent="Encontrar a Daniel"}}else{cabin.position.set(-.92,-1.58,-1.91);placeVRKit();xrPlaced=true}session.addEventListener("end",()=>{if(!disposed)restoreXR()},{once:true});await renderer.xr.setSession(session);if(mode==="immersive-ar"){try{const viewer=await session.requestReferenceSpace("viewer");hitSource=await session.requestHitTestSource?.({space:viewer})||null}catch{hitSource=null}session.addEventListener("select",e=>{if(trackingState!=="tracked"||e.inputSource.hand)return;if(!xrPlaced){if(arReady)placeOnSurface();else if(!session.domOverlayState)placeManual();return}const ref=renderer.xr.getReferenceSpace(),pose=ref&&e.frame.getPose(e.inputSource.targetRaySpace,ref);if(!pose)return;const v=pose.transform,p=v.position,o=v.orientation;origin.set(p.x,p.y,p.z);direction.set(0,0,-1).applyQuaternion(new THREE.Quaternion(o.x,o.y,o.z,o.w));controllerRay.set(origin,direction);scene.updateMatrixWorld(true);if(arTouch){dropARAtRay(origin,direction);return}const found=controllerRay.intersectObjects(pickers,false)[0];if(found){const id=found.object.userData.zone;if(Object.hasOwn(supplies,id)){if(arTool)arTool.value=id;handNotice(arNames[id]+" seleccionado. Elegí Tomar y colocar.")}else inspectXR(id)}});arMessage(hitSource?"Apuntá al piso para colocar a Daniel a tamaño real. También podés elegir colocación aproximada.":"Detección de superficie no disponible. Elegí colocación aproximada.")}else{setMentorState(mentorFrame,mentorPermit);openXRMenu("case");onXRStatus("VR: elegí acciones con mirada, mando o pinza compatible. Mantené 0,4 s para tomar. Podés mover dos objetos distintos con dos mandos.")}return true}catch(e){if(session)try{await session.end()}catch{}if(!disposed&&xrSession)restoreXR();else if(!disposed)field?.resumeCabin();onXRStatus("No se pudo iniciar XR: "+String(e?.message||e).slice(0,140));return false}finally{requesting=false}}
 async function stopXR(){if(field?.active)field.suspend();if(xrSession)try{await xrSession.end()}catch{if(!disposed)restoreXR()}}
 function clearAnchor(){anchorGeneration++;anchorRequest=null;try{worldAnchor?.delete()}catch{}worldAnchor=null}
 function clearSpatial(){spatialGuard.reset();clearCalibration();clearAnchor();spatialRef?.removeEventListener("reset",onSpatialReset);spatialRef=null;trackingState="waiting";placementMode="none";lastSpatialUpdate=0;const el=document.getElementById("ar-spatial-state");if(el)el.textContent="Buscando seguimiento espacial…"}
 function onSpatialReset(){spatialGuard.reset();clearCalibration();cancelARInput();clearContact();lastViewer=null;floorEstimate=null;arReady=false;arReticle.visible=false;if(xrPlaced&&!worldAnchor){clearAnchor();xrPlaced=false;placementMode="none";arRoot.visible=false;arManual=false;if(arHeight)arHeight.hidden=true;if(arPlace){arPlace.disabled=true;arPlace.textContent="Colocar paciente"}arMessage("El teléfono cambió su referencia espacial. Volvé a colocar a Daniel; no se moverá automáticamente.")}}
 function spatialStatus(t,viewer,force=false){if(!force&&t-lastSpatialUpdate<450)return;lastSpatialUpdate=t;const el=document.getElementById("ar-spatial-state");if(!el)return;const mode=worldAnchor?"Anclaje espacial":placementMode==="surface"?"Superficie · referencia local":placementMode==="estimated"?"Suelo estimado · referencia local":"Sin colocar";const dist=xrPlaced&&viewer&&trackingState==="tracked"?" · Distancia horizontal: "+patientDistance(viewer.position,arRoot.position).toFixed(1)+" m":"";el.textContent=trackingState==="recheck"?"Salto espacial detectado · reubicá a Daniel":trackingState==="recovering"?"Estabilizando seguimiento…":trackingState==="lost"?"Seguimiento posicional perdido · recuperando…":mode+(xrPlaced?" · Modelo detallado nominal 1,77 m":"")+dist;}
 function updateSpatial(frame,ref,t){
  if(spatialRef!==ref){spatialRef?.removeEventListener("reset",onSpatialReset);spatialRef=ref;ref.addEventListener("reset",onSpatialReset)}
  const pose=frame.getViewerPose(ref),prev=trackingState;
  if(!pose||pose.emulatedPosition){spatialGuard.lost();clearCalibration();lastViewer=null;trackingState="lost";arRoot.visible=false;arReady=false;arReticle.visible=false;if(arManualButton)arManualButton.disabled=true;if(arPlace)arPlace.disabled=true;spatialStatus(t,null,prev!==trackingState);return false}
  lastViewer=pose.transform;trackingState="tracked";if(floorEstimate===null)floorEstimate=lastViewer.position.y-1.45;if(arManualButton)arManualButton.disabled=false;
  if(xrPlaced&&anchorRequest){const req=anchorRequest;anchorRequest=null;const gen=anchorGeneration,session=xrSession;
   if(typeof frame.createAnchor==="function"&&typeof XRRigidTransform==="function"){try{frame.createAnchor(new XRRigidTransform(req.position,req.orientation),ref).then(a=>{if(disposed||session!==xrSession||gen!==anchorGeneration||!xrPlaced){try{a.delete()}catch{}return}worldAnchor=a;lastSpatialUpdate=0}).catch(()=>{/* Local fixed pose remains available. */})}catch{}}
  }
  if(xrPlaced){if(worldAnchor){let p=null;try{p=frame.getPose(worldAnchor.anchorSpace,ref)}catch{}if(!p){spatialGuard.lost();trackingState="lost";arRoot.visible=false;if(arPlace)arPlace.disabled=true;spatialStatus(t,null,prev!==trackingState);return false}const v=p.transform.position,o=p.transform.orientation;const check=spatialGuard.step(t,lastViewer.position,v);if(check!=="tracked"){trackingState=check;arRoot.visible=false;arReady=false;arReticle.visible=false;if(arPlace)arPlace.disabled=check!=="recheck";spatialStatus(t,lastViewer,prev!==check);return false}arRoot.position.set(v.x,v.y+manualOffset,v.z);arRoot.rotation.setFromQuaternion(new THREE.Quaternion(o.x,o.y,o.z,o.w),"YXZ");arRoot.rotation.x=arRoot.rotation.z=0;}
    if(!worldAnchor){const check=spatialGuard.step(t,lastViewer.position,null);if(check!=="tracked"){trackingState=check;arRoot.visible=false;if(arPlace)arPlace.disabled=check!=="recheck";spatialStatus(t,lastViewer,prev!==check);return false}}
    arRoot.visible=true;if(arPlace)arPlace.disabled=false;
  }
  if(!xrPlaced){trackingState=spatialGuard.step(t,lastViewer.position,null);if(trackingState==="recheck")spatialGuard.reset();if(trackingState!=="tracked"){arReady=false;arReticle.visible=false;if(arPlace)arPlace.disabled=true;if(arManualButton)arManualButton.disabled=true;spatialStatus(t,lastViewer,prev!==trackingState);return false}}
  spatialStatus(t,lastViewer,prev!==trackingState);return true
 }
 function placeAR(frame,t){if(arCalCapture)arCalCapture.disabled=true;if(!frame)return;const ref=renderer.xr.getReferenceSpace();if(!ref)return;if(!updateSpatial(frame,ref,t)||xrPlaced||!hitSource)return;let pose;try{pose=frame.getHitTestResults(hitSource).map(h=>h.getPose(ref)).find(p=>p&&new THREE.Vector3(0,1,0).transformDirection(new THREE.Matrix4().fromArray(p.transform.matrix)).y>.55)}catch{}const wasReady=arReady;arReady=false;if(pose){arReticle.matrix.fromArray(pose.transform.matrix);const up=new THREE.Vector3(0,1,0).transformDirection(arReticle.matrix);if(up.y>.55){arReady=true;arReticle.matrixWorldNeedsUpdate=true;const viewer=frame.getViewerPose(ref)?.transform;if(viewer){const o=viewer.orientation,q=new THREE.Quaternion(o.x,o.y,o.z,o.w),f=new THREE.Vector3(0,0,-1).applyQuaternion(q);arYaw=Math.atan2(-f.x,-f.z)}}}arReticle.visible=arReady;if(arCalCapture)arCalCapture.disabled=!arReady;if(arPlace)arPlace.disabled=!arReady;if(wasReady!==arReady)arMessage(arReady?"Superficie detectada. Tocá Colocar paciente o la pantalla.":"Buscando una superficie horizontal…")}
 function draw(t,frame){if(disposed)return;if(nightGroup.visible&&!arLayoutActive)night?.tick(t,reduced.matches);const inCabin=cabin.visible&&activeEnvironment==="ambulance"&&shell.visible&&!arLayoutActive;
 const still=reduced.matches||!!xrSession;
 const ride=road(t,inCabin&&lastState?.phase==="running"&&!field?.holdClock&&!document.hidden,still,lastState?.phase==="ready");
 if(inCabin){
  warm.intensity=1.04*daylight(ride*1000,still);
  warm.color.setRGB(1,.82,.66);
  scene.environmentIntensity=.39;
 }else{warm.intensity=.88;warm.color.setHex(0xffe3c4);scene.environmentIntensity=.46}
 const md=lastMentorTick?Math.min(.1,(t-lastMentorTick)/1000):0;lastMentorTick=t;if(xrSession?xrSession.visibilityState==="visible":!document.hidden){mentorBodies.tick(md,reduced.matches);crew.tick(md,reduced.matches);if(crew.ready&&!field?.active){if(!renderer.domElement.dataset.tutors)renderer.domElement.dataset.tutors="ready"}else if(renderer.domElement.dataset.tutors)delete renderer.domElement.dataset.tutors}if(accessoriesDirty&&(sensors.visible||o2Mask.visible))rebuildAccessories();if(xrSession){placement.update(false);bedside.update(camera,false,0,true);onXRFrame(t,xrSession.visibilityState==="visible");if(xrMode==="immersive-ar")placeAR(frame,t);updateXRInput(t,frame);animatePatient(t);renderer.render(scene,camera);return}if(document.hidden||host.clientWidth<2||host.clientHeight<2){lastMotion=0;lastRender=0;frameStart=0;frameCount=0;budget.suspend();return}if((quality==="low"||lowPower&&quality==="auto")&&t-lastRender<32)return;lastRender=t;animatePatient(t);field?.tick(t);if(!field?.active)controls.update();else if(camera.zoom!==1){camera.zoom=1;if(field.state.mode!=="native")camera.updateProjectionMatrix()}leftWall.visible=activeEnvironment==="ambulance"&&camera.position.x> -1.12;rearWall.visible=activeEnvironment==="ambulance"&&camera.position.z> -2.16;
 // Changing pixel ratio clears the drawing buffer. Always render after resizing.
 if(quality==="auto"){if(!frameStart)frameStart=t;frameCount++;if(t-frameStart>=1800){const fps=frameCount*1000/Math.max(1,t-frameStart);const next=budget.sample(lowPower&&fps>=29?54:fps,t);if(Math.abs(next-ratio)>.005){ratio=next;renderer.setPixelRatio(ratio)}frameStart=t;frameCount=0}}
 const visible=bedsideVisible({view:currentView,phase:lastState?.phase,field:field?.active,xr:!!xrSession,flipped:headSign<0,turned:camera.getWorldDirection(sight).dot(patientAxis)<.84});
 bedside.update(camera,visible,md,reduced.matches,placement.update(visible));
 if(visible&&!renderer.domElement.dataset.bedside)renderer.domElement.dataset.bedside="active";
 if(!visible&&renderer.domElement.dataset.bedside)delete renderer.domElement.dataset.bedside;
 renderer.render(scene,camera);if(humanVisual&&renderer.domElement.dataset.rendered!=="patient")renderer.domElement.dataset.rendered="patient";}
 field=createFieldRoom({T:THREE,host,renderer,camera,controls,scene,arRoot,enter:enterClinicalAR,leave:leaveClinicalAR,markers,portable,pickers,props:clinicalProps,
  snapshotTool,moveTool,restoreMoved,highlight,onSelect,onXRAction,getState:()=>lastState,view,station:(index)=>stationPose(activeEnvironment,index),xr:()=>!!xrSession,immersive:startXR,stopXR,change:fieldChange,notice:fieldNotice});
 renderer.setAnimationLoop(draw);
 function disposeObject(o){o.traverse(n=>{if(n.isMesh||n.isLine){n.geometry?.dispose();for(const m of Array.isArray(n.material)?n.material:[n.material]){if(m){for(const key of ["map","normalMap","roughnessMap","metalnessMap","aoMap","emissiveMap"])m[key]?.dispose();m.dispose()}}}})}
 function dispose(){if(disposed)return;disposed=true;nightControls.remove();night?.dispose();rainAudio.dispose();field?.dispose();arVision.dispose();clearSpatial();for(const controller of inflight.values())controller.abort();renderer.setAnimationLoop(null);resetInput();try{hitSource?.cancel()}catch{}if(arOverlay)arOverlay.hidden=true;arPlace?.removeEventListener("click",placeOrReset);arManualButton?.removeEventListener("click",placeManual);arUp?.removeEventListener("click",raise);arDown?.removeEventListener("click",lower);leaveClinicalAR();arExit?.removeEventListener("click",exitFromOverlay);arOverlay?.removeEventListener("beforexrselect",preventOverlaySelect);arCalCapture?.removeEventListener("click",captureCalibration);arCalReset?.removeEventListener("click",clearCalibration);arTake?.removeEventListener("click",takeAR);arCancel?.removeEventListener("click",cancelTouch);arResetTools?.removeEventListener("click",restoreMoved);arRequestTool?.removeEventListener("click",requestSelected);arConfirmTool?.removeEventListener("click",confirmContact);if(xrSession){window.dispatchEvent(new CustomEvent("acsa:xr-state",{detail:{active:false}}));stopXR()}window.removeEventListener("acsa:mentor-voice",mentorSpeech);observer.disconnect();controls.dispose();renderer.domElement.removeEventListener("pointerdown",pd);renderer.domElement.removeEventListener("pointerup",pu);patientAnimation?.dispose();runtimeRig?.dispose();placement.dispose();bedside.dispose();crew.dispose();mentorBodies.dispose();trackedGloves.dispose();depthGloves.dispose();disposeObject(scene);tex.dispose();for(const t of textureSet)t.dispose();env?.dispose();ktx?.dispose();renderer.dispose();renderer.domElement.remove();loadingLabel.remove()}
 return {field,view,setEnvironment,get environment(){return activeEnvironment},sync,highlight,dispose,setMentorState,requestClinicalTool,async loadMentor(id,file,status){const ok=await mentorBodies.load(id,file,status);setMentorState(mentorFrame,mentorPermit);return ok},loadPremium,loadAsset,flipPatient,startXR,stopXR,setQuality,hasXR:()=>!!xrSession,isImmersive:()=>!!xrSession&&xrSession.visibilityState!=="hidden"};
}catch(e){renderer.setAnimationLoop(null);renderer.dispose();renderer.domElement.remove();throw e}
}


