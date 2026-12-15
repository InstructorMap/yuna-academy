// Deterministic Android launcher resources from the existing institutional emblem.
import {mkdir,readdir,readFile,writeFile,rm} from "node:fs/promises";
import {resolve} from "node:path";
export async function installBranding(android,root){
 const svg=await readFile(resolve(root,"www/assets/emblema.svg"),"utf8");
 // Refuse to silently substitute artwork if the institutional source changes.
 const serpent=svg.match(/<path d="(M60 34v85|M60 34v51[^"]+)"/)?.[1];
 const branches=svg.match(/<path fill="none" stroke-width="2" d="([^"]+)"/)?.[1];
 const leaves=svg.match(/<g id="laurel"><path d="([^"]+)"/)?.[1];
 if(!serpent||!branches||!leaves||!svg.includes('rotate(60 60 60)'))throw Error("Official ACSA emblem changed; review launcher conversion");
 const dark="#092b50",gold="#b48234",ivory="#fffaf0";
 const path=(d,fill,extra="")=>'<path android:fillColor="'+fill+'" android:pathData="'+d+'" '+extra+'/>';
 const bar=path("M49,15H71V105H49Z",dark);
 const wreath=path(leaves,gold,'android:strokeColor="'+gold+'" android:strokeWidth="1"');
 const emblem=bar+'<group android:pivotX="60" android:pivotY="60" android:rotation="60">'+bar+'</group><group android:pivotX="60" android:pivotY="60" android:rotation="-60">'+bar+'</group>'+path(serpent,"#00000000",'android:strokeColor="#ffffff" android:strokeWidth="2.5" android:strokeLineCap="round"')+path("M63,31A3,3 0 1,1 57,31A3,3 0 1,1 63,31Z","#ffffff")+path(branches,"#00000000",'android:strokeColor="'+gold+'" android:strokeWidth="2"')+wreath+'<group android:pivotX="60" android:scaleX="-1">'+wreath+'</group>';
 const vector=(size,offset,bg)=>'<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="'+size+'" android:viewportHeight="'+size+'">'+(bg?path("M0,0H"+size+"V"+size+"H0Z",ivory):"")+'<group android:translateX="'+offset+'" android:translateY="'+offset+'">'+emblem+'</group></vector>\n';
 const res=resolve(android,"app/src/main/res");
 for(const dir of ["drawable","mipmap-anydpi","mipmap-anydpi-v26"])await mkdir(resolve(res,dir),{recursive:true});
 for(const ent of await readdir(res,{withFileTypes:true}))if(ent.isDirectory()&&ent.name.startsWith("mipmap"))for(const f of await readdir(resolve(res,ent.name)))if(/^ic_launcher(?:_round)?\.(?:png|webp|xml)$/.test(f))await rm(resolve(res,ent.name,f));
 await writeFile(resolve(res,"drawable/acsa_launcher_foreground.xml"),vector(216,48,false));
 const adaptive='<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/acsa_launcher_background"/><foreground android:drawable="@drawable/acsa_launcher_foreground"/></adaptive-icon>\n';
 for(const name of ["ic_launcher","ic_launcher_round"]){await writeFile(resolve(res,"mipmap-anydpi",name+".xml"),vector(144,12,true));await writeFile(resolve(res,"mipmap-anydpi-v26",name+".xml"),adaptive)}
 await mkdir(resolve(res,"values"),{recursive:true});
 await writeFile(resolve(res,"values/acsa_launcher_colors.xml"),'<resources><color name="acsa_launcher_background">'+ivory+'</color></resources>\n');
 console.log("ACSA official adaptive launcher icon staged");
}
