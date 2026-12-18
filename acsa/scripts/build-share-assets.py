#!/usr/bin/env python3
"""Build share-ready original ACSA cards from existing authorized ACSA illustrations and logo."""
from PIL import Image,ImageOps,ImageDraw,ImageFont
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/difusion'
OUT.mkdir(parents=True,exist_ok=True)
W,H=1080,1350
BOLD='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
REG='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
navy='#071e34'; gold='#e8c37d'; white='#f7f9fc'; light='#dce6f1'
CARDS=[
 ('paramedico-online','assets/courses/paramedico.webp','FORMACIÓN PREHOSPITALARIA','Estudiá salud sin dejar\ntu trabajo','Paramédico Profesional · teoría 100% asincrónica.\nConsultá los requisitos de práctica supervisada.'),
 ('primeros-auxilios','assets/courses/rcp.webp','CAPACITACIÓN EN EMERGENCIAS','Primeros auxilios,\nRCP y DEA','Compará las opciones de formación.\nConsultá la modalidad y las prácticas.'),
 ('elegir-curso','editorial/assets/coleccion-editorial.webp','ORIENTACIÓN ACADÉMICA','¿Cómo elegir un\ncurso de salud?','7 preguntas antes de inscribirte.\nGuía de acceso público de ACSA.'),
]
def drawlines(draw,xy,text,font,fill,linegap,maxw):
 x,y=xy
 for line in text.split('\n'):
  f=font
  while draw.textlength(line,font=f)>maxw:
   f=ImageFont.truetype(f.path,f.size-1)
  draw.text((x,y),line,font=f,fill=fill,anchor='lt')
  y+=f.size+linegap
 return y
logo=Image.open(ROOT/'editorial/assets/acsa-logo.png').convert('RGBA')
logo.thumbnail((800,135),Image.Resampling.LANCZOS)
for name,photo,kicker,title,sub in CARDS:
 im=Image.new('RGB',(W,H),navy)
 d=ImageDraw.Draw(im)
 d.rectangle((0,0,W,170),fill='white')
 im.paste(logo,(52,(170-logo.height)//2),logo)
 d.rectangle((0,170,W,180),fill=gold)
 pic=ImageOps.fit(Image.open(ROOT/photo).convert('RGB'),(W,650),method=Image.Resampling.LANCZOS,centering=(.5,.48))
 im.paste(pic,(0,180))
 d=ImageDraw.Draw(im)
 d.rectangle((0,830,W,840),fill=gold)
 d.text((54,871),kicker,font=ImageFont.truetype(BOLD,26),fill=gold,anchor='lt')
 y=drawlines(d,(52,921),title,ImageFont.truetype(BOLD,64),white,7,976)
 drawlines(d,(54,y+15),sub,ImageFont.truetype(REG,28),light,12,975)
 d.line((54,1250,1026,1250),fill='#557187',width=2)
 d.text((54,1274),'acsaedu.com.ar',font=ImageFont.truetype(BOLD,30),fill=white,anchor='lt')
 d.text((1026,1280),'Imagen ilustrativa · capacitación privada',font=ImageFont.truetype(REG,19),fill=light,anchor='rt')
 im.save(OUT/(name+'.jpg'),quality=85,optimize=True,progressive=True)
 print(name,im.size,(OUT/(name+'.jpg')).stat().st_size)
