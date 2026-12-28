// Local +Y faces out of the mask, +Z points towards the chin.
export function fitMask(T,flipped,daniel,surface){
 const frame=new T.Group(),sign=flipped?-1:1;
 if(daniel){
  const x=new T.Vector3(.996,.047,-.079).normalize(),normal=new T.Vector3(-.014,.93,.367).normalize();
  const z=x.clone().cross(normal).normalize(),y=z.clone().cross(x);
  frame.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  frame.position.set(-.0106,1.10545,-.73555).addScaledVector(y,.014).addScaledVector(z,.058);
 }else{
  frame.position.set(0,surface({x:0,y:1.035,z:sign*-.69}),-.69);
 }
 if(flipped){frame.position.x*=-1;frame.position.z*=-1;frame.rotateOnWorldAxis(new T.Vector3(0,1,0),Math.PI)}
 return frame;
}
export function maskGeometry(T){
 const p=[],indices=[],rim=[],N=40;
 for(let j=0;j<=10;j++){
  const u=j*Math.PI/20,r=Math.cos(u);
  for(let i=0;i<N;i++){
   const a=i*2*Math.PI/N,b=Math.sin(a),x=.048*Math.cos(a)*(.88+.31*b)*r,
    z=.052*b*r,y=.055*Math.sin(u)+(.012*Math.pow(Math.max(0,-b),5)-.005)*r;
   if(!j)rim.push([x,y,z]);
   p.push(x,y,z);
   const k=j*N+i,n=j*N+(i+1)%N;
   if(j)indices.push(k-N,k,n,n,n-N,k-N);
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
 geo.setIndex(indices);geo.computeVertexNormals();
 return {geo,rim:[...rim,rim[0]]};
}
// The bundle leaves the mattress by the nearest lateral rail. Sample only
// when refitting, never per frame. Allow clearance for breathing.
export function fittedLead(start,end,channel,surface){
 const side=Math.sign(end[0])||1,sign=end[2]>0?1:-1;
 const path=[start];
 for(let i=1;i<=6;i++){
  const u=i/7,x=start[0]+(side*.355-start[0])*u,z=start[2]+sign*(.044+channel*.012)*Math.sin(Math.PI*u);
  const sag=start[1]+(.875-start[1])*u*u;
  path.push([x,Math.max(sag,surface({x,z,y:.82}))+.012+.003*channel,z]);
 }
 path.push([side*(.372+.004*channel),.87+channel*.006,start[2]+sign*.035],end);
 return path;
}
export function hosePath(port,end,flipped){
 const side=end[0]<0?-1:1,d=flipped?-1:1,rail=.443*side;
 const z=port[2]+d*.16;
 return [port,[port[0],port[1]+.008,port[2]+d*.05],[side*.104,port[1]-.016,z],
 [side*.29,1.042,z+.012*d],[rail,.86,z],[rail,.65,z+(end[2]-z)*.28],
 [rail,.59,z+(end[2]-z)*.72],[rail,.675,end[2]-.11*d],
 [end[0]-side*.11,end[1]-.05,end[2]],end];
}
