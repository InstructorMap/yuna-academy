// Seated crew, metres in cabin space. Portrait landmarks are in source PNG pixels.
import {createMentorMouth} from "./mentor-mouth.mjs?v=1";
const profiles={
 apollo:{cx:199,lip:128,nose:109,eye:84,outline:[[3,9],[9,29],[24,46],[45,54],[68,50],[84,46],[106,43],[134,38],[150,25],[159,10],[160,3]]},
 sophia:{cx:160,lip:133,nose:114,eye:88,outline:[[7,7],[14,26],[30,43],[52,52],[73,51],[88,49],[109,45],[133,40],[150,28],[162,11],[163,3]]}
};
function portrait(T,id,texture){
 const {cx,lip,nose,eye,outline}=profiles[id],pos=[],uv=[],jaw=[],indices=[];
 const {width,height}=texture.image,gauss=x=>Math.exp(-x*x);
 for(let y=outline[0][0];y<=outline.at(-1)[0];y+=1){
  const k=Math.max(1,outline.findIndex(([v])=>v>=y)),[a,b]=outline[k-1],[c,d]=outline[k],r=b+(d-b)*(y-a)/(c-a);
  for(let j=0;j<=48;j++){
   const u=Math.PI*(j/48-.5),x=r*Math.sin(u),i=pos.length/3;
   const detail=14*gauss(x/8)*gauss((y-nose)/12)+6*gauss(x/6)*gauss((y-eye)/24)
    +4*gauss((Math.abs(x)-22)/12)*gauss((y-nose)/13)-4*gauss((Math.abs(x)-21)/12)*gauss((y-eye)/7);
   pos.push(x*.00153,(eye-y)*.00153,(r*1.15*Math.cos(u)+detail+Math.max(0,y-116)*.67)*.00153);
   uv.push((cx+x)/width,1-y/height);
   const f=Math.min(1,Math.max(0,(y-lip+1)/4))*gauss(x/24);
   jaw.push(0,-.017*f,-.005*f);
   if(j&&i>=49)indices.push(i-50,i-1,i,i-50,i,i-49);
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
 geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
 geo.setIndex(indices);geo.computeVertexNormals();
 const delta=new T.Float32BufferAttribute(jaw,3);delta.name="jawOpen";
 geo.morphTargetsRelative=true;geo.morphAttributes.position=[delta];
 texture.colorSpace=T.SRGBColorSpace;
 return new T.Mesh(geo,new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));
}
function seated(T,id,map){
 const a=id==="apollo",side=a?-1:1;
 const group=(p,x=0,y=0,z=0)=>{const o=new T.Group();p?.add(o);o.position.set(x,y,z);return o};
 const base=group(null,-.86,.54,a?.48:1.10);base.rotation.y=Math.PI/2;base.name=id;
 base.scale.setScalar(a?1:.945);
 const mat=color=>new T.MeshStandardMaterial({color,roughness:.84});
 const navy=mat(0x202d42),dark=mat(0x111a29),silver=mat(0xb4bdbb),red=mat(0xad2635),skin=mat(a?0xbb8167:0xd1977d),hair=mat(0x291c1c);
 function mesh(p,g,m,x,y,z){const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o}
 function oval(p,m,x,y,z,w,h,d){const o=mesh(p,new T.SphereGeometry(1,20,14),m,x,y,z);o.scale.set(w,h,d);return o}
 function box(p,m,x,y,z,w,h,d){return mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z)}
 function sleeve(p,m,x,y,z,top,bottom,len){return mesh(p,new T.CylinderGeometry(top,bottom,len,18),m,x,y,z)}
 const chest=group(base,0,.09,0),head=group(chest,0,.685,.027);
 head.name=id+"-head";head.add(portrait(T,id,map));
 oval(head,hair,0,.017,-.019,.077,.098,.064);
 if(!a){oval(head,hair,0,.011,-.083,.061,.061,.058);oval(head,hair,0,-.09,-.085,.044,.115,.039)}
 sleeve(chest,skin,0,.571,.012,.052,.063,.158);
 oval(chest,dark,0,.516,0,.108,.056,.097);
 const coat=sleeve(chest,navy,0,.268,0,.209,.158,.44);coat.scale.z=.62;
 oval(chest,navy,0,.453,0,.235,.087,.122);
 sleeve(chest,dark,0,.065,0,.167,.17,.054).scale.z=.7;
 box(chest,dark,0,.293,.12,.012,.425,.009);
 for(const s of [-1,1]){
  oval(head,skin,s*.071,-.023,.004,.012,.024,.012);
  box(chest,navy,s*.06,.505,.086,.048,.127,.039).rotation.z=-s*.6;
  box(chest,red,s*.167,.513,0,.091,.017,.091).rotation.z=-s*.21;
  box(chest,dark,s*.093,.33,.103,.119,.106,.029).rotation.y=s*.26;
  box(chest,silver,s*.096,.37,.115,.124,.017,.009).rotation.y=s*.26;
  oval(base,navy,s*.108,.077,.158,.096,.087,.26);
  sleeve(base,dark,s*.117,-.178,.338,.077,.058,.457);
  sleeve(base,silver,s*.117,-.292,.338,.067,.063,.034);
  oval(base,dark,s*.117,-.464,.387,.078,.071,.149);
 }
 const radio=group(chest,-.129,.435,.105);radio.rotation.y=-.29;
 box(radio,dark,0,0,0,.068,.09,.046);
 for(let i=0;i<5;i++)box(radio,navy,0,i*.009-.014,.024,.048,.004,.005);
 box(radio,red,0,.031,.024,.014,.006,.004);
 if(typeof document!=="undefined"){
  const c=document.createElement("canvas");c.width=256;c.height=64;
  const ctx=c.getContext("2d");ctx.fillStyle="#101a2d";ctx.fillRect(0,0,256,64);
  ctx.font="bold 38px sans-serif";ctx.textAlign="center";ctx.fillStyle="#ffe3a0";ctx.fillText("ACSA",128,30);
  ctx.font="bold 28px sans-serif";ctx.fillStyle="white";ctx.fillText(id.toUpperCase(),128,59);
  const badge=new T.CanvasTexture(c);badge.colorSpace=T.SRGBColorSpace;
  mesh(chest,new T.PlaneGeometry(.132,.045),new T.MeshBasicMaterial({map:badge}),.094,.429,.12).rotation.y=.22;
 }
 const arms=[];
 for(const s of [-1,1]){
  const arm=group(chest,s*.217,.44,0);arm.rotation.x=-.38;arm.rotation.z=s*.048;
  oval(arm,navy,0,-.085,0,.077,.169,.082);
  sleeve(arm,navy,0,-.174,0,.072,.06,.209);
  sleeve(arm,silver,0,-.144,0,.084,.081,.035);
  const elbow=group(arm,0,-.272,0);elbow.rotation.order="YXZ";elbow.rotation.y=-s*.41;
  oval(elbow,navy,0,0,0,.061,.064,.063);
  sleeve(elbow,navy,0,-.112,0,.063,.045,.232);
  sleeve(elbow,dark,0,-.221,0,.048,.044,.037);
  const palm=group(elbow,0,-.24,0);
  oval(palm,skin,0,-.041,0,.043,.067,.024);
  oval(palm,skin,-s*.034,-.054,.013,.016,.046,.014).rotation.z=-s*.34;
  for(let k=0;k<4;k++)oval(palm,skin,(k-1.5)*.018,-.111+Math.abs(k-1)*.006,.012,.01,.045,.012).rotation.x=-.25;
  arms.push({s,elbow,arm});
 }
 const mouth=createMentorMouth(head);
 let t=a?0:2,lift=0;
 const legs=base.children.filter(o=>o.isMesh);
 const rest=legs.map(o=>o.position.clone());
 function tick(dt,frame,reduced,task){
  const working=!!task, reach=working?(reduced?1:Math.min(1,task.elapsed/2,task.left/2)):0;
  base.position.set(working?-.51:-.86,working?.81:.54,working?(a?.66:-.16):(a?.48:1.10));
  legs.forEach((o,i)=>{
   o.position.copy(rest[i]);o.rotation.x=0;
   if(working){o.position.z=i%4===3?.045:0;o.position.y-=i%4===0?.22:.27;if(i%4===0)o.rotation.x=Math.PI/2}
  });
  chest.rotation.x=.28*reach;
  for(const {arm} of arms)arm.rotation.x=-.38-.45*reach;
  const active=frame?.who===id,speaking=active&&frame.phase==="speaking";
  mouth.tick(dt,reduced);
  if(!reduced)t+=dt;
  const mix=reduced?1:1-Math.exp(-dt*6);
  lift+=((speaking&&!reduced?1:0)-lift)*mix;
  const gaze=frame&&!active?side*.40:side*.18;
  head.rotation.y+=(gaze-head.rotation.y)*mix;
  head.rotation.x=reduced?0:.025*Math.sin(t*1.3)+lift*.06*Math.sin(t*6)+(active&&frame.phase==="listening"?.085:0);
  head.rotation.z=reduced?0:side*.028*Math.sin(t*.95);
  chest.position.y=.09+(reduced?0:.003*Math.sin(2.1*t));
  for(const {s,elbow} of arms)elbow.rotation.x=-1.05+.55*reach-(s===side&&!working?lift*(.98+.21*Math.sin(t*4)):0);
 }
 tick(0,null,true);
 return {base,mouth,tick};
}
export function createTutorSeat(T,parent,load=id=>new T.TextureLoader().loadAsync(new URL(id+"-estado-neutral.png",import.meta.url).href)){
 const root=new T.Group();root.visible=false;parent.add(root);
 let tasks={};let requested=false,dead=false,team=[],turn=null,frame=null;
 function show(enabled,next){
  frame=next;
  if(!enabled){root.visible=false;return}
  if(!requested){
   requested=true;
   Promise.allSettled(["apollo","sophia"].map(load)).then(results=>{
    if(dead||results.some(r=>r.status==="rejected")){
     results.forEach(r=>r.value?.dispose());requested=false;return;
    }
    team=results.map((r,i)=>seated(T,i?"sophia":"apollo",r.value));
    for(const m of team)root.add(m.base);
    if(turn){const pending=turn;voice(pending.start);if(pending.last)voice(pending.last)}
   });
  }
  root.visible=true;
 }
 function voice(d){
  if(d.phase==="start")turn={start:d};
  else if(turn?.start.who===d.who){if(d.phase==="end")turn=null;else turn.last=d}
  for(const m of team)if(m.base.name===d.who)m.mouth.event(d);else if(d.phase==="start")m.mouth.clear();
 }
 return {show,voice,work(next){tasks=next},get ready(){return team.length===2&&root.visible},
 tick(dt,reduced){if(root.visible)for(const m of team){m.base.visible=!Object.keys(tasks).length||!!tasks[m.base.name];m.tick(Math.min(.1,Math.max(dt,0)),frame,reduced,tasks[m.base.name])}},
 dispose(){dead=true;root.removeFromParent();const assets=new Set();root.traverse(o=>{if(o.isMesh){assets.add(o.geometry);assets.add(o.material);if(o.material.map)assets.add(o.material.map)}});for(const x of assets)x.dispose();team=[];turn=null}}
}

