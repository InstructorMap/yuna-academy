#!/usr/bin/env python3
"""Static discovery regression: python acsa/tests/discovery-check.py."""
from pathlib import Path
from urllib.parse import urlparse
from html.parser import HTMLParser
import json, re, subprocess, sys, xml.etree.ElementTree as ET
from datetime import date
from html import unescape
root=Path(__file__).resolve().parents[1]
base='https://acsaedu.com.ar'
class Page(HTMLParser):
    def __init__(self,s):
        super().__init__();self.links=[];self.h1=0;self.canon=[];self.robots=[];self.desc=[];self.json=[];self.inside=False;self.buffer='';self.summaries=[];self.summary=None;self.answer=None;self.faq_pairs=[];self.detail=False;self.feed(s)
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='h1': self.h1+=1
        if tag=='details': self.detail=True
        if tag=='summary' and self.detail:self.summary=''
        if tag=='p' and self.detail and self.summary is not None:self.answer=''
        if tag=='link' and a.get('rel')=='canonical':self.canon.append(a.get('href'))
        if tag=='meta' and a.get('name')=='robots':self.robots.append(a.get('content'))
        if tag=='meta' and a.get('name')=='description':self.desc.append(a.get('content'))
        if tag=='a' and a.get('href'):self.links.append(a['href'])
        if tag=='script' and a.get('type')=='application/ld+json':self.inside=True;self.buffer=''
    def handle_data(self,data):
        if self.inside:self.buffer+=data
        elif self.answer is not None:self.answer+=data
        elif self.summary is not None:self.summary+=data
    def handle_endtag(self,tag):
        if tag=='script' and self.inside:self.json.append(json.loads(self.buffer));self.inside=False
        if tag=='details' and self.detail:
            if self.summary is not None and self.answer is not None:
                self.faq_pairs.append((self.summary.strip(),self.answer.strip()))
            self.summary=None;self.answer=None;self.detail=False
def filefor(url):
    p=urlparse(url).path.lstrip('/')
    return root/(p+'index.html' if not p or p.endswith('/') else p)
urls=[n.text for n in ET.parse(root/'sitemap.xml').findall('.//{*}loc')]
assert len(urls)==len(set(urls))>=38
assert not any(u.startswith(base+'/regisa/') for u in urls)
for path,suffix in [('regisa/index.html',''),('regisa/reglamento.html','reglamento.html')]:
    legacy=Page((root/path).read_text())
    assert legacy.canon==['https://regisa.com.ar/'+suffix]
    assert any('noindex' in r for r in legacy.robots)
assert all(u.startswith(base+'/') for u in urls)
for u in ('/investigacion.html','/editorial/index.html','/editorial/piloto.html'):
    assert base+u in urls,u
for n in ET.parse(root/'sitemap.xml').findall('.//{*}lastmod'):
    assert date.fromisoformat(n.text)<=date.today(),n.text
snapshot=json.loads((root/'scripts/discovery-catalog.json').read_text())
meta=json.loads((root/'scripts/discovery-catalog-meta.json').read_text())
expected_names={meta['course_paths'][c['id']]:c for c in snapshot}
assert len(snapshot)==len(expected_names)==16
aliases=['ACSA','ACSAedu','ACSA EDU','ACSA Argentina']
site_aliases=['ACSA','Academia de Ciencias de la Salud','ACSA EDU','ACSA Argentina']
website_count=0
faq_count=0
faq_pages=0
org_count=0
assert len([u for u in urls if '/formaciones/' in u and u.endswith('.html')])==16
for u in urls:
    f=filefor(u)
    assert f.is_file(),u
    s=f.read_text();p=Page(s)
    assert p.h1==1,(u,p.h1)
    expected_site='REGISA' if u.startswith(base+'/regisa/') else 'ACSAedu'
    assert re.findall(r'<meta property="og:site_name" content="([^"]+)">',s)==[expected_site],(u,expected_site)
    assert p.canon==[u],(u,p.canon)
    assert len(p.desc)==1 and p.desc[0],u
    assert not any('noindex' in r for r in p.robots),u
    for j in p.json:
        for item in j.get('@graph',[]):
            if item.get('@id')==base+'/#acsa':
                assert item.get('alternateName')==aliases,(u,item.get('alternateName'))
                org_count+=1
            if item.get('@type')=='WebSite' and item.get('url')==base+'/':
                assert u==base+'/' and item.get('name')=='ACSAedu' and item.get('alternateName')==site_aliases,(u,item)
                website_count+=1
            if item.get('@type')=='FAQPage':
                faq_pages+=1
                expected=[(q['name'],q['acceptedAnswer']['text']) for q in item['mainEntity']]
                assert expected==p.faq_pairs,(u,expected,p.faq_pairs)
                faq_count+=len(expected)
    if '/formaciones/' in u and u.endswith('.html'):
        c=expected_names[str(f.relative_to(root))]
        temario=re.search(r'<h2>Temario publicado</h2><ol class="disc-list">(.*?)</ol>',s)
        assert temario,u
        assert [unescape(t) for t in re.findall(r'<li>(.*?)</li>',temario[1])]==[m['title'] for m in c['modules']],u
        assert f'<span>{c["units"]} módulos</span>' in s,u
        assert 'application/ld+json' in s and 'Temario publicado' in s and 'aranceles.html?course=' in s,u
        assert any(any(x.get('@type')=='Course' for x in j.get('@graph',[])) for j in p.json)
        assert 'course-mobile-actions' in s and 'id="como-inscribirme"' in s and 'https://wa.me/5492213642475?text=' in s,u
    if any(x in u for x in ('/formaciones/','/conocimiento/','/beneficios.html','/ecosistema.html','/instituciones.html','/acerca.html','/recursos-de-difusion.html')):
        for l in p.links:
            if l.startswith('/') and not l.startswith('//'):
                assert filefor(l).exists(),(u,l)
for p in ['alumno.html','administracion.html','pagos.html','biblioteca.html','aranceles.html','mentores.html','centro-simulacion.html','partners/index.html','editorial/biblioteca.html','mis-pagos.html']:
    assert base+'/'+p not in urls,p
    assert any('noindex' in r for r in Page((root/p).read_text()).robots),p
assert (root/'robots.txt').read_text().strip().endswith(base+'/sitemap.xml')
assert len(ET.parse(root/'feed.xml').findall('.//item'))==7
assert 'No emite matrículas oficiales' in (root/'llms.txt').read_text()
for slug in ('cursos-online-virtuales','primeros-auxilios-online'):
    url=base+'/conocimiento/'+slug+'.html'
    assert url in urls,url
    page=Page(filefor(url).read_text())
    assert any(any(x.get('@type')=='FAQPage' for x in j.get('@graph',[])) for j in page.json)
    assert '/conocimiento/'+slug+'.html' in (root/'index.html').read_text()
    assert url in (root/'llms.txt').read_text()
home=(root/'index.html').read_text()
assert len(Page(home).faq_pairs)==18
assert website_count==1
assert '<title>ACSAedu | ACSA – Academia de Ciencias de la Salud</title>' in home
assert any(q=='¿Qué es ACSAedu y es lo mismo que ACSA?' for q,a in Page(home).faq_pairs)
assert 'teoría 100% asincrónica' in (root/'llms.txt').read_text()
for path in ('/acerca.html','/recursos-de-difusion.html','/conocimiento/checklist-elegir-curso.html','/conocimiento/comparador-cursos.html'):
    assert base+path in urls
    assert base+path in (root/'llms.txt').read_text()
    assert path in (root/'index.html').read_text()
    assert re.search(r'metrics\.js\?v=(?:5|6|7)"',filefor(base+path).read_text())
for name in ('elegir-curso','paramedico-online','primeros-auxilios'):
    assert (root/'assets/difusion'/f'{name}.jpg').stat().st_size>10000
    assert '/assets/difusion/'+name+'.jpg' in (root/'recursos-de-difusion.html').read_text()
assert 'Autoría institucional:' in (root/'conocimiento/checklist-elegir-curso.html').read_text()
for p in ('conocimiento/estudiar-con-guardias.html','conocimiento/certificacion-privada.html','conocimiento/simulacion-clinica-aprendizaje.html'):
    assert len(Page((root/p).read_text()).faq_pairs)>=3,p
# V9: non-brand search intent, unique educational path and verified differentiators.
hub=(root/'formaciones/index.html').read_text()
assert 'id="rutas-emergencias"' in hub and 'id="diferenciales-acsa"' in hub
assert '/formaciones/#diferenciales-acsa' in home
sections=set()
for path in expected_names:
    page=(root/path).read_text()
    context=re.search(r'<section class="disc-section" id="orientacion-formativa">(.*?)</section>',page,re.S)
    assert context and len(context[1])>300,path
    sections.add(context[1])
    assert len(re.findall(r'href="/(?:(?:formaciones|conocimiento)/|instituciones\.html)',context[1]))>=2,path
assert len(sections)==16
for course in ('paramedico','rcp','instructor','pru','trauma','roe','sva','tecc'):
    target='/'+meta['course_paths'][course]
    assert target in hub and '/ecosistema.html' in (root/meta['course_paths'][course]).read_text()
media=(root/'recursos-de-difusion.html').read_text()
assert 'música instrumental original' in media and 'sin sonido' not in media
for name in ('paramedico','rcp-dea','elegir-formacion'):
    file=root/'assets/difusion/videos'/f'{name}.mp4'
    assert file.stat().st_size>100000 and b'ftyp' in file.read_bytes()[:32],name
    assert '/assets/difusion/videos/'+name+'.mp4?v=2' in media,name
assert faq_count>=135 and faq_pages>=26 and org_count>=30,(faq_count,faq_pages,org_count)
assert '/investigacion.html' in (root/'acerca.html').read_text()
llms=(root/'llms.txt').read_text()
for u in ('/investigacion.html','/editorial/index.html','/editorial/piloto.html'):
    assert base+u in llms,u
assert 'ACSAedu' in llms
subprocess.run([sys.executable,str(root/'scripts/build-discovery.py'),'--check'],check=True)
print(f'PASS — {len(urls)} canonical public URLs, {len(snapshot)} Course pages, {faq_count} aligned FAQ answers on {faq_pages} pages, {org_count} consistent organization nodes, 7 RSS items, public internal links, private views noindex, valid JSON-LD.')
