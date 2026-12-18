// Normalized screen input is a pointer. Only independently measured depth may produce a spatial grip.
export function pointOf(hand){
 const p=hand?.points;
 if(p?.length!==42||!p.every(Number.isFinite)||!Number.isFinite(hand.ratio)||hand.ratio<0)return null;
 const x=(p[8]+p[16])/2,y=(p[9]+p[17])/2;
 return x>=0&&x<=1&&y>=0&&y<=1?{x,y,depth:hand.depth}:null
}
export function pinchInput(onDown,onMove,onUp,onCancel){
 let state="rest",side="",point=null,previous=null,candidate=0;
 function reset(){if(state==="holding")onCancel();state="rest";side="";point=null;previous=null;candidate=0}
 function track(hands,sample){
  if(!Number.isFinite(sample)||!hands?.length){reset();return}
  if(previous===sample)return;
  const hand=side?hands.find(h=>h.side===side):hands[0];
  const next=pointOf(hand);
  if(!next||previous!==null&&(sample<previous||sample-previous>380)||point&&Math.hypot(next.x-point.x,next.y-point.y)>.36){reset();return}
  previous=sample;side=hand.side||"";
  point=point?{x:.7*next.x+.3*point.x,y:.7*next.y+.3*point.y,depth:next.depth}:next;
  if(hand.ratio>.44){
   if(state==="holding")onUp(point);
   candidate=0;state="armed";
  }else if(state==="armed"){
   candidate=hand.ratio<.29?candidate+1:0;
   if(candidate>=2){state="holding";candidate=0;onDown(point)}
  }else if(state==="holding"){onMove(point)}
  return point
 }
 return {track,reset,get holding(){return state==="holding"}};
}
export function validMatrix(m){return Array.isArray(m)&&m.length===16&&m.every(Number.isFinite)&&m.some(n=>n!==0)}
export function boundedDrop(p,ar){
 if(!p||![p.x,p.y,p.z].every(Number.isFinite))return false;
 if(ar)return Math.hypot(p.x,p.z)<2.35&&p.y>=0&&p.y<1.9;
 return Math.abs(p.x)<1.18&&Math.abs(p.z)<2.12&&p.y>.04&&p.y<1.95
}
