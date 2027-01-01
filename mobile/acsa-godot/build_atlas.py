"""Build an offline ACSA atlas in metres. See ANATOMIA.md for attribution."""
from pathlib import Path
from collections import defaultdict
import hashlib, os, re, struct, zipfile, subprocess
import numpy as np
import fast_simplification as fs

URL='https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/'
CACHE=Path(os.environ.get('BP_CACHE',Path.home()/'.cache/acsa-bp'))
CACHE.mkdir(parents=True,exist_ok=True)
def source(name,expected):
    path=CACHE/name
    if not path.exists():
        subprocess.run(['curl','-fsSL','--retry','3','--max-time','600',URL+name,'-o',str(path)],check=True)
    if hashlib.sha256(path.read_bytes()).hexdigest()!=expected:
        raise ValueError('Revisar versión y licencia de '+name)
    return path

def table(file):
    d=defaultdict(set)
    for line in file.read_text().splitlines()[1:]:
        _,name,key=line.split('\t')
        d[name].add(key)
    return d

i=table(source('isa_element_parts.txt','a3de74423f943b0d724ae8f59b3a817f87c423a544f8db98113b1980817cbeaf'))
p=table(source('partof_element_parts.txt','3f5f6df1028eb122b30de77c711597b6bb8e5541658e5985859fd228adbf88ea'))
z=zipfile.ZipFile(source('isa_BP3D_4.0_obj_99.zip','ac7d9ab0b3d75b4c75445f0f39e3782f309bbb321d2191f449773107ae504793'))
files={Path(f).stem:f for f in z.namelist() if f.endswith('.obj')}
used=set()
groups=[]
art=i['segment of arterial tree organ']
vein=i['segment of venous tree organ']
def part(layer,name,c,keys,role=''):
    keys=keys-used
    if not keys: return
    used.update(keys)
    groups.append((layer,name,c,keys,role))

iv='e9d2ad'
bones=i['bone organ']|(p['rib cage']-i['costal cartilage'])
for name,keys in [
 ('Cráneo',p['skull']|i['mandible']),('Columna vertebral',i['vertebra']|p['vertebral column']),
 ('Costillas',i['rib']),('Esternón',p['rib cage']),('Pelvis ósea',p['bony pelvis']),
 ('Cintura escapular',i['clavicle']|i['scapula']),('Húmero',i['humerus']),('Radio',i['radius']),
 ('Cúbito',i['ulna']),('Manos',p['left hand']|p['right hand']),('Fémur',i['femur']),
 ('Rótula',i['patella']),('Tibia',i['tibia']),('Peroné',i['fibula']),
 ('Pies',p['left foot']|p['right foot']),('Otros huesos',bones)]:
    part('bone',name,iv,keys&bones)
part('bone','Cartílago costal','93c7c8',i['costal cartilage'])
part('bone','Discos y tejidos de la columna','acbec8',p['vertebral column']-art-vein-i['muscle organ'])
part('tissue','Tracto iliotibial · fascia lata','f3e1bd',i['zone of fascia lata'])
part('tissue','Tendones seleccionados','ecdab9',i['tendon'])
part('tissue','Piel · ventana parcial de muslo izquierdo','d49a76',i['skin'],'patch')
muscles=i['muscle organ']|i['zone of muscle organ']|set().union(*(v for k,v in i.items() if re.search('head of biceps |head of triceps |head of gastrocnemius|part of pectoralis major|part of trapezius|head of biceps femoris',k)))
def match(pattern):
    return set().union(*(v for k,v in i.items() if re.search(pattern,k)))
part('organ','Diafragma','b96759',i['diaphragm'])
for num,(name,keys) in enumerate([
 ('Deltoides',match('part of deltoid')),('Pectoral mayor',match('part of pectoralis major')),
 ('Bíceps braquial',match('head of biceps brachii')),('Cuádriceps',match('rectus femoris|vastus ')),
 ('Sartorio',i['sartorius']),('Glúteos',match('gluteus ')),('Gemelos',match('gastrocnemius')),
 ('Trapecio',match('part of trapezius')),('Intercostales',match('intercostal muscle')),('Pared abdominal',match('oblique|abdominis|muscle of abdomen')),
 ('Musculatura de cabeza',i['muscle of head']),('Musculatura cervical',i['muscle of neck']),
 ('Miembros superiores',i['muscle of upper limb']),('Miembros inferiores',i['muscle of lower limb']),
 ('Músculos vertebrales',i['muscle of vertebral column']),('Otros músculos',muscles)]):
    part('muscle',name,['c45a49','a93c39','d77960','b84e41'][num%4],keys&muscles)
part('organ','Encéfalo','d89688',p['brain']-i['region of ventricular system of brain'])
part('organ','Corazón · paredes y válvulas','ad303c',i['region of wall of heart']|{k for k in p['heart']-art-vein if not any(k in v for n,v in i.items() if n.startswith('cavity of'))},'heart')
part('organ','Tráquea','9cd3cf',i['trachea'])
for side,label in [('right','derecho'),('left','izquierdo')]:
    part('organ','Árbol bronquial '+label,'efdfb6',p[side+' lung']&i['segment of bronchial tree'],side)
part('organ','Bronquios','efdfb6',i['segment of bronchial tree'])
for n,label,c in [('esophagus','Esófago','cc8377'),('liver','Hígado','874039'),('gallbladder','Vesícula biliar','809c56'),
 ('stomach','Estómago','e09176'),('spleen','Bazo','963656'),('pancreas','Páncreas','e8b572'),
 ('small intestine','Intestino delgado','de9875'),('large intestine','Intestino grueso','bf7062'),
 ('kidney','Riñones','983c43'),('ureter','Uréteres','dfbe87'),('urinary bladder','Vejiga','d88e65')]:
    part('organ',label,c,(p[n]|i[n])-art-vein)
for types,c,names in [(art,'ee4543',[('Aorta',p['aorta']),('Carótidas comunes',i['common carotid artery']),
 ('Arterias femorales',i['femoral artery']),('Arterias braquiales',i['brachial artery']),
 ('Arterias radiales',i['radial artery']),('Arterias pulmonares',i['pulmonary artery']|i['pulmonary trunk']),
 ('Ramas arteriales',art)]),(vein,'368ad9',[('Venas cavas',i['inferior vena cava']|i['superior vena cava']),
 ('Yugulares internas',i['internal jugular vein']),('Venas femorales',i['femoral vein']),
 ('Venas pulmonares',i['pulmonary vein']),('Ramas venosas',vein)])]:
    for name,ids in names:
        part('vessel',name,c,ids&types)

def read(key,layer,role):
    raw=z.read(files[key])
    # Official OBJ format with indexed triangles and one normal per vertex.
    verts=raw.split(b'\nv ',1)[1].split(b'\nvn ',1)[0]
    v=np.fromstring(verts.replace(b'\nv ',b' '),sep=' ').reshape(-1,3)
    faces=raw.split(b'\nf ',1)[1]
    f=np.fromstring(re.sub(rb'//\d+',b'',faces.replace(b'\nf ',b' ')),dtype=np.int32,sep=' ').reshape(-1,3)-1
    assert f.min()>=0 and f.max()<len(v)
    if role=='patch':
        # Only retain an anterior band of the left thigh.
        x,y,h=v[f].mean(1).T
        f=f[(x>12)&(x<180)&(y<-80)&(h>570)&(h<705)]
        keep,idx=np.unique(f.ravel(),return_inverse=True)
        return v[keep],idx.reshape(-1,3)
    ratio={'bone':.23,'muscle':.083,'organ':.21,'vessel':.20,'tissue':.33}[layer]
    target=max(120,int(len(f)*ratio))
    if target<len(f):
        v,f=fs.simplify(v,f,target_count=target,agg=5)
    return v,f

out=Path('anatomy.bin')
total=0
with out.with_suffix('.tmp').open('wb') as dest:
    dest.write(b'AC19'+struct.pack('<I',len(groups)))
    for layer,name,color,ids,role in groups:
        vs=[];ts=[];n=0
        for key in sorted(ids):
            v,f=read(key,layer,role)
            vs.append(v);ts.append(f+n);n+=len(v)
        v=(np.vstack(vs)-[0,-95,780])*[.001,-.001,-.001]
        f=np.vstack(ts)
        assert np.isfinite(v).all() and len(f) and f.min()>=0 and f.max()<len(v)
        a,b,c=v[f].transpose(1,0,2)
        normal=np.cross(b-a,c-a)
        normals=np.zeros_like(v)
        for j in range(3):np.add.at(normals,f[:,j],normal)
        normals/=np.maximum(np.linalg.norm(normals,axis=1)[:,None],1.e-12)
        center=(v.min(0)+v.max(0))*.5
        info='|'.join([layer,name,color,role,str(len(ids))]).encode()
        dest.write(struct.pack('<III3f',len(info),len(v),len(f),*center))
        dest.write(info)
        dest.write((v-center).astype('<f4').tobytes())
        dest.write(normals.astype('<f4').tobytes())
        dest.write(f[:,::-1].astype('<i4').tobytes())
        total+=len(f)
        print(layer,name,len(ids),len(f),flush=True)
out.with_suffix('.tmp').replace(out)
print('AC19',len(groups),'groups',len(used),'source elements',total,'triangles',out.stat().st_size,'bytes')
