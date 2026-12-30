"""Run from repository root after reviewing perfiles.json."""
import json,re,unicodedata
from pathlib import Path
from urllib.parse import quote
from html import escape
root=Path('regisa')
base='https://regisa.com.ar'
profiles=json.loads(Path('regisa-tools/perfiles.json').read_text())
areas='administracion criminalistica deportes educacion oficios salud-emergencias proteccion-civil tecnologia'.split()
labels=sorted({a for t,a,e in profiles.values()})
assert len(labels)==8 and len(profiles)==128
def slug(t):
 return re.sub('[^a-z0-9]+','-',unicodedata.normalize('NFKD',t.split(' ·')[0]).encode('ascii','ignore').decode().lower()).strip('-')
paths={k:'/perfil-'+slug(t)+'.html' for k,(t,a,e) in profiles.items()}
assert len(set(paths.values()))==len(paths)
links={a:'' for a in labels}
for k,(title,area,example) in profiles.items():
 i=labels.index(area)
 path=paths[k]
 url=base+path
 t=escape(title)
 links[area]+=f'<li><a href="{path}">{t}</a></li>'
 parent='/disciplina-'+areas[i]+'.html'
 apply='/?perfil='+quote(k)+'#certificarme'
 wa='https://wa.me/5492213642475?text='+quote('Hola REGISA, quisiera consultar los requisitos de '+title+' '+url)
 desc=escape(f'{title} en REGISA. Cómo presentar tu formación y experiencia en {area.lower()}, solicitar admisión y verificar el alcance de la certificación privada.')
 schema=json.dumps({'@context':'https://schema.org','@type':'WebPage','name':title,'description':desc,'url':url,'inLanguage':'es-AR','isPartOf':{'@type':'WebPage','name':area,'url':base+parent}},ensure_ascii=False)
 related=''.join(f'<li><a href="{paths[j]}">{escape(n)}</a></li>' for j,(n,a,x) in profiles.items() if a==area and j!=k)
 page=f"""<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{t} | Certificación privada · REGISA</title><meta name="description" content="{desc}"><link rel="canonical" href="{url}">
<meta property="og:title" content="{t} · REGISA"><meta property="og:description" content="{desc}"><meta property="og:type" content="website"><meta property="og:url" content="{url}"><meta property="og:image" content="{base}/assets/discipline-{i}.webp">
<script type="application/ld+json">{schema}</script>
<link rel="stylesheet" href="/assets/profile.css"><link rel="stylesheet" href="/assets/iris-guide.css?v=1"><script defer src="/assets/iris-arm.js?v=1"></script><script type="module" src="/assets/iris-guide.mjs?v=3"></script><script type="module" src="/assets/profile-events.mjs"></script></head>
<body data-profile="{t}"><main><nav><a href="/">REGISA</a> / <a href="{parent}">{area}</a></nav>
<header><img src="/assets/discipline-{i}.webp" alt=""><small>PERFIL DE COMPETENCIAS</small><h1>{t}</h1>
<p>Admisión documental gratuita para una evaluación privada de competencias en Argentina.</p>
<a id="apply-profile" href="{apply}">Solicitar admisión →</a> <a href="{wa}" rel="noreferrer" id="consult-profile">Consultar por WhatsApp</a></header>
<section><h2>Cómo presentar tu experiencia</h2><p>Para el perfil de {t}, un ejemplo de experiencia relevante es <strong>{escape(example)}</strong>. Describí dónde lo hiciste, qué responsabilidad asumiste y cómo se verificó el resultado. Si fue una práctica supervisada, indicalo.</p>
<p>Es un ejemplo orientativo. No constituye una consigna de examen ni un requisito obligatorio.</p>
<h2>¿Qué documentación preparo?</h2><p>Tené a mano el nombre de la institución, certificados de formación y, si corresponde, una <a href="/modelo-constancia-laboral.html">constancia de experiencia</a> con tareas y fechas. Presentá solo lo solicitado en tu cuenta, sin datos de pacientes, clientes ni terceros.</p>
<h2>¿Qué pasa después de la admisión?</h2><p>REGISA revisa los antecedentes. Consultá la disponibilidad de evaluación y los aranceles vigentes en el <a href="/#disciplinas">catálogo</a>. La admisión no garantiza una certificación.</p>
<h2>¿Qué alcance tiene?</h2><p>Es una certificación privada. No reemplaza título oficial, matrícula obligatoria, habilitación profesional ni autorización para ejercer actividades reguladas. <a href="/reglamento.html">Leer el reglamento</a>.</p>
<details><summary>Otros perfiles de {area}</summary><ul>{related}</ul></details>
<p><a id="share-profile" href="https://wa.me/?text={quote(title+' · REGISA '+url)}" rel="noreferrer">Compartir esta ficha</a> · <a href="/#verificar">Verificar credencial</a></p></section></main></body></html>"""
 (root/path[1:]).write_text(page)
for i,a in enumerate(labels):
 f=root/f'disciplina-{areas[i]}.html'
 s=re.sub('<!--profiles-->.*?<!--endprofiles-->','',f.read_text(),flags=re.S)
 assert '</article>' in s
 f.write_text(s.replace('</article>',f'<!--profiles--><h2>Perfiles de {a}</h2><ul>{links[a]}</ul><!--endprofiles--></article>',1))
f=root/'sitemap.xml'
s=re.sub(r'<url><loc>https://regisa.com.ar/perfil-[^<]+</loc></url>\n?','',f.read_text())
f.write_text(s.replace('</urlset>',''.join(f'<url><loc>{base}{p}</loc></url>\n' for p in paths.values())+'</urlset>'))
f=root/'assets/profile-paths.mjs'
f.write_text('export default '+json.dumps(paths,indent=1)+';\n')
