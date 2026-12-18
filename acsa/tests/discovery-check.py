#!/usr/bin/env python3
"""Static discovery regression: python acsa/tests/discovery-check.py."""
from pathlib import Path
from urllib.parse import urlparse
from html.parser import HTMLParser
import json, xml.etree.ElementTree as ET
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
assert len(urls)==len(set(urls))==37
assert len([u for u in urls if '/formaciones/' in u and u.endswith('.html')])==16
for u in urls:
    f=filefor(u)
    assert f.is_file(),u
    s=f.read_text();p=Page(s)
    assert p.h1==1,(u,p.h1)
    assert p.canon==[u],(u,p.canon)
    assert len(p.desc)==1 and p.desc[0],u
    assert not any('noindex' in r for r in p.robots),u
    for j in p.json:
        for item in j.get('@graph',[]):
            if item.get('@type')=='FAQPage':
                expected=[(q['name'],q['acceptedAnswer']['text']) for q in item['mainEntity']]
                assert expected==p.faq_pairs,(u,expected,p.faq_pairs)
    if '/formaciones/' in u and u.endswith('.html'):
        assert 'application/ld+json' in s and 'Temario publicado' in s and 'aranceles.html?course=' in s,u
        assert any(any(x.get('@type')=='Course' for x in j.get('@graph',[])) for j in p.json)
        assert 'course-mobile-actions' in s and 'id="como-inscribirme"' in s and 'https://wa.me/5492213642475?text=' in s,u
    if any(x in u for x in ('/formaciones/','/conocimiento/','/beneficios.html','/ecosistema.html','/instituciones.html','/acerca.html','/recursos-de-difusion.html')):
        for l in p.links:
            if l.startswith('/') and not l.startswith('//'):
                assert filefor(l).exists(),(u,l)
for p in ['alumno.html','administracion.html','pagos.html','biblioteca.html','aranceles.html','mentores.html','centro-simulacion.html','partners/index.html','editorial/index.html']:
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
assert len(Page((root/'index.html').read_text()).faq_pairs)==17
assert 'teoría 100% asincrónica' in (root/'llms.txt').read_text()
for path in ('/acerca.html','/recursos-de-difusion.html','/conocimiento/checklist-elegir-curso.html','/conocimiento/comparador-cursos.html'):
    assert base+path in urls
    assert base+path in (root/'llms.txt').read_text()
    assert path in (root/'index.html').read_text()
    assert 'metrics.js?v=5' in filefor(base+path).read_text()
for name in ('elegir-curso','paramedico-online','primeros-auxilios'):
    assert (root/'assets/difusion'/f'{name}.jpg').stat().st_size>10000
    assert '/assets/difusion/'+name+'.jpg' in (root/'recursos-de-difusion.html').read_text()
assert 'Autoría institucional:' in (root/'conocimiento/checklist-elegir-curso.html').read_text()
print('PASS — 37 canonical public URLs, 16 Course pages, 7 RSS items, public internal links, private views noindex, valid JSON-LD.')
