export const KIT=Object.freeze({
 gloves:{name:"Guantes",position:[.72,.05,-.82]},
 pulse:{name:"Oxímetro",position:[.72,.05,-.5]},
 cuff:{name:"Tensiómetro",position:[.72,.08,-.18]},
 screen:{name:"Monitor portátil",position:[.72,.13,.18]},
 mask:{name:"Máscara de oxígeno",position:[.72,.08,.55]},
 splint:{name:"Férula",position:[.72,.06,1.03]},
 bvm:{name:"Bolsa-máscara virtual",position:[.72,.08,1.40]}
});
export function buildKit(id,g,box,cyl,mat){
 const navy=mat(0x152e47,.54),white=mat(0xf2f5ef,.53),blue=mat(0x318bc4,.57),teal=mat(0x38d4bf,.45),black=mat(0x101823,.6);
 const b=(...a)=>box(g,...a),c=(...a)=>cyl(g,...a);
 if(id==="gloves"){
  for(const sign of [-1,1]){
   const x=.06*sign;b(.082,.016,.094,x,.013,0,blue);
   for(let i=0;i<4;i++)b(.017,.014,[.06,.079,.086,.073][i],x+sign*(i-1.5)*.02,.013,-.069,blue);
   b(.023,.014,.055,x-sign*.045,.013,-.012,blue).rotation.y=.48*sign;
   b(.085,.022,.022,x,.014,.05,teal)
  }
 }else if(id==="pulse"){
  b(.065,.024,.097,0,.014,0,navy);b(.065,.024,.097,0,.044,0,white);
  b(.044,.005,.05,0,.058,-.01,black);c(.009,.005,0,.059,.03,teal)
 }else if(id==="cuff"){
  c(.064,.15,-.035,.067,0,navy).rotation.z=Math.PI/2;
  c(.066,.028,-.035,.067,0,blue).rotation.z=Math.PI/2;
  c(.042,.029,.078,.036,0,black);c(.037,.005,.078,.052,0,white);b(.003,.003,.03,.078,.056,-.01,navy).rotation.y=.6
 }else if(id==="screen"){
  b(.25,.18,.095,0,.1,0,navy);b(.177,.128,.008,-.022,.105,.05,black);
  for(let i=0;i<3;i++)b(.019,.019,.011,.094,.15-i*.04,.05,i?white:teal);
  for(const x of [-.06,.06])b(.018,.04,.02,x,.2,0,white);
  b(.14,.016,.02,0,.222,0,white)
 }else if(id==="mask"){
  c(.071,.024,0,.017,0,teal).scale.z=1.3;c(.058,.048,0,.05,0,white).scale.z=1.25;
  c(.021,.039,0,.09,0,blue);for(const x of [-.048,.048])c(.009,.005,x,.075,0,navy)
 }else if(id==="bvm"){
  c(.082,.23,0,.087,0,blue).rotation.x=Math.PI/2;
  c(.042,.08,0,.087,-.14,white).rotation.x=Math.PI/2;
  c(.065,.045,0,.087,-.20,teal).rotation.x=Math.PI/2;
  c(.05,.06,0,.087,.14,navy).rotation.x=Math.PI/2;
 }else if(id==="splint"){
  b(.116,.024,.4,0,.016,0,mat(0xe68c31,.8));for(const z of [-.13,0,.13])b(.12,.03,.035,0,.018,z,navy)
 }
}
