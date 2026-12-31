// Original ACSA street environment. World dimensions in metres.
export function nightRoad(T,root,{low=false,quiet=false}={}){
 const world=new T.Group();root.add(world);
 let seed=7793;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const standard=(color,roughness=.5,metalness=.1)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const lit=color=>new T.MeshBasicMaterial({color});
 const cube=new T.BoxGeometry(),wheel=new T.CylinderGeometry(1,1,1,32);
 function mesh(parent,geometry,material,x,y,z){
  const o=new T.Mesh(geometry,material);o.position.set(x,y,z);parent.add(o);return o
 }
 function block(parent,m,x,y,z,w,h,d){
  const o=mesh(parent,cube,m,x,y,z);o.scale.set(w,h,d);return o
 }
 const black=standard(0x101720,.78),chrome=standard(0xa1acb1,.29,.72),glass=standard(0x142938,.14,.52);
 const warm=lit(0xffdd9e),ice=lit(0xb4edff),red=lit(0xff2416),blue=lit(0x218bff);
 const time={value:0},pulse={value:.5};
 // Analytic specular streaks broken by puddles, aggregate and lane paint.
 const asphalt=new T.ShaderMaterial({uniforms:{time,pulse},vertexShader:`
 varying vec3 p;
 void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`
 varying vec3 p;uniform float time,pulse;
 float hash(vec2 v){vec3 a=fract(v.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float gleam(vec2 v,vec2 l,float spread){vec2 d=l-cameraPosition.xz;float t=clamp(dot(v-cameraPosition.xz,d)/max(.01,dot(d,d)),0.,1.);return pow(t,2.)*exp(-length(v-cameraPosition.xz-d*t)*spread);}
 void main(){vec2 v=p.xz;float grain=hash(floor(v*240.));float wet=noise(v*1.2)+noise(v*5.)*.24;
 float r=noise(v*vec2(7.,96.)+time*.4);vec2 q=v+vec2((r-.5)*(.22+wet*.37),0.);
 vec3 col=vec3(.017,.029,.046)*(.45+grain*.85+wet*.45);
 float stripe=1.-smoothstep(.047,.057,abs(abs(v.x)-3.55));
 float dash=step(1.7,mod(v.y,3.6))*(1.-smoothstep(.054,.06,abs(v.x+.55)));
 col+=vec3(.29,.35,.36)*stripe*(.4+grain)+vec3(.55,.32,.056)*dash*(.45+grain);
 vec3 light=vec3(.025,.18,1.)*(1.4-pulse)*gleam(q,vec2(-2.4,-6.),2.3)+vec3(1.,.035,.012)*(.35+pulse)*gleam(q,vec2(-1.45,-6.),2.6);
 light+=vec3(1.,.53,.14)*gleam(q,vec2(4.,-5.),1.8)+vec3(.64,.88,1.)*gleam(q,vec2(1.4,-3.25),3.5);
 col+=light*(.12+r*r)*(.25+smoothstep(.36,.69,wet));
 col*=.38+.62*smoothstep(.65,1.42,length((v-vec2(2.,-5.))*vec2(1.,.56)));
 col=mix(col,vec3(.018,.037,.065),smoothstep(6.,30.,distance(p,cameraPosition)));
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const road=mesh(world,new T.PlaneGeometry(54,72),asphalt,0,-.008,0);road.rotation.x=-Math.PI/2;
 function halo(parent,color,x,y,z,size){
  const o=new T.Sprite(new T.SpriteMaterial({color,blending:T.AdditiveBlending,transparent:true,depthWrite:false,map:glow}));
  o.position.set(x,y,z);o.scale.setScalar(size);parent.add(o);return o
 }
 const bytes=new Uint8Array(64*64*4);
 for(let i=0;i<4096;i++){const d=Math.hypot(i%64-31.5,(i>>6)-31.5)/32;bytes.set([255,255,255,Math.round(255*Math.pow(Math.max(0,1-d),4))],4*i)}
 const glow=new T.DataTexture(bytes,64,64);glow.magFilter=T.LinearFilter;glow.needsUpdate=true;
 // Tapered cross-sections form the damaged bonnet, pillars and roof.
 function shell(parent,sections,m){
  const vertices=[],index=[];
  for(const [z,y,w,h,top,offset=0] of sections){
   const start=vertices.length/3;
   for(const [x,a] of [[-w,0],[-w,.64],[-top,1],[top,1],[w,.64],[w,0]])vertices.push(x+offset,y+h*a,z);
   if(start)for(let j=0;j<6;j++){const a=start+j,b=start+(j+1)%6;index.push(a-6,a,b,b,b-6,a-6)}
  }
  for(const start of [0,vertices.length/3-6])for(let i=1;i<5;i++)index.push(start,start+i,start+i+1);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(index);geo.computeVertexNormals();m.side=T.DoubleSide;return mesh(parent,geo,m,0,0,0)
 }
 const car=new T.Group();world.add(car);car.position.set(2,0,-5.25);car.rotation.y=-.38;
 const paint=standard(0x927065,.31,.44);
 shell(car,[[-2,.28,.77,.51,.69],[-1.7,.22,.91,.69,.8],[-.4,.21,.94,.68,.83],[.94,.21,.92,.65,.81],[1.35,.24,.9,.76,.73],[1.58,.25,.87,.46,.75,.04],[1.85,.32,.78,.41,.66,.12]],paint);
 shell(car,[[-1.6,.83,.79,.06,.69],[-.94,.83,.78,.59,.66],[.4,.83,.78,.59,.66],[1.14,.83,.79,.04,.71]],glass);
 block(car,paint,0,1.436,-.26,1.35,.064,1.39);
 for(const s of [-1,1]){
  block(car,paint,.784*s,1.06,-.29,.052,.5,.092);
  block(car,chrome,.925*s,.39,-.18,.025,.045,2.1);
  block(car,black,.95*s,.96,.61,.22,.105,.18);
  for(const z of [-1.32,1.22])for(const [r,m,x] of [[.339,black,.83],[.218,chrome,.963],[.158,black,.979],[.07,chrome,.99]]){
   const o=mesh(car,wheel,m,x*s,.344,z);o.scale.set(r,x===.83?.29:.035,r);o.rotation.z=Math.PI/2
  }
  block(car,s<0?ice:black,.55*s+.11,.61,1.86,.38,.112,.053);
 }
 block(car,black,.12,.456,1.88,.86,.25,.05);
 for(let i=0;i<5;i++)block(car,chrome,.12,.38+i*.042,1.915,.73,.012,.016);
 halo(car,0x9fdcff,-.44,.61,1.95,2.2);
 const van=new T.Group();world.add(van);van.position.set(-1.95,0,-7.6);
 const ivory=standard(0xe1e6df,.35),orange=standard(0xff5716);
 block(van,ivory,0,1.48,-.45,2.16,2.37,3.4);
 block(van,ivory,0,.84,1.68,2.03,1.12,1.5);
 block(van,glass,0,1.77,1.47,1.95,.84,1.15).rotation.x=-.21;
 block(van,black,0,.66,2.46,2.05,.31,.15);
 block(van,black,0,1,2.45,.92,.32,.06);
 const beacons=[];
 for(const s of [-1,1]){
  block(van,orange,s*1.082,1.42,-.45,.02,.32,3.4);
  block(van,ice,s*.76,1.05,2.46,.4,.14,.06);
  block(van,s<0?blue:red,s*.58,2.71,1.13,.69,.14,.26);
  beacons.push(halo(van,s<0?0x196aff:0xff140a,s*.58,2.8,1.29,5));
  halo(van,0xbbdeff,s*.76,1.05,2.54,1.65);
  for(const z of [-1.4,1.74]){const o=mesh(van,wheel,black,s*.94,.39,z);o.scale.set(.38,.33,.38);o.rotation.z=1.57}
 }
 const facade=standard(0x314154,.86),curb=standard(0x67727c,.8);
 const windows=[];
 for(const s of [-1,1]){
  block(world,curb,s*5.7,.08,0,3.45,.17,55);
  for(let i=-4;i<=4;i++){
   const z=i*6,h=5+random()*9;
   block(world,facade,s*9,h/2,z,4,h,5.92);
   for(let y=1.6;y<h-.5;y+=2.55)for(let n=-2;n<=2;n++)if(random()>.55)windows.push([s*6.98,y,z+n*1.09]);
   if(i%2===0){
    block(world,black,s*4.32,2.76,z-5,.105,5.5,.105);
    block(world,black,s*3.69,5.5,z-5,1.36,.11,.11);
    block(world,warm,s*3.13,5.4,z-5,.52,.07,.24);halo(world,0xffb25b,s*3.13,5.32,z-5,4);
   }
  }
 }
 const panes=new T.InstancedMesh(cube,lit(0xb89364),windows.length);
 windows.forEach(([x,y,z],i)=>panes.setMatrixAt(i,new T.Matrix4().makeScale(.06,1.1,.72).setPosition(x,y,z)));world.add(panes);
 for(let i=0;i<6;i++){
  const x=3.2-i*.49,z=-1.1-i*.32;
  block(world,black,x,.025,z,.38,.05,.38);
  mesh(world,new T.ConeGeometry(.16,.52,16),orange,x,.31,z);
  mesh(world,new T.CylinderGeometry(.066,.092,.08,16),ivory,x,.31,z);
 }
 const lamp=new T.PointLight(0xffb363,62,13);lamp.position.set(3.15,5.3,-5);world.add(lamp);
 const flash=new T.PointLight(0x206aff,20,10);flash.position.set(-2,2.8,-4);world.add(flash);
 const count=low?360:1250,verts=new Float32Array(count*6);
 const geo=new T.BufferGeometry(),attr=new T.BufferAttribute(verts,3);geo.setAttribute('position',attr);
 const rain=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xb4d8ff,transparent:true,opacity:.19,depthWrite:false}));rain.frustumCulled=false;world.add(rain);
 for(let k=0;k<verts.length;k+=6){verts[k]=random()*16-8;verts[k+1]=random()*8;verts[k+2]=random()*18-12}
 let last=0;
 function tick(ms,reduced=quiet){
  const dt=Math.max(0,Math.min(.08,(ms-last)/1000));last=ms;
  if(!reduced)time.value+=dt;
  const t=time.value,f=pulse.value=reduced?.5:.5+.5*Math.sin(t*3.7);
  beacons[0].material.opacity=1-f*.85;beacons[1].material.opacity=.15+f*.85;
  flash.color.setRGB(.08+.92*f,.055,1-f*.96);
  rain.visible=!reduced;if(reduced)return;
  for(let k=0;k<verts.length;k+=6){
   const speed=7+k%5;
   verts[k+1]-=speed*dt;verts[k]+=.63*dt;
   if(verts[k+1]<0){verts[k+1]+=8;verts[k]=random()*16-8}
   verts[k+3]=verts[k]-.013;verts[k+4]=verts[k+1]+speed*.018;verts[k+5]=verts[k+2]
  }attr.needsUpdate=true
 }
 tick(0);
 return {tick,dispose(){geo.dispose();rain.material.dispose();glow.dispose();beacons.forEach(o=>o.material.dispose());panes.dispose();world.traverse(o=>{if(o.isSprite)o.material.dispose()})}}
}
