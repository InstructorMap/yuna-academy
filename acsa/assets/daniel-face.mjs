// Local blend shapes for the bundled lying Daniel only. Distances in the
// facial frame are millimetres, measured after fitting to the stretcher.
const unit=x=>Math.min(1,Math.max(0,x));
function ramp(a,b,x){const v=unit((x-a)/(b-a));return v*v*(3-2*v)}
export function breathStep(phase,dt,rr){
 const rate=Number.isFinite(rr)?Math.max(0,rr):24;
 return rate===0?0:(phase+Math.max(0,dt)*rate*Math.PI/30)%(2*Math.PI);
}
export function facialPose({seconds=0,phase=0,stress=0,cue=0,speaking=false,unresponsive=false,reduced=false,breathing=true}={}){
 const load=unit(stress);
 if(unresponsive)return {lid:1,brow:0,jaw:0,gaze:0};
 const now=seconds%13.4;
 let blink=0;
 if(!reduced)for(const onset of [2.7,7.15,7.49,11.8]){
  const d=now-onset;
  if(d>=0&&d<.235)blink=ramp(0,.073,d)*(1-ramp(.092,.235,d));
 }
 const effort=breathing&&!reduced?(1-Math.cos(phase))*.5:0;
 const attention=reduced?0:Math.sin(Math.PI*unit(cue/1.8));
 const syllable=seconds*12+.45*Math.sin(seconds*6.5);
 const speech=speaking&&!reduced ? (.09+.68*Math.sin(syllable)**2)*(.67+.33*Math.cos(seconds*3.1)):0;
 return {lid:Math.max(blink,.34*load),brow:Math.min(1,load*(.74+.26*effort)+attention*.14),
  jaw:Math.min(1,speech+load*(.13+.25*effort)),gaze:reduced?0:(speaking?-.72:-.52*attention+.28*Math.sin(1.42*seconds)+.10*Math.sin(2.7*seconds))};
}
export function bindDanielFace(T,geometry,material,matrix){
 const name=material?.name||"",position=geometry.attributes.position;
 const skin=/^lie_man skin(\.001)?$/.test(name),lashes=name==="lie_man eyelashes01",
  brows=name==="lie_man eyebrow001",eyes=name==="lie_man eyes",teeth=name==="lie_man teeth_base";
 if(!(skin||lashes||brows||eyes||teeth)||geometry.morphAttributes.position)return [];
 const reverse=matrix.clone().invert(),point=new T.Vector3(),tmp=new T.Vector3(),zero=new T.Vector3().applyMatrix4(reverse);
 const right=new T.Vector3(.996,.047,-.079).normalize(),front=new T.Vector3(-.014,.93,.367).normalize();
 const down=new T.Vector3().crossVectors(right,front).normalize();
 if(eyes){
  geometry.setAttribute("uv",new T.BufferAttribute(new Float32Array(position.count*2),2));
  material.map?.dispose();material.map=corneaMap(T);
  material.roughness=.48;material.envMapIntensity=.13;material.needsUpdate=true;
 }
 if(brows||lashes){
  material.alphaTest=.015;material.transparent=true;material.depthWrite=false;
  material.opacity=brows ? .82 : .53;material.forceSinglePass=true;
  material.color.setHex(0x897775);material.needsUpdate=true;
 }
 // Subtle local occlusion in Daniel's own facial frame. Leave his original texture
 // and expression channels in place. Helpers, clothing and imported models are excluded.
 const tint=skin&&!geometry.attributes.color?new Float32Array(position.count*3).fill(1):null;
 if(skin){material.roughness=.69;material.envMapIntensity=.48}
 const channels={};
 function offset(i,key,x,y,z){
  if(Math.abs(x)+Math.abs(y)+Math.abs(z)<.001)return;
  const attr=channels[key]??=new T.BufferAttribute(new Float32Array(position.count*3),3);
  tmp.copy(right).multiplyScalar(x).addScaledVector(front,y).addScaledVector(down,z).multiplyScalar(.001).applyMatrix4(reverse).sub(zero);
  attr.setXYZ(i,tmp.x,tmp.y,tmp.z);
 }
 const origin=new T.Vector3(-10.6,1105.45,-735.55);
 for(let i=0;i<position.count;i++){
  point.fromBufferAttribute(position,i).applyMatrix4(matrix);
  if(point.z>-.57||point.y<1.01)continue;
  point.multiplyScalar(1000).sub(origin);
  const x=point.dot(right),y=point.dot(front),z=point.dot(down),a=Math.abs(x);
  if(eyes){
   // Small conjugate eye rotation around each globe, including the cornea.
   const dx=x-Math.sign(x)*31.4;
   geometry.attributes.uv.setXY(i,.5+dx/36,.5+(z-1.85)/36);
   offset(i,"gaze",.13*y,-.13*dx,0);
   continue;
  }
  if(tint&&z>-58&&z<115&&a<80){
   const fall=(u,v,w,h)=>Math.exp(-((a-u)**2/w**2+(z-v)**2/h**2));
   const eye=fall(31,2,19,12),nasal=fall(12,40,9,7),lip=fall(0,67,24,6);
   const beard=fall(19,86,53,23),cheek=fall(47,36,19,22);
   const f=ramp(-15,8,y)*(1-ramp(68,80,a));
   const shade=f*(.31*eye+.21*nasal+.22*beard+.12*lip);
   tint[3*i]=1-shade;
   tint[3*i+1]=1-shade-f*(.16*lip+.085*cheek+.045*eye);
   tint[3*i+2]=1-shade-f*(.12*lip+.075*cheek);
  }
  if(skin||lashes){
   const lid=ramp(12,23,a)*(1-ramp(42,52,a))*ramp(4,11,y)*ramp(-7,-2,z)*(1-ramp(6,13,z));
   // Upper and lower margins meet over the cornea.
   offset(i,"lid",0,lid*Math.max(0,15.65-y),lid*(3.75-z));
  }
  if(skin||brows){
   const f=ramp(5,17,a)*(1-ramp(32,60,a))*ramp(1,13,y)*ramp(-31,-15,z)*(1-ramp(-8,-3,z));
   offset(i,"brow",-Math.sign(x)*2.8*f,.55*f,2.45*f);
  }
  if(skin||teeth){
   const hinge=ramp(62,70,z)*(1-ramp(97,135,z))*(1-ramp(22,60,a))*ramp(1,18,y);
   offset(i,"jaw",0,-3.7*hinge,6.7*hinge);
   const corners=ramp(11,22,a)*(1-ramp(23,37,a))*ramp(16,26,y)*(1-ramp(2,13,Math.abs(z-66)));
   offset(i,"brow",Math.sign(x)*corners,-.6*corners,2.4*corners);
  }
 }
 if(tint){geometry.setAttribute("color",new T.BufferAttribute(tint,3));material.vertexColors=true;material.needsUpdate=true}
 const keys=Object.keys(channels);
 if(keys.length){
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=keys.map(k=>{channels[k].name=k;return channels[k]});
 }
 return keys;
}

// The two original corneal shells share the same planar projection in their
// respective eye frames. The optical axis passes through the exposed lid gap.
function corneaMap(T){
 const size=256,data=new Uint8Array(size*size*4);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const x=(i+.5-size/2)*36/size,z=(j+.5-size/2)*36/size;
  const r=Math.hypot(x,z),theta=Math.atan2(z,x);
  const fiber=6*Math.sin(theta*71+r*.9)+4*Math.sin(theta*117-r*1.5)+6*Math.cos(theta*31-r*.5);
  const scatter=ramp(2,2.55,r)*(1-ramp(4.7,5.45,r)),limbus=ramp(5.3,5.9,r);
  const glint=1-ramp(.33,.9,Math.hypot(x+1.8,z+1.58));
  const shade=(1-.42*ramp(6,14,r))*(.73+.27*ramp(-3,2,z));
  const color=[13,12,12];
  for(let c=0;c<3;c++){
   const iris=color[c]+scatter*([76,49,24][c]+fiber);
   const diffuse=(iris*(1-limbus)+[184,168,158][c]*limbus)*shade;
   data[(j*size+i)*4+c]=Math.round(diffuse*(1-glint)+239*glint);
  }
  data[(j*size+i)*4+3]=255;
 }
 const map=new T.DataTexture(data,size,size,T.RGBAFormat);
 map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;return map;
}
