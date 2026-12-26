// Physical dimensions in metres. The wall fixtures are scenery, never clinical hit targets.
export function daylight(t,reduced){
 return reduced?1:1+.10*Math.sin(t*.00081)+.045*Math.cos(t*.00173);
}

export function finishCabin({T,shell,box,cyl,tube,mat,steel,rubber,textureSet,lowPower}){
 const enamel=mat(0xdddcd6,.32,.10),frame=mat(0x39434a,.38,.38),chrome=mat(0xb4bec2,.26,.62);
 const green=mat(0x136552,.34,.25),blue=mat(0x24425d,.56,.12);
 const led=mat(0xd8efff,.25);led.emissive.setHex(0xc5e4ff);led.emissiveIntensity=1.55;
 const glass=new T.MeshStandardMaterial({color:0xb9deec,transparent:true,opacity:.32,roughness:.17,metalness:.28,depthWrite:false});
 let seed=781;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function paint(w,h,fn){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  fn(c.getContext('2d'),w,h);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;textureSet.push(map);return map;
 }
 function wash(g,x,y,w,h,colors,horizontal=false){
  const grad=g.createLinearGradient(x,y,x+(horizontal?w:0),y+(horizontal?0:h));
  colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));
  g.fillStyle=grad;g.fillRect(x,y,w,h);
 }
 function plane(parent,w,h,x,y,z,map,angle=-Math.PI/2,lit=true){
  const m=lit?new T.MeshStandardMaterial({map,roughness:.38}):new T.MeshBasicMaterial({map,toneMapped:false});
  const o=new T.Mesh(new T.PlaneGeometry(w,h),m);o.rotation.y=angle;o.position.set(x,y,z);parent.add(o);return o;
 }
 // Precompute soft occlusion and strip-light falloff on the wall, with no shadow pass.
 const liner=paint(1024,384,(g,w,h)=>{
  wash(g,0,0,w,h,['#49515a','#b5c0c9','#f1eee5','#dcd9d3','#c0beba','#abb0b3','#85898c','#7a7f82']);
  function recess(x,y,width,height){
   g.save();g.shadowBlur=18;g.shadowOffsetY=9;g.shadowColor='#141c26';g.fillStyle='#60686d';g.fillRect(x,y,width,height);g.restore()
  }
  recess(204,94,234,67);recess(0,289,w,9);
  for(let i=0;i<15000;i++){g.fillStyle=rand()<.5?'#ffffff12':'#00000009';g.fillRect(rand()*w,rand()*h,1,1)}
  for(let i=1;i<5;i++){g.fillStyle='#6c7074';g.fillRect(i*w/5,0,1.5,h);g.fillStyle='#ffffff75';g.fillRect(i*w/5+2,0,2,h)}
 });
 plane(shell,4.36,1.12,1.163,1.005,0,liner);
 // Recessed trays behind tinted sliding fronts. Printed packs share two maps across the bay.
 const packs=[0,1].map(k=>paint(512,224,(g,w,h)=>{
  wash(g,0,0,w,h,['#101b24','#526170','#273239']);
  for(const y of [104,211]){
   for(let x=8;x<460;){
    const b=35+Math.floor(rand()*57),height=44+rand()*45;
    const color=['#c6af89','#6ba9b0','#dadad6','#6083a3','#b9c7c2'][(k+Math.floor(rand()*5))%5];
    wash(g,x,y-height,b,height,['#596069',color,color,'#74818b'],true);
    g.fillStyle='#e5ebea';g.fillRect(x+3,y-height+8,b-6,18);
    g.fillStyle='#234459';g.fillRect(x+4,y-height+10,b*.55,4);g.fillRect(x+4,y-height+18,b*.36,2);
    g.fillStyle='#0c1c314d';g.fillRect(x,y-9,b,9);x+=b+5;
   }
   wash(g,0,y,w,11,['#c4cdd3','#465367','#0d1721'])
  }
  g.fillStyle='#d5edff24';g.beginPath();g.moveTo(25,0);g.lineTo(207,0);g.lineTo(90,h);g.lineTo(0,h);g.fill();
 }));
 for(const [i,z] of [-1.62,-.81,0,.81,1.62].entries()){
  box(shell,.045,.44,.79,1.13,1.78,z,enamel);
  box(shell,.032,.358,.72,1.098,1.78,z,frame);
  plane(shell,.679,.31,1.080,1.78,z,packs[i%2]);
  box(shell,.014,.325,.687,1.068,1.78,z,glass);
  box(shell,.026,.05,.14,1.048,1.65,z,rubber);
  box(shell,.022,.018,.107,1.033,1.65,z,chrome);
  box(shell,.092,.03,.789,1.113,1.55,z,steel);
  box(shell,.025,.015,.72,1.092,1.531,z,led);
  box(shell,.095,.59,.79,1.108,.32,z,enamel);
  box(shell,.061,.062,.196,1.054,.506,z,frame);
  box(shell,.046,.024,.153,1.025,.516,z,steel);
  box(shell,.16,.057,.797,1.083,.635,z,blue);
 }
 // Brushed service rail with a physical regulator, gauge and transparent reservoir.
 const plate=paint(512,144,(g,w,h)=>{
  wash(g,0,0,w,h,['#69737b','#ced1cc','#8f979a','#717c84']);
  g.fillStyle='#233647';g.fillRect(0,0,w,27);g.fillStyle='white';g.font='bold 16px Arial';
  for(const [s,x] of [['O₂',91],['VAC',235],['AIR',391]])g.fillText(s,x,20);
  for(const x of [10,502])for(const y of [40,132]){g.fillStyle='#333b42';g.beginPath();g.arc(x,y,5,0,7);g.fill();g.fillStyle='#a6abad';g.fillRect(x-4,y-1,8,2)}
 });
 box(shell,.06,.28,1.05,1.115,1.27,-.75,frame);
 plane(shell,1.036,.267,1.083,1.27,-.75,plate);
 const axle=(x,y,z,r,d,m)=>{const o=cyl(shell,r,d,x,y,z,m);o.rotation.z=Math.PI/2;return o};
 for(const [i,m] of [green,mat(0xbc8e37,.36),blue].entries()){
  const z=-1.08+i*.31;
  for(const [x,r,m1] of [[1.069,.068,rubber],[1.049,.06,chrome],[1.031,.051,m],[1.01,.031,steel],[.997,.017,rubber]])axle(x,1.245,z,r,.024,m1)
 }
 const z=-1.08;
 axle(.939,1.245,z,.033,.12,green);
 cyl(shell,.021,.17,.919,1.245,z,chrome);
 cyl(shell,.045,.07,.919,1.245,z,green);
 axle(.919,1.399,z,.083,.057,rubber);
 axle(.894,1.399,z,.077,.022,chrome);
 const dial=paint(192,192,g=>{
  g.fillStyle='#eff1eb';g.beginPath();g.arc(96,96,93,0,7);g.fill();
  g.translate(96,96);g.rotate(-2.36);
  for(let i=0;i<=30;i++){g.fillStyle=i<5?'#aa3233':'#132d3c';g.fillRect(-2,-84,4,i%5===0?21:11);g.rotate(Math.PI/20)}
  g.resetTransform();g.fillStyle='#1b3144';g.font='bold 21px Arial';g.fillText('O₂',84,145);
  g.translate(96,96);g.rotate(.55);g.fillRect(-3,-70,6,86);g.beginPath();g.arc(0,0,9,0,7);g.fill();
 });
 const gauge=new T.Mesh(new T.CircleGeometry(.072,32),new T.MeshBasicMaterial({map:dial}));
 gauge.rotation.y=-Math.PI/2;gauge.position.set(.881,1.399,z);shell.add(gauge);
 cyl(shell,.061,.044,.919,1.133,z,blue);
 cyl(shell,.054,.16,.919,1.035,z,glass);
 cyl(shell,.047,.064,.919,.991,z,mat(0x78a6b8,.25,.16));
 cyl(shell,.007,.12,.919,1.065,z,steel);
 if(!lowPower){
  tube(shell,[[.92,1.14,z],[.914,1.13,-1.21],[.928,.82,-1.31],[.966,.767,-1.49],[1.046,.96,-1.64],[1.09,1.18,-1.65]],.009,mat(0x7395b0,.26,.12));
  box(shell,.11,.10,.08,1.107,1.18,-1.65,frame)
 }
 // Coachwork on the bulkhead. Daylight behind privacy glazing stays diffuse.
 const glazing=paint(512,320,(g,w,h)=>{
  wash(g,0,0,w,h,['#7194aa','#c4d8e2','#dce1ce','#779094','#475864']);
  for(let i=0;i<650;i++){
   const x=rand()*w,y=rand()*h*.65;
   if(x>140&&x<355&&y>45)continue;
   const r=6+rand()*34,glow=g.createRadialGradient(x,y,0,x,y,r);
   glow.addColorStop(0,['#fef4c696','#526944c0','#304843cc','#99a768ad'][i%4]);glow.addColorStop(1,'#6c876500');
   g.fillStyle=glow;g.fillRect(x-r,y-r,2*r,2*r)
  }
  g.fillStyle='#e7f1ff49';g.fillRect(0,0,w,h);
  for(let i=0;i<3;i++){g.fillStyle='#fff9';g.fillRect(0,218+i*10,w,4)}
  g.translate(256,145);g.strokeStyle='#f4f6f2';g.lineWidth=5;
  for(let i=0;i<6;i++){g.beginPath();g.moveTo(-19,-34);g.lineTo(-19,-70);g.lineTo(19,-70);g.lineTo(19,-34);g.stroke();g.rotate(Math.PI/3)}
 });
 plane(shell,.921,.603,-.29,1.4,-2.105,glazing,0,false);
 const reflector=paint(512,128,(g,w,h)=>{
  g.fillStyle='#ebebe2';g.fillRect(0,0,w,h);g.fillStyle='#a62c28';g.transform(1,0,-.86,1,0,0);
  for(let i=0;i<700;i+=168)g.fillRect(i,0,82,h)
 });
 plane(shell,.78,.165,-.29,.786,-2.18,reflector,0);
}
