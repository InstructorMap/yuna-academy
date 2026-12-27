// Animation time belongs to the exercise. Cap deltas after a suspended tab.
export function travelClock(){
 let previous=null,elapsed=0;
 return (now,running,still,reset=false)=>{
  if(reset)elapsed=0;
  if(previous!==null&&running&&!still&&!reset)elapsed+=Math.min(.1,Math.max(0,(now-previous)*.001));
  previous=running&&!still?now:null;
  return elapsed;
 };
}
export function installWindows({T,shell,box,mat,textureSet,lowPower}){
 let seed=851;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const rubber=mat(0x172b38,.67),aluminium=mat(0x80939d,.34,.61);
 function texture(w,h,draw,blur=0){
  const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
  const g=canvas.getContext("2d");draw(g,w,h);
  let result=canvas;
  if(blur){
   // Blur each layer once instead of applying a separate filter per leaf or window.
   result=document.createElement("canvas");result.width=w;result.height=h;
   const final=result.getContext("2d");final.filter="blur("+blur+"px)";
   for(const x of [-w,0,w])final.drawImage(canvas,x,0);
  }
  const map=new T.CanvasTexture(result);map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;
  textureSet.push(map);return map;
 }
 function gradient(g,w,h,colors){
  const grad=g.createLinearGradient(0,0,0,h);
  for(const [f,color] of colors)grad.addColorStop(f,color);
  g.fillStyle=grad;g.fillRect(0,0,w,h);
 }
 const sky=texture(lowPower?1024:2048,256,(g,w,h)=>{
  gradient(g,w,h,[[0,"#4f87ad"],[.36,"#b6d5df"],[.53,"#ffe4b0"],[.73,"#96a39a"],[1,"#536370"]]);

  for(let x=0;x<w;){
   const width=42+Math.floor(random()*100),top=38+random()*93;
   g.fillStyle=["#87a0ad","#81919e","#c7c6ba","#a5b5b7","#dbcbb6"][Math.floor(random()*5)];
   g.fillRect(x,top,width,165);g.fillStyle="#48637576";g.fillRect(x,top,width*.24,170);
   g.fillStyle="#526672";g.fillRect(x,top,width,3);
   for(let y=top+9;y<170;y+=17)for(let j=x+5;j<x+width-10;j+=16){
    g.fillStyle=random()<.21?"#ffe8be":"#496574ab";g.fillRect(j,y,10,9)
   }
   x+=width+3;
  }
  g.fillStyle="#556970";g.fillRect(0,171,w,85);
 },2);
 const trees=texture(lowPower?1024:2048,256,(g,w,h)=>{

  for(let i=0;i<w/100;i++){
   const x=random()*w,y=52+random()*86;
   g.fillStyle="#425255";g.fillRect(x,y,7,205-y);
   for(let j=0;j<86;j++){
    const a=random()*6.283,r=random()*58;
    g.fillStyle=["#234347c7","#526945d9","#82935dbb","#486550c9"][j%4];
    g.beginPath();g.arc(x+Math.sin(a)*r,y+Math.cos(a)*r*.84,5+random()*14,0,6.284);g.fill();
   }
  }
  g.filter="none";
  g.fillStyle="#405557";g.fillRect(0,165,w,91);
  g.fillStyle="#85969b";g.fillRect(0,192,w,64);
  for(let x=0;x<w;x+=128){g.fillStyle="#425364";g.fillRect(x,198,9,58)}
  g.fillStyle="#d2d9da";g.fillRect(0,188,w,9);
 },3);
 const tint=texture(512,256,(g,w,h)=>{
  gradient(g,w,h,[[0,"#061b30bc"],[.19,"#bfdde62b"],[.5,"#cedee325"],[.66,"#96b5c2aa"],[1,"#324e64fa"]]);
  for(let i=0;i<3;i++){g.fillStyle="#e9f7ffad";g.fillRect(0,158+i*8,w,3)}
  g.fillStyle="#e2faff2d";g.transform(1,0,-.5,1,0,0);g.fillRect(94,0,68,h);g.fillRect(175,0,15,h);
 });
 const moving=[];
 function pane(x,y,z,width,height,angle,offset){
  const normal=new T.Vector3(Math.sin(angle),0,Math.cos(angle));
  for(const [i,source] of [sky,trees,tint].entries()){
   const map=i<2?source.clone():source;
   if(i<2){map.needsUpdate=true;textureSet.push(map);map.repeat.x=width*.245;map.offset.x=offset;moving.push([map,offset,i?.195:.037])}
   const m=new T.MeshBasicMaterial({map,transparent:i>0,depthWrite:i===0,toneMapped:false});
   const mesh=new T.Mesh(new T.PlaneGeometry(width,height),m);
   mesh.position.set(x,y,z).addScaledVector(normal,.002*i);mesh.rotation.y=angle;mesh.renderOrder=i;shell.add(mesh);
  }
  for(const s of [-1,1]){
   const side=angle!==Math.PI;
   box(shell,side?.035:width+.052,.029,side?width+.052:.035,x,y+s*height/2,z,rubber);
   box(shell,side?.035:.028,height,side?.028:.035,x+(side?0:s*width/2),y,z+(side?s*width/2:0),rubber);
  }
 }
 pane(-1.129,1.386,.78,1.088,.438,Math.PI/2,.31);
 pane(-1.129,1.386,-.70,1.088,.438,Math.PI/2,.69);
 for(const x of [-.62,.62])pane(x,1.62,2.118,.87,.46,Math.PI,.43+x*.15);
 // Recessed trim, reflected light and storage at the foot of the bulkhead.
 for(const x of [-.755,.175])box(shell,.024,.624,.027,x,1.40,-2.094,aluminium);
 box(shell,1.02,.055,.086,-.29,1.763,-2.119,rubber);
 const strip=mat(0xf5f7f8);strip.emissive.setHex(0xffe2aa);strip.emissiveIntensity=1.22;
 box(shell,.94,.016,.028,-.29,1.742,-2.074,strip);
 for(const x of [-.515,-.069]){
  box(shell,.434,.3,.053,x,.502,-2.146,rubber);
  box(shell,.419,.284,.048,x,.502,-2.116,mat(0x435a72,.57));
  box(shell,.206,.03,.036,x,.571,-2.08,aluminium)
 }
 const glow=texture(256,128,(g,w,h)=>{
  gradient(g,w,h,[[0,"#ffe4ad7a"],[.35,"#ffd99d38"],[1,"#ffcc8700"]]);
 });
 const pool=new T.Mesh(new T.PlaneGeometry(.92,.303),new T.MeshBasicMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 pool.position.set(-.29,1.581,-2.097);shell.add(pool);
 const clock=travelClock();
 return (now,running,still,reset)=>{
  const elapsed=clock(now,running,still,reset);
  for(const [map,offset,speed] of moving)map.offset.x=(offset+speed*elapsed)%1;
  return elapsed;
 }
}
