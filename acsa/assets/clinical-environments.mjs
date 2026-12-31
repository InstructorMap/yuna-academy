// ACSA XR: original practice environments. Geometry and camera routes share the
// existing cabin clinical coordinate system; changing scenery never changes a case.
const zones={
 ambulance:{label:"Ambulancia",stations:[[-.25,1.67,1.42],[-.46,1.67,.35],[-.32,1.67,-1.12],[.87,1.67,-.27]]},
 street:{label:"Vía pública",stations:[[-1.42,1.67,2.10],[-1.52,1.67,.05],[1.45,1.67,-1.30],[1.50,1.67,1.70]]},
 home:{label:"Domicilio",stations:[[-1.43,1.67,2.05],[-1.54,1.67,.10],[1.46,1.67,-1.30],[1.45,1.67,1.70]]},
 hospital:{label:"Shock room",stations:[[-1.42,1.67,2.06],[-1.48,1.67,.05],[1.45,1.67,-1.30],[1.45,1.67,1.70]]},
 helicopter:{label:"Helicóptero",stations:[[-.25,1.67,1.42],[-.46,1.67,.35],[-.32,1.67,-1.12],[.87,1.67,-.27]]}
};
export const ENVIRONMENTS=Object.freeze(Object.fromEntries(Object.entries(zones).map(([id,c])=>[id,Object.freeze({label:c.label,stations:Object.freeze(c.stations.map(p=>Object.freeze(p)))})])));
export const environmentId=id=>Object.hasOwn(ENVIRONMENTS,id)?id:"ambulance";
export function stationPose(id,index=0){
 const stations=ENVIRONMENTS[environmentId(id)].stations,n=stations.length;
 index=Number.isFinite(index)?((Math.trunc(index)%n)+n)%n:0;
 const position=[...stations[index]],dx=.26-position[0],dz=.12-position[2];
 return {index,count:n,position,yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(.96-position[1],Math.hypot(dx,dz))};
}
export function buildEnvironment(T,id,{box,mat,cyl}){
 if(!Object.hasOwn(ENVIRONMENTS,id)||id==="ambulance")return null;
 const g=new T.Group();g.name="ACSA · "+ENVIRONMENTS[id].label;
 const m={ground:mat(0x737979,.94),wall:mat(0xc7c5ba,.83),white:mat(0xe4e7e5,.63),dark:mat(0x344451,.73),steel:mat(0x8399a6,.5,.45),wood:mat(0x9a7657,.85),glass:mat(0x698da9,.32,.18),blue:mat(0x37576a,.85),amber:mat(0xe8b14e,.6),green:mat(0x63846f,.8)};
 const b=(w,h,d,x,y,z,material)=>box(g,w,h,d,x,y,z,material);
 function trolley(){
  // Support platform for the existing fixed-coordinate equipment; leave patient aisles clear.
  b(.49,.055,1.52,-.92,.59,-1.25,m.steel);
  for(const x of [-1.11,-.72])for(const z of [-1.88,-.60]){b(.045,.68,.045,x,.35,z,m.steel);cyl(g,.06,.035,x,.075,z,m.dark).rotation.z=Math.PI/2}
  b(.40,.055,.37,-.70,.95,-1.56,m.steel);b(.05,.36,.05,-.70,.77,-1.56,m.steel);
  b(.68,.055,.42,-.55,.97,-2.05,m.steel);b(.06,.97,.06,-.55,.5,-2.05,m.steel);
  b(.55,.12,.46,-.55,.06,-2.05,m.dark);
 }
 function wall(w,h,d,x,y,z){return b(w,h,d,x,y,z,m.wall)}
 function window(x,y,z,w,h){b(w+.11,h+.11,.045,x,y,z,m.white);b(w,h,.055,x,y,z+.035,m.glass);b(.035,h,.065,x,y,z+.046,m.white)}
 if(id==="street"){
  b(15,.12,18,0,-.065,0,m.ground);
  for(const x of [-3.5,3.5]){b(.12,.012,17,x,.006,0,m.white);b(2,.22,18,x*1.32,.10,0,m.wall)}
  for(let z=-8;z<9;z+=3)b(.12,.015,1.4,2.6,.009,z,m.amber);
  for(let i=0;i<5;i++){const x=3.85,z=-3+i*1.4;cyl(g,.14,.035,x,.14,z,m.dark);const cone=new T.Mesh(new T.ConeGeometry(.13,.32,12),m.amber);cone.position.set(x,.32,z);g.add(cone)}
  for(const x of [-6,6])for(const z of [-6,-1,4]){cyl(g,.10,3.1,x,1.55,z,m.wood);const tree=new T.Mesh(new T.SphereGeometry(.83,12,8),m.green);tree.position.set(x,3.0,z);g.add(tree)}
  b(6,3.1,.2,0,1.55,-7.6,m.wall);for(const x of [-1.8,0,1.8])window(x,1.8,-7.46,1.1,.95);
 }else if(id==="home"){
  b(5.9,.12,6.8,0,-.065,0,m.wood);
  for(let i=0;i<15;i++)b(.012,.006,6.7,-2.8+i*.4,.002,0,m.dark);
  wall(5.9,2.55,.14,0,1.28,-3.4);wall(.14,2.55,6.8,-2.95,1.28,0);
  window(1.20,1.64,-3.31,1.55,1.06);b(.94,2.12,.045,-1.65,1.06,-3.30,m.wood);b(.045,.08,.06,-1.30,1.0,-3.25,m.steel);
  b(.76,.40,1.77,2.38,.20,-.72,m.blue);b(.18,.66,1.77,2.72,.67,-.72,m.blue);
  for(const z of [-1.52,.08])b(.76,.46,.16,2.38,.59,z,m.blue);
  b(.68,.045,.72,-2.25,.60,2.1,m.wood);for(const z of [1.85,2.35])b(.06,.6,.06,-2.25,.3,z,m.wood);
 }else if(id==="hospital"){
  b(6.5,.12,7.4,0,-.065,0,m.white);wall(6.5,2.8,.14,0,1.4,-3.6);wall(.14,2.8,7.4,-3.2,1.4,0);
  b(6.4,.20,.06,0,1.12,-3.49,m.blue);b(2.15,.28,.15,.26,1.65,-3.43,m.steel);
  for(const x of [-.5,.13,.76]){b(.15,.11,.035,x,1.65,-3.33,m.white);cyl(g,.035,.035,x,1.65,-3.30,m.green).rotation.x=Math.PI/2}
  b(1.15,.76,.55,2.4,.38,-2.7,m.dark);b(1.20,.055,.60,2.4,.79,-2.7,m.steel);
  for(let i=0;i<3;i++)b(1.06,.15,.025,2.4,.16+i*.20,-2.4,m.white);
  b(.04,.04,3.4,2.77,2.54,.1,m.steel);
  for(let i=0;i<14;i++)b(.035,2.05,.22,2.82+(i%2)*.075,1.44,-1.5+i*.235,m.green);
  b(1.45,.055,.55,.26,2.60,-.1,m.white);
 }else{
  // Cabin of a generic aeromedical aircraft -- no branded or copied vehicle assets.
  b(2.55,.13,4.75,0,-.07,0,m.dark);b(2.55,2.15,.13,0,1.07,-2.37,m.white);
  for(const x of [-1.30,1.30]){
   b(.12,.84,4.65,x,.42,0,m.white);b(.12,.25,4.65,x,1.91,0,m.white);
   for(const z of [-1.67,-.55,.57,1.69]){b(.11,.84,.92,x,1.33,z,m.glass);b(.12,.88,.08,x,1.33,z+.49,m.white)}
  }
  for(const z of [-1.9,-.65,.65,1.9]){
   b(2.43,.075,.075,0,2.04,z,m.steel);for(const x of [-1.22,1.22])b(.075,.68,.075,x,1.70,z,m.steel)
  }
  b(.45,.35,.85,1.01,.18,-.95,m.blue);b(.08,.60,.85,1.19,.65,-.95,m.dark);
  b(.10,.10,3.9,-1.20,1.93,0,m.steel);
 }
 const n=g.children.length;trolley();for(const item of g.children.slice(n))item.userData.support=true;return g;
}
