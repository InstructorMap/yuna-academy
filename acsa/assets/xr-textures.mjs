// Only resample standard color images before their first GPU upload.
export function limitTextures(root,max=1024,create=()=>document.createElement("canvas")){
 const seen=new Map();let saved=0;
 root.traverse(node=>{
  for(const mat of Array.isArray(node.material)?node.material:[node.material]){
   const map=mat?.map;
   if(!map?.isTexture||map.isCompressedTexture||map.isDataTexture||map.isVideoTexture||map.mipmaps?.length)continue;
   const img=map.image;
   if(!img?.width||!img.height)continue;
   const scale=max/Math.max(img.width,img.height);
   if(scale>=1)continue;
   try{
    let canvas=seen.get(img);
    if(!canvas){
     canvas=create();canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
     canvas.getContext("2d",{alpha:true}).drawImage(img,0,0,canvas.width,canvas.height);
     seen.set(img,canvas);saved+=img.width*img.height-canvas.width*canvas.height
    }
    map.image=canvas;map.needsUpdate=true
   }catch{/* Keep original texture when canvas conversion is unsupported. */}
  }
 });
 return saved
}

