from pathlib import Path
import json, html, sys, io
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, Color, white
from reportlab.lib.utils import ImageReader
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from PIL import Image
p=Path(__file__).resolve().parents[1]/'pilot'
a=p/'assets'; m=p/'materiales'; d=json.loads((m/'contenido.json').read_text())
navy=HexColor('#0B1D35'); gold=HexColor('#C5A059'); blue=HexColor('#176B87'); bg=HexColor('#F4F6F8'); ink=HexColor('#172B43'); grey=HexColor('#536474'); line=HexColor('#D9E3EC')
fonts=Path('/usr/share/fonts/truetype/dejavu');pdfmetrics.registerFont(TTFont('D',str(fonts/'DejaVuSans.ttf')));pdfmetrics.registerFont(TTFont('DB',str(fonts/'DejaVuSans-Bold.ttf')))
checks=[]
def rect(c,x,y,w,h,color,r=0):
 c.setFillColor(color);c.roundRect(x,y,w,h,r,stroke=0,fill=1) if r else c.rect(x,y,w,h,stroke=0,fill=1)
def para(c,t,x,y,width,size=11,leading=None,color=ink,bold=False):
 s=ParagraphStyle('x',fontName='DB' if bold else 'D',fontSize=size,leading=leading or size*1.45,textColor=color,spaceAfter=0)
 q=Paragraph(html.escape(t).replace('\n','<br/>'),s);_,h=q.wrap(width,1000);q.drawOn(c,x,y-h);return y-h
def image(c,f,x,y,w,h,inside=False):
 try:
  im=Image.open(a/f).convert('RGBA'); iw,ih=im.size
  ratio=min(w/iw,h/ih) if inside else max(w/iw,h/ih)
  rw,rh=iw*ratio,ih*ratio
  c.saveState()
  path=c.beginPath();path.rect(x,y,w,h);c.clipPath(path,stroke=0,fill=0)
  
  if f.endswith('.webp'):
   packed=io.BytesIO(); im.convert('RGB').save(packed,format='JPEG',quality=89,optimize=True); packed.seek(0); reader=ImageReader(packed)
  else: reader=ImageReader(im)
  c.drawImage(reader,x+(w-rw)/2,y+(h-rh)/2,rw,rh,mask='auto')
  c.restoreState()
 except Exception as e: raise RuntimeError(f'{f}: {e}')
def logo(c,x,y,w): image(c,'acsa-logo.png',x,y,w,w*528/2720,True)
def header(c,page,section):
 rect(c,0,0,612,792,white);rect(c,0,780,612,12,navy);logo(c,38,725,210)
 para(c,section,300,753,274,9,12,grey,True)
 c.setStrokeColor(line);c.line(38,717,574,717)
 c.setStrokeColor(line);c.line(38,44,574,44)
 para(c,'ACSA Editorial · Versión piloto 0.1 · Revisión académica pendiente',38,35,480,8,11,grey)
 para(c,str(page),550,35,24,9,11,blue,True)
def source(c,id,y=65):
 src=next(x for x in d['fuentes'] if x['id']==id)
 return para(c,'Referencia marco: '+src['autor']+' · '+src['titulo']+'. Ver bibliografía.',38,y,536,8,10,grey)
def assert_min(y,name,limit=80):
 checks.append((name,round(y,2),limit))
 if y<limit:raise ValueError(f'Overflow {name}: {y} < {limit}')
out=m/'ACSA_Manual_Capitulo_Piloto.pdf';c=canvas.Canvas(str(out),pagesize=(612,792));c.setTitle('ACSA Editorial | Manual piloto')
rect(c,0,0,612,792,navy);rect(c,0,680,612,112,white);logo(c,43,704,320);rect(c,43,656,70,5,gold)
y=para(c,'MANUAL INTEGRAL DE ATENCIÓN PREHOSPITALARIA',43,632,530,34,40,white,True)
y=para(c,'Capítulo piloto · Razonamiento clínico y evaluación inicial',43,y-18,511,17,23,gold,True)
image(c,'tutores-dialogo.webp',43,160,526,275)
rect(c,43,160,526,37,navy)
para(c,'Apollo y Sophia · Tutores de aprendizaje',56,186,490,13,17,white,True)
para(c,'EDICIÓN PILOTO · DICIEMBRE 2026',43,143,525,12,16,gold,True)
para(c,'Material formativo de muestra. No es un protocolo asistencial, no acredita competencias y requiere revisión académica antes de publicarse.',43,116,526,10,15,white)
c.showPage()
header(c,2,'ACSA EDITORIAL / ESTRUCTURA')
y=para(c,'Recorrido de formación',38,693,536,28,34,navy,True)
y=para(c,'Índice académico propuesto · colección completa (objetivo)',38,y-10,536,12,17,grey)-17
for num,title in d['indice']:
 rect(c,38,y-26,536,28,bg if int(num)%2 else white,5)
 para(c,num.zfill(2),48,y-5,35,11,15,blue,True)
 end=para(c,title,90,y-5,478,10.5,14,ink)
 y-=31
assert_min(y,'Índice',80);c.showPage()
for i,s in enumerate(d['secciones'],3):
 header(c,i,s['sub'].upper())
 y=para(c,s['titulo'],38,693,536,27,32,navy,True)
 img_h=186;tutor=s['tutor'];top=y-12
 rect(c,38,top-img_h,536,img_h,HexColor('#E9F1F7') if tutor=='Apollo' else HexColor('#F5EFE3'),8)
 image(c,s['img'],38,top-img_h,279,img_h)
 image(c,tutor.lower()+'.webp',333,top-67,70,52)
 q=para(c,tutor,414,top-20,151,13,17,blue if tutor=='Apollo' else HexColor('#83672E'),True)
 q=para(c,'Pregunta para razonar',414,q-4,151,9,12,grey)
 q=para(c,s['pregunta'],333,top-81,227,12,17,ink,True)
 assert_min(q,'Caja visual '+s['titulo'],top-img_h+8)
 y-=12+img_h+11
 if s['img'].startswith('anatomia'): y=para(c,'Ilustración conceptual; detalle anatómico sujeto a revisión.',38,y,536,8,11,grey)-8
 for t in s['parrafos']:
  y=para(c,t,38,y,536,11.2,16.4,ink)-14
 y=para(c,'PRÁCTICA GUIADA',38,y,536,10,13,blue,True)-4
 y=para(c,s['practica'],38,y,536,10,14,ink)
 assert_min(y,s['titulo'],84);source(c,s['fuente']);c.showPage()
header(c,10,'CASO SIMULADO / DANIEL')
y=para(c,d['caso']['titulo'],38,693,536,28,34,navy,True)
image(c,'tutoria-alumno.webp',38,y-170,536,155);y-=184
y=para(c,d['caso']['situacion'],38,y,536,12,17,ink)-15
for i,q in enumerate(d['caso']['preguntas'],1):
 y=para(c,str(i)+'. '+q,38,y,536,11,16,ink,True)-10
rect(c,38,y-125,536,125,bg,9);q=para(c,'DEVOLUCIÓN DE APOLLO Y SOPHIA',50,y-12,512,10,14,blue,True)
q=para(c,d['caso']['devolucion'],50,q-7,512,10.5,15,ink);assert_min(q,'Caso devolución',90);c.showPage()
for start,n in [(0,11),(5,12)]:
 header(c,n,'ACSA CHALLENGE / AUTOEVALUACIÓN')
 y=para(c,'Poné a prueba tu razonamiento',38,693,536,25,32,navy,True)
 y=para(c,'Elegí una respuesta. La clave y explicación aparecen en la versión interactiva; no es una certificación.',38,y-9,536,10,15,grey)-13
 for i,z in enumerate(d['quiz'][start:start+5],start+1):
  y=para(c,f'{i}. '+z['q'],38,y,536,11,15,ink,True)-5
  for k,v in enumerate(z['opts']):
   y=para(c,chr(65+k)+'. '+v,51,y,520,10.3,14,grey)-2
  y-=13
 assert_min(y,'Quiz '+str(n),80);c.showPage()
header(c,13,'BIBLIOGRAFÍA / CONTROL EDITORIAL')
y=para(c,'Fuentes y revisión',38,693,536,28,34,navy,True)-14
for f in d['fuentes']:
 y=para(c,f['autor']+' · '+f['titulo'],38,y,536,12,17,ink,True)-6
 y=para(c,f['nota'],38,y,536,10.8,15,grey)-4
 y=para(c,f['url'],38,y,536,9.5,13,blue)-18
y=para(c,'Estado de publicación',38,y-7,536,17,23,navy,True)-10
for x in ['Texto original ACSA preparado como material piloto; no reproduce el ebook de referencia.','Imágenes conceptuales generadas para identidad y enseñanza: no constituyen pruebas de técnica, anatomía exacta ni equipos específicos.','Dirección académica: revisar indicaciones, pertinencia y exactitud clínica antes de publicar o impartir. Contrastar con protocolos locales y alcance profesional.','Control editorial: versión 0.1.0 · 17/12/2026. Los casos son ficticios. La aprobación docente y la liberación comercial están pendientes.']:
 y=para(c,'• '+x,38,y,536,10.6,15,ink)-8
assert_min(y,'Fuentes',80);c.showPage();c.save()
# mobile PDF, 10 pages
pout=m/'ACSA_Pocket_10_fichas_piloto.pdf';c=canvas.Canvas(str(pout),pagesize=(360,640));c.setTitle('ACSA Pocket | 10 fichas piloto')
for z in d['fichas']:
 rect(c,0,0,360,640,bg);rect(c,0,500,360,140,navy);rect(c,0,500,360,5,gold)
 para(c,'ACSA POCKET · '+z['id'],20,620,320,10,14,gold,True)
 y=para(c,z['titulo'],20,591,320,23,28,white,True)
 y=para(c,z['idea'],20,min(y-8,548),320,10,14,white)
 image(c,z['img'],20,330,320,157)
 if z['img']=='monitor-pulsioximetro.webp': para(c,'Imagen conceptual de equipamiento',21,325,318,8,11,grey)
 y=310
 for item in z['items']:
  rect(c,20,y-14,5,8,blue,2)
  y=para(c,item,36,y,302,12.4,17,ink)-12
 rect(c,20,y-70,320,70,HexColor('#E3EAF2'),10)
 q=para(c,'PREGUNTA DEL TUTOR',31,y-11,298,10,13,blue,True)
 q=para(c,z['pregunta'],31,q-4,298,12,16,ink)
 assert_min(q,'Ficha '+z['id'],54)
 rect(c,0,0,360,45,navy);para(c,'Piloto formativo · No es protocolo asistencial',20,31,320,8.7,12,white,True)
 para(c,'Fuente: '+z['fuente']+' · Revisión académica pendiente',20,17,320,8,11,white)
 c.showPage()
c.save();print('Generated',out,pout,'\nChecks',checks)
