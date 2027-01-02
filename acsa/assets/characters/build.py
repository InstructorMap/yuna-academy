"""ACSA mobile tutor meshes in metres. Run with Python 3 + NumPy."""
import json,struct,sys
from pathlib import Path
from math import sin,cos,exp,pi,sqrt
import numpy as np
base=Path(__file__).parent
def clamp(x): return min(1,max(0,x))
def smooth(x):
    x=clamp(x)
    return x*x*(3-2*x)
def mix(j,k,t): return [(j,1-t),(k,t)]
def atlas(u,v): return (u/1536,(v+512*int(female))/1024)
def bone(name,p,parent=None):
    i=len(nodes)
    joints[name]=i
    offsets[name]=np.array(p,float)+(offsets[parent] if parent else 0)
    nodes.append(dict(name=name,translation=list(p)))
    if parent: nodes[joints[parent]].setdefault('children',[]).append(i)
def material(name,color,rough=.7,metal=0,texture=False):
    pbr=dict(baseColorFactor=[*color,1],roughnessFactor=rough,metallicFactor=metal)
    if texture:pbr['baseColorTexture']={'index':0}
    mats.append(dict(name=name,pbrMetallicRoughness=pbr,doubleSided=True))
    sections[name]=[[],[],[],[],[]]
# Grids go down the body, with increasing longitude toward character left.
def grid(mat,rows,col,point):
    pos,uv,ids,weights,faces=sections[mat]
    n=len(pos)
    for j in range(rows):
        for i in range(col+1):
            v,tex,jw=point(j,i)
            if isinstance(jw,str): jw=[(jw,1)]
            pos.append(v);uv.append(tex)
            ids.append(([joints[k] for k,w in jw]+[0]*4)[:4])
            weights.append(([w for k,w in jw]+[0]*4)[:4])
            if i*j:
                idx=n+j*(col+1)+i
                a,b,c,d=idx-col-2,idx-col-1,idx,idx-1
                faces.extend([[a,d,c],[a,c,b]])
def surface(mat,anchor,rings,N=24,warp=None):
    def vert(j,i):
        row=rings[j];y,w,r=row[:3]
        t=(i/N-.5)*2*pi
        x,z=w*sin(t),r*cos(t)
        if len(row)>3:z+=row[3]
        if len(row)>4:x+=row[4]
        p=np.array([x,y,z])
        if warp:p,tex,jw=warp(p,t,j)
        else:tex,jw=(0,0),anchor
        return p+offsets[anchor],tex,jw
    grid(mat,len(rings),N,vert)
def ball(mat,anchor,xyz,dims,N=14,uv=None):
    x,y,z=xyz;w,h,r=dims
    def part(j,i):
        a=(j/10-.5)*pi;t=(i/N-.5)*2*pi
        u,v=sin(t)*cos(a),-sin(a)
        return offsets[anchor]+[x+w*u,y+h*v,z+r*cos(t)*cos(a)],uv(u,v,t) if uv else (0,0),anchor
    grid(mat,11,N,part)
def setup():
    bone('Root',(0,0,0))
    bone('Spine',(0,.886,0),'Root')
    bone('Head',(0,.708,0),'Spine')
    bone('Jaw',(0,-.037,.024),'Head')
    for s,h in [(-1,'R'),(1,'L')]:
        bone('Thigh'+h,(s*.105,.91,0),'Root')
        bone('Shin'+h,(0,-.43,0),'Thigh'+h)
        bone('Foot'+h,(0,-.392,0),'Shin'+h)
        bone('UpperArm'+h,(s*width,.48,0),'Spine')
        bone('Forearm'+h,(0,-.245,0),'UpperArm'+h)
        bone('Hand'+h,(0,-.217,0),'Forearm'+h)
        for i in range(5):
            bone('Finger'+h+str(i),(-s*.022 if i==4 else 0,-.034 if i==4 else -.077,.036 if i==4 else .032-i*.021),'Hand'+h)
            bone('Tip'+h+str(i),(0,-.036,0),'Finger'+h+str(i))
    if female: bone('Ponytail',(0,.004,-.096),'Head')
    material('Portrait',(1,1,1),.82,0,True)
    material('Uniform',(1,1,1),.86,0,True)
    material('Navy',(.014,.023,.051),.84)
    material('Rubber',(.007,.01,.016),.53)
    material('Reflector',(.77,.81,.067),.4,.15)
    material('Metal',(.27,.32,.37),.3,.6)
    material('Nitrile',(.038,.23,.52),.54)
    material('Cyan',(.006,.19,.235),.68)
    material('Hair',(.036,.017,.011),.74)
def sculpt():
    # Portrait coordinates: height, horizontal radius in px, front plane, back plane.
    if female:
        keys=[[12,8,203,219],[23,55,151,289],[48,99,111,348],[82,126,90,383],[124,137,78,404],[161,139,65,411],[201,132,63,415],[228,123,73,411],[265,117,68,397],[298,115,59,370],[330,109,63,312],[355,101,67,270],[376,88,69,212],[394,68,70,169],[408,42,77,142],[416,5,95,110]]
        cx,mid,ey,lip,nose=273,273,222,341,287
    else:
        keys=[[15,9,214,227],[24,64,169,287],[48,105,117,345],[85,136,87,398],[115,148,96,421],[153,151,103,437],[188,149,93,443],[219,136,95,443],[234,125,103,441],[264,120,96,429],[293,115,88,414],[328,110,87,383],[356,105,90,337],[380,92,91,278],[402,71,88,210],[418,44,94,166],[425,7,111,131]]
        cx,mid,ey,lip,nose=266,294,227,343,293
    table=np.array(keys)
    heights=np.linspace(keys[0][0],keys[-1][0],178)
    spans=np.array([np.interp(heights,table[:,0],col) for col in table[:,1:].T]).T
    unit=.000575 if female else .000595
    def make(start,end,N,front):
        def vert(j,i):
            t=start+(end-start)*i/N
            v=heights[j]; w,f,b=spans[j]
            u=sin(t);c=cos(t)
            x=w*u
            def g(dx,dy,rx,ry):return exp(-((abs(x)-dx)/rx)**2-((v-dy)/ry)**2)
            # Orbital cavities, malar arches, nasal bridge, alae, lips and chin.
            sculpt=(23*g(0,nose-30,18,46)+22*g(0,nose,23,16)+10*g(19,nose+4,13,10)
                -10*g(56,ey,31,17)+8*g(50,ey-24,42,13)+8*g(75,ey+41,31,25)
                +9*g(0,lip,48,26)+4*g(0,lip-6,35,5)+5*g(0,lip+9,36,7)
                -4*g(0,lip,39,3)+6*g(0,lip+50,38,20))
            # Separate canthi, convex cornea, lid rims, philtrum and alar folds.
            ex=abs(x)-(58 if female else 59)
            ey0=ey-(2 if female else 0)+ex*(.019 if female else -.013)
            aperture=max(0,1-(ex/29)**2)
            dv=v-ey0
            sculpt+=8.2*g(58,ey,23,13)+2.6*g(58,ey+13,33,7)
            sculpt+=smooth(aperture*4)*(2.4*exp(-((dv+10*aperture)/3.1)**2)
                +1.6*exp(-((dv-8*aperture)/2.5)**2)-1.6*exp(-((dv+15*aperture)/3.5)**2))
            sculpt+=-5*g(14,nose+6,7,4)+2*g(7,lip-19,5,10)-1.7*g(0,lip-17,4,9)
            sculpt-=2.8*g(43,lip,7,6)+1.7*g(26+.45*(v-nose),nose+24,6,28)
            sculpt+=2.3*g(15,lip-7,12,5)-1.8*g(0,lip+21,28,5)
            depth=(b-f)*.5
            z=mid-(b+f)*.5+depth*c
            if c>0:
                z+=c*(sculpt+26*u*u*smooth((v-140)/47)*smooth((390-v)/44))
            z+=min(1,max(0,(160-v)/90))*(3*sin(t*9+v*.017)+1.4*sin(t*18))
            y=(ey-v)*unit
            if front: tex=atlas(cx+x*(.956 if female else .95),v+1)
            else:
                px=(mid-z)
                px=min(px,b-8)
                if v>310: px=min(px,267-(v-310)*1.32)
                tex=atlas(512+max(f+4,px),max(25,min(v,414 if not female else 403)))
            amount=smooth((v-lip+2)/11)*smooth((c-.05)/.7)
            return (np.array([x*unit,y,z*unit])+offsets['Head'],tex,mix('Head','Jaw',amount))
        grid('Portrait',len(heights),N,vert)
    limit=pi*.337
    make(-limit,limit,148,True)
    make(limit,2*pi-limit,88,False)
    # Tapered, curved hair ribbons follow the cranium in head space.
    for strand in range(420):
        a=(strand*2.399963)% (2*pi)-pi
        top=keys[0][0]+8+(strand*19%42)
        length=(35 if female else 26)+strand%17
        def lock(j,i):
            h=j/8
            v=top+length*h
            w,f,b=[np.interp(v,table[:,0],col) for col in table[:,1:].T]
            angle=a+.36*h+.12*sin(h*pi+strand)+(.5-i)*.019*(1-h*.93)
            u=sin(angle);c=cos(angle)
            d=-1.8+(3.6+strand%7)*sin(pi*h)
            z=mid-(b+f)*.5+((b-f)*.5+d)*c
            z+=min(1,max(0,(160-v)/90))*(3*sin(angle*9+v*.017)+1.4*sin(angle*18))
            point=np.array([(w+d)*u,ey-v-d*.56,z])*unit+offsets['Head']
            return point,atlas(cx+u*w*.9,max(40,v)), 'Head'
        grid('Portrait',9,1,lock)
    for s in [-1,1]:
        ball('Portrait','Head',(s*.073,-.02,0),(.016,.031,.018),20,
            lambda u,v,t:atlas((786 if female else 799)-27*cos(t),255-44*v))
        if female:ball('Metal','Head',(s*.081,-.045,.011),(.003,.003,.003))
    if female:
        ball('Rubber','Head',(0,.007,-.09),(.034,.038,.032))
        def tail(p,t,j):
            return p,atlas(968+28*sin(t),272+j*26),'Ponytail'
        surface('Portrait','Ponytail',[(.014,.016,.013),(-.004,.029,.032,-.015),(-.04,.041,.042,-.034),(-.085,.045,.046,-.044),(-.142,.039,.042,-.056),(-.189,.036,.04,-.07),(-.226,.026,.035,-.082),(-.265,.002,.005,-.094)],28,tail)
    def neck(p,t,j):
        return p,atlas(cx+sin(t)*61,439+j*9),mix('Spine','Head',clamp((p[1]+.158)/.09))
    surface('Portrait','Head',[(-.037,.058,.061,-.012),(-.077,.054,.06,-.012),(-.115,.056,.057,-.013),(-.142,.063,.063),(-.181,.093,.084)],32,neck)
def dress():
    # Body suit with eased folds, offset seams, structured collar and working belt.
    def folds(p,t,k):
        y=p[1]
        return .002*sin(6*t+y*45)+.0016*sin(10*t-y*41)+k*(.0027*cos(88*y+sin(t*4))+.002*sin(132*y+2*cos(t*3)))
    def jacket(p,t,j):
        x,y,z=p;v=(.612-y)*874+19
        c=cos(t);u=sin(t)
        z+=max(0,c)*(.015*exp(-((abs(x)-.079)/.047)**2-((y-.393)/.071)**2) if female else .006)
        d=folds(p,t,smooth((.31-y)/.14))
        xt=1286+u*(183 if y>.35 else 165)
        if c<0:xt=1158+42*sin(t*2)
        if c<0:v=316+57*sin(y*12)
        if y>.53 and c>0:xt=1286+u*min(188,108+(.61-y)*950)
        return [x+d*u,y,z+d*c],atlas(xt,max(26,min(v,507))),'Spine'
    def sample(keys,num):
        a=np.array(keys)
        ys=np.linspace(a[0,0],a[-1,0],num)
        return np.array([ys,*[np.interp(ys,a[::-1,0],col) for col in a[::-1,1:].T]]).T
    waist=.145 if female else .169
    surface('Uniform','Spine',sample([[.605,.065,.067],[.58,.115,.09],[.54,width*.98,.121],[.495,width*1.04,.134],[.417,width,.14],[.32,width*.965,.131],[.224,waist,.113],[.16,waist+.012,.118],[.128,waist,.112],[.075,waist,.11]],68),76,jacket)
    surface('Navy','Spine',[(.618,.081,.082),(.601,.094,.094),(.562,.115,.11)],32,
        lambda p,t,j:([p[0],p[1]-.059*max(0,cos(t))**4,p[2]-.013],(0,0),'Spine'))
    surface('Rubber','Spine',[(.136,waist+.008,.114),(.131,waist+.014,.124),(.086,waist+.018,.126),(.082,waist+.013,.12)])
    ball('Metal','Spine',(0,.111,.126),(.043,.024,.006))
    ball('Rubber','Spine',(0,.111,.13),(.035,.019,.004))
    surface('Navy','Spine',[(.112,waist,.109),(.068,.194,.129),(.01,.201,.13),(-.028,.188,.12),(-.069,.12,.068),(-.084,.05,.029)])
    for s,h in [(-1,'R'),(1,'L')]:
        a,b,c='UpperArm'+h,'Forearm'+h,'Hand'+h
        def sleeve(p,t,j):
            x,y,z=p;d=folds(p,t,1 if abs(y+.24)<.09 else .42)
            tex=atlas(1044+12*sin(t),161+min(200,abs(y)*510))
            w=smooth((-.206-y)/.086)
            return [x+sin(t)*d,y,z+cos(t)*d],tex,mix(a,b,w)
        surface('Uniform',a,sample([[.063,.001,.001],[.047,.052,.064],[.015,.075,.083],[-.053,.078,.081],[-.168,.067,.074],[-.199,.067,.064],[-.228,.061,.061],[-.252,.061,.062],[-.28,.067,.061],[-.33,.06,.061],[-.407,.048,.05],[-.447,.042,.045]],55),40,sleeve)
        for joint,y,w,r in [(a,-.153,.075,.082),(b,-.101,.063,.066),(b,-.189,.05,.052)]:
            mat='Rubber' if y==-.189 else 'Reflector'
            surface(mat,joint,[(y+.014,w-.002,r-.002),(y+.011,w,r),(y-.017,w-.003,r-.002)])
            if mat=='Reflector':surface('Metal',joint,[(y+.006,w+.001,r+.001),(y-.007,w,r+.001)])
        if female:surface('Cyan',a,[(.071,.001,.001),(.064,.04,.058),(.048,.069,.081),(.003,.085,.095),(-.044,.085,.093)])
        for j in range(3):
            surface("Metal" if j==1 else "Cyan",a,[(-.068-j*.012,.080-j*.001,.084),(-.080-j*.012,.079-j*.001,.083)],24)
        surface('Nitrile',c,[(.043,.032,.039),(.017,.037,.042),(-.002,.032,.037),(-.031,.032,.05),(-.064,.028,.048),(-.085,.021,.043),(-.092,.009,.033)],28)
        ball('Nitrile',c,(-s*.018,-.041,.019),(.014,.034,.023))
        for y in [.022,.029,.037]:
            surface('Nitrile',c,[(y+.002,.036,.042),(y,.038,.044),(y-.003,.036,.042)],24)
        for j in range(5):
            name='Finger'+h+str(j);tip='Tip'+h+str(j)
            def digit(p,t,k):
                x,y,z=p
                if j==4:x+=y*.42*s;z-=y*.32
                else:z+=y*(j-1.5)*.032
                return [x,y,z],(0,0),mix(name,tip,smooth((-y-.027)/.017))
            length=[.078,.085,.079,.066,.067][j]
            thick=.0135 if j==4 else .0109
            surface('Nitrile',name,[(.008,thick,thick),(-.009,thick*1.09,thick),(-.022,thick*.94,thick*.93),(-.029,thick,thick),(-.034,thick*1.07,thick),(-.038,thick*.96,thick*.96),(-.043,thick*.89,thick*.91),(-length+.017,.0097,.0098),(-length+.009,.009,.009),(-length+.003,.0065,.0065),(-length,.001,.001)],16,digit)
        thigh,shin='Thigh'+h,'Shin'+h
        def pant(p,t,j):
            x,y,z=p;d=folds(p,t,.9)
            return [x+d*sin(t),y,z+d*cos(t)],atlas(1154+sin(t*2)*38,299+sin(y*6)*63),mix(thigh,shin,smooth((-y-.361)/.13))
        surface('Uniform',thigh,sample([[.055,.085,.114],[-.043,.101,.126],[-.132,.103,.122],[-.333,.078,.092],[-.389,.077,.084],[-.427,.083,.095],[-.451,.077,.084],[-.51,.085,.09],[-.565,.082,.09],[-.692,.068,.073],[-.77,.063,.069]],56),40,pant)
        for y,m,w in [(-.207,'Reflector',.085),(-.211,'Metal',.086)]:
            hgt=.006 if m=='Metal' else .018
            surface(m,shin,[(y+hgt,w,w+.004),(y-hgt,w-.002,w+.002)])
        for y in [.101,-.176]:
            x=.166 if y>0 else .093
            surface('Rubber' if y>0 else 'Navy','Spine' if y>0 else thigh,[(y+.046,.023,.066,0,s*x),(y+.041,.034,.076,0,s*x),(y-.053,.031,.068,0,s*x),(y-.059,.021,.057,0,s*x)],16)
        foot='Foot'+h
        surface('Rubber',foot,[(.111,.069,.079),(.072,.074,.084),(.037,.071,.082),(.018,.071,.104,.021),(-.01,.077,.141,.057),(-.039,.078,.144,.058),(-.071,.08,.145,.058),(-.084,.072,.134,.057),(-.085,.002,.002,.057)])
        for j in range(4):ball('Navy',foot,(0,.02+j*.016,.097-j*.006),(.053,.004,.007),10)
def save(name):
    buf=bytearray(); views=[];acc=[];prims=[]
    def view(data):
        while len(buf)%4:buf.append(0)
        views.append(dict(buffer=0,byteOffset=len(buf),byteLength=len(data)))
        buf.extend(data);return len(views)-1
    def array(a,dtype,kind):
        a=np.array(a,dtype)
        t=dict(bufferView=view(a.tobytes()),componentType={'<f4':5126,'<u2':5123,'<u4':5125}[dtype],count=len(a),type=kind)
        if kind=='VEC3':
            t.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        acc.append(t);return len(acc)-1
    image=view((base/'reference.jpg').read_bytes())
    ib=np.repeat(np.eye(4)[None],len(joints),axis=0)
    ib[:,3,:3]=-np.array(list(offsets.values()))
    bind=array(ib,'<f4','MAT4')
    tris=0
    for i,(key,(p,uv,ids,w,f)) in enumerate(sections.items()):
        if not p:continue
        p=np.array(p);f=np.array(f);n=np.zeros_like(p)
        normal=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
        for k in range(3):np.add.at(n,f[:,k],normal)
        _,idx=np.unique(np.round(p,6),axis=0,return_inverse=True)
        idx=idx.flatten();merged=np.zeros_like(n);np.add.at(merged,idx,n);n=merged[idx]
        n/=np.maximum(1.e-12,np.linalg.norm(n,axis=1)[:,None])
        assert np.allclose(np.sum(w,axis=1),1) and np.isfinite(n).all()
        attrs=dict(POSITION=array(p,'<f4','VEC3'),NORMAL=array(n,'<f4','VEC3'),TEXCOORD_0=array(uv,'<f4','VEC2'),JOINTS_0=array(ids,'<u2','VEC4'),WEIGHTS_0=array(w,'<f4','VEC4'))
        prims.append(dict(attributes=attrs,indices=array(f.flatten(),'<u2','SCALAR'),material=i))
        tris+=len(f)
    nodes.append(dict(name=name,mesh=0,skin=0))
    doc=dict(asset=dict(version="2.0",generator="ACSA Tutor Studio 18"),scene=0,scenes=[dict(nodes=[0,len(nodes)-1])],nodes=nodes,meshes=[dict(name=name,primitives=prims)],skins=[dict(name=name+'Rig',skeleton=0,joints=list(joints.values()),inverseBindMatrices=bind)],materials=mats,images=[dict(bufferView=image,mimeType='image/jpeg')],textures=[dict(source=0)],accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(buf))])
    js=json.dumps(doc,separators=(',',':')).encode()
    js+=b' '*(-len(js)%4);buf+=b'\0'*(-len(buf)%4)
    out=struct.pack('<4sII',b'glTF',2,len(js)+len(buf)+28)+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf
    dest=base.parent/('sophia-articulada.glb' if female else 'apollo-articulado.glb')
    if "--godot" in sys.argv:
        dest=Path.cwd()/(name.lower()+".glb")
    assert all(max(face)<65536 for data in sections.values() for face in data[4])
    dest.write_bytes(out);print(name,len(joints),tris,len(out))
for female in [False,True]:
    width=.17 if female else .2
    joints={};offsets={};nodes=[];sections={};mats=[]
    setup();sculpt();dress();save("Sophia" if female else "Apollo")
