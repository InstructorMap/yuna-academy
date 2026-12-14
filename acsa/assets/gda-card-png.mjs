// Convert only the private, server-generated face. Never inject SVG markup into DOM.
export const cardPixels=Object.freeze({width:1011,height:638});
export function validateCardSVG(text){
 if(typeof text!=="string"||text.length>4*1024*1024)throw Error("card_size");
 const doc=new DOMParser().parseFromString(text,"image/svg+xml"),root=doc.documentElement;
 if(root.localName!=="svg"||root.namespaceURI!=="http://www.w3.org/2000/svg"||doc.querySelector("parsererror")||root.getAttribute("width")!=="85.6mm"||root.getAttribute("height")!=="54mm"||doc.doctype)throw Error("invalid_card");
 const allowed=new Set(["svg","rect","text","path","image"]),attrs=new Set(["xmlns","width","height","viewBox","x","y","fill","font-family","font-weight","font-size","d","transform","fill-rule","href"]);
 for(const node of [root,...root.querySelectorAll("*")]){if(node.namespaceURI!=="http://www.w3.org/2000/svg"||!allowed.has(node.localName))throw Error("unsafe_card");
 for(const attr of node.attributes){if(!attrs.has(attr.name))throw Error("unsafe_attribute");if(attr.name==="href"&&(node.localName!=="image"||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(attr.value)))throw Error("unsafe_image");if(attr.name!=="href"&&/url\s*\(|javascript:|https?:/i.test(attr.value)&&!(attr.name==="xmlns"&&attr.value==="http://www.w3.org/2000/svg"))throw Error("unsafe_resource");}}
 return new XMLSerializer().serializeToString(root);
}
export async function cardPNG(blob){if(!(blob instanceof Blob)||blob.size<100||blob.size>4*1024*1024)throw Error("invalid_face");const clean=validateCardSVG(await blob.text()),url=URL.createObjectURL(new Blob([clean],{type:"image/svg+xml"}));try{const img=new Image();img.src=url;await img.decode();const canvas=document.createElement("canvas");canvas.width=cardPixels.width;canvas.height=cardPixels.height;const ctx=canvas.getContext("2d");if(!ctx)throw Error("canvas");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);const png=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));if(!png||png.type!=="image/png"||png.size<100)throw Error("png_failed");return png}finally{URL.revokeObjectURL(url)}}
