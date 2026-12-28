// Touch-screen first-person rig, in camera coordinates. Native tracked hands
// own XR sessions. This visual state never dispatches a clinical action.
export function bedsideVisible({view,phase,field,xr,turned,flipped}){
 return view==="bedside"&&phase==="running"&&!field&&!xr&&!turned&&!flipped;
}
export function createBedside(T,scene){
 const rig=new T.Group();rig.name="ACSA · bedside";scene.add(rig);rig.visible=false;
 const mat=(color,roughness)=>new T.MeshStandardMaterial({color,roughness});
 const nitrile=mat(0x478acc,.57),edge=mat(0x326eac,.56),fabric=mat(0x122743,.93),trim=mat(0x96a7b1,.52);
 const meshes=[];
 function shape(parent,geometry,material,x,y,z){
  const o=new T.Mesh(geometry,material);o.position.set(x,y,z);parent.add(o);meshes.push(o);return o
 }
 
 // Wrist, metacarpals and cuff share elliptical cross-sections.
 function section(p,rows,m){
  const pos=[],idx=[],N=24;
  rows.forEach(([y,r,d,c=0],i)=>{
   for(let j=0;j<N;j++){
    const a=2*Math.PI*j/N,k=i*N+j,n=i*N+(j+1)%N;
    pos.push(c+r*Math.cos(a),y,d*Math.sin(a));
    if(i)idx.push(k-N,k,n,n,n-N,k-N);
   }
  });
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();shape(p,g,m,0,0,0)
 }
 const hands=[-1,1].map(s=>{
  const hand=new T.Group();rig.add(hand);hand.scale.x=-s;
  section(hand,[[-.35,.082,.07],[-.16,.057,.054],[-.114,.051,.044],[-.087,.048,.041],[-.062,.044,.036]],fabric);
  section(hand,[[-.155,.057,.053],[-.138,.056,.051]],trim);
  section(hand,[[-.09,.049,.042],[-.084,.05,.043],[-.077,.047,.041],[-.04,.038,.029],[-.024,.039,.029],[-.017,.037,.028],[0,.034,.026],[.03,.044,.026],[.06,.046,.022],[.078,.043,.018],[.086,.036,.013],[.089,0,0]],nitrile);
  section(hand,[[-.09,.05,.043],[-.086,.051,.044],[-.081,.049,.043]],edge);
  const digits=[];
  for(const [i,[x,y,length,r,spread]] of [[-.034,.071,.063,.010,-.17],[-.012,.079,.081,.011,-.062],[.011,.081,.089,.0115,.018],[.034,.077,.08,.011,.115],[.037,.022,.069,.014,.83]].entries()){
   const base=new T.Group();base.position.set(x,y,i===4?-.006:.001);base.rotation.z=-spread;hand.add(base);
   let anchor=base;
   const segments=[];
   for(const [j,f] of (i===4?[.54,.46]:[.46,.31,.23]).entries()){
    const part=new T.Group();anchor.add(part);const len=f*length,w=r*(1-.08*j);
    const bone=shape(part,new T.CapsuleGeometry(w*.96,len,3,9),nitrile,0,len/2,0);
    bone.scale.z=.93;
    const next=new T.Group();next.position.y=len;part.add(next);anchor=next;segments.push(part)
   }
   digits.push(segments)
  }
  return {s,hand,digits};
 });
 let pulse=0,side=-1;
 return {select(zone){if(!rig.visible||!["chest","head","hand","arm","leg"].includes(zone))return;side=["hand","leg"].includes(zone)?1:-1;pulse=.78},
 update(camera,show,dt,reduced,tool=null){
  rig.visible=show;if(!show){pulse=0;return}
  rig.position.copy(camera.position);rig.quaternion.copy(camera.quaternion);
  pulse=reduced?0:Math.max(0,pulse-Math.min(.1,dt));
  const depth=.46,h=depth*Math.tan(camera.getEffectiveFOV()*Math.PI/360),w=h*camera.aspect;
  const scale=Math.min(1.08,h/.20,w/.228);
  for(const {hand,s,digits} of hands){
   const reach=side===s?Math.sin(Math.PI*pulse/.78):0;
   hand.scale.set(-s*scale,scale,scale);
   hand.position.set(s*w*((s<0?.72:.79)-reach*.09),h*((s<0?-.66:-.81)+reach*.145),-depth-.05*reach);
   hand.rotation.set(-.69-.25*reach,s*.18,s*(s<0?.68:.83),"ZXY");
   if(tool&&s===1){
    hand.position.copy(tool);hand.position.x+=.088*scale;hand.position.y-=.101*scale;hand.position.z+=.069*scale;
    hand.rotation.set(-.52,.28,.68,"ZXY");
   }
   for(const [i,segments] of digits.entries())for(const [j,bone] of segments.entries()){
    const bend=tool&&s===1?(i===4?.41:i===3?.21:.48):i===4?.22:j===0?.08:.26;
    bone.rotation.x=-(bend+(s>0?.14:.035)*(4-i)*.49)*(1-.52*reach)
   }
  }
 },
 dispose(){rig.removeFromParent();for(const g of new Set(meshes.map(m=>m.geometry)))g.dispose();for(const m of [nitrile,edge,fabric,trim])m.dispose()}}
}
