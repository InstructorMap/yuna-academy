// XR39: geometric checks and depth-aware visualization. No treatment dispatch.
const finite=p=>p&&[p.x,p.y,p.z].every(Number.isFinite);
export function calibrationResult(a,b,expected=1){
 if(!finite(a)||!finite(b)||!Number.isFinite(expected)||expected<=0)return null;
 const horizontal=Math.hypot(a.x-b.x,a.z-b.z),vertical=Math.abs(a.y-b.y),error=horizontal-expected;
 return {expected,horizontal,vertical,error,withinTolerance:Math.abs(error)<=.1&&vertical<=.08};
}
export function makeTrackingGuard(){
 let lastViewer=null,lastAnchor=null,recoverySince=null,locked=false;
 return {
 reset(){lastViewer=lastAnchor=recoverySince=null;locked=false},
 lost(){lastViewer=null;recoverySince=null},
 step(t,viewer,anchor){
  if(!finite(viewer)||!Number.isFinite(t)){this.lost();return "lost"}
  if(locked)return "recheck";
  if(lastViewer&&t-lastViewer.t>0&&t-lastViewer.t<250&&Math.hypot(viewer.x-lastViewer.x,viewer.y-lastViewer.y,viewer.z-lastViewer.z)>.75)locked=true;
  if(finite(anchor)&&lastAnchor&&Math.hypot(anchor.x-lastAnchor.x,anchor.y-lastAnchor.y,anchor.z-lastAnchor.z)>.45)locked=true;
  if(locked)return "recheck";
  lastViewer={x:viewer.x,y:viewer.y,z:viewer.z,t};
  if(finite(anchor))lastAnchor={x:anchor.x,y:anchor.y,z:anchor.z};
  recoverySince??=t;
  return t-recoverySince>=250?"tracked":"recovering";
 }
 };
}
// Projection and depth are from the SAME XR frame. Depth is in metres along
// camera z, not MediaPipe's relative z. No depth = no world observation.
export function projectDepthPoint(p,depth,projection,transform){
 if(!p||![p.x,p.y,depth].every(Number.isFinite)||p.x<0||p.x>1||p.y<0||p.y>1||depth<.12||depth>2.5||projection?.length!==16||transform?.length!==16)return null;
 const fx=projection[0],fy=projection[5];if(!Number.isFinite(fx)||!Number.isFinite(fy)||Math.abs(fx)<.01||Math.abs(fy)<.01)return null;
 const x=(2*p.x-1+projection[8])*depth/fx,y=(1-2*p.y+projection[9])*depth/fy,z=-depth;
 const out={x:transform[0]*x+transform[4]*y+transform[8]*z+transform[12],y:transform[1]*x+transform[5]*y+transform[9]*z+transform[13],z:transform[2]*x+transform[6]*y+transform[10]*z+transform[14]};
 return finite(out)?out:null;
}
export function depthHand(hand,depthInfo,projection,transform){
 if(!depthInfo?.getDepthInMeters||hand?.landmarks?.length!==21)return null;
 const points=[];for(const p of hand.landmarks){let d;try{d=depthInfo.getDepthInMeters(p.x,p.y)}catch{return null}const v=projectDepthPoint(p,d,projection,transform);if(!v)return null;points.push(v)}
 const palm=Math.hypot(points[0].x-points[9].x,points[0].y-points[9].y,points[0].z-points[9].z);
 if(palm<.035||palm>.20||points.some(p=>Math.hypot(p.x-points[0].x,p.y-points[0].y,p.z-points[0].z)>.34))return null;
 return {points,source:"camera-depth",space:"xr-reference",quality:"experimental",clinicalContact:false};
}
export function createDepthGloves(THREE,scene,edges){
 const sphere=new THREE.SphereGeometry(.009,8,6),material=new THREE.MeshBasicMaterial({color:0x54cff2,transparent:true,opacity:.8}),lineMat=new THREE.LineBasicMaterial({color:0x54cff2,transparent:true,opacity:.8});
 const slots=Array.from({length:2},()=>{const group=new THREE.Group();group.visible=false;scene.add(group);const dots=Array.from({length:21},()=>{const m=new THREE.Mesh(sphere,material);group.add(m);return m});const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(new Float32Array(edges.length*6),3));const lines=new THREE.LineSegments(geo,lineMat);lines.frustumCulled=false;group.add(lines);return {group,dots,geo}});
 let at=-Infinity;
 function hide(){slots.forEach(s=>s.group.visible=false);at=-Infinity}
 function update(hands,t){hide();at=t;hands.slice(0,2).forEach((h,i)=>{const s=slots[i];s.group.visible=true;s.dots.forEach((m,j)=>{const p=h.points[j];m.position.set(p.x,p.y,p.z)});const a=s.geo.attributes.position;edges.forEach(([j,k],n)=>{const p=h.points[j],q=h.points[k];a.setXYZ(n*2,p.x,p.y,p.z);a.setXYZ(n*2+1,q.x,q.y,q.z)});a.needsUpdate=true})}
 function expire(t,valid){if(!valid||t-at>450)hide()}
 function dispose(){hide();for(const s of slots){scene.remove(s.group);s.geo.dispose()}sphere.dispose();material.dispose();lineMat.dispose()}
 return {update,hide,expire,dispose};
}
