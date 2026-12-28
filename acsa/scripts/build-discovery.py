#!/usr/bin/env python3
"""Synchronize the verified PUBLIC catalog into reviewed static discovery pages.

Never regenerate whole pages or overwrite payments, navigation, edits or private
routes. New courses need a reviewed page and explicit ID/path mapping first.
Use --check in CI; update the snapshot and observation date from the public RPC.
"""
import argparse
from datetime import date
from html import escape, unescape
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://acsaedu.com.ar/"
ALIASES = ["ACSA", "ACSAedu", "ACSA EDU", "ACSA Argentina"]
SITE_NAME = "ACSAedu"
SITE_ALIASES = ["ACSA", "Academia de Ciencias de la Salud", "ACSA EDU", "ACSA Argentina"]
LD = re.compile(r'(<script type="application/ld\+json">)([\s\S]*?)(</script>)')
MONTHS = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--check", action="store_true", help="Fail on drift; never write")
args = parser.parse_args()

meta = json.loads((ROOT / "scripts/discovery-catalog-meta.json").read_text())
catalog = json.loads((ROOT / "scripts/discovery-catalog.json").read_text())
observed = date.fromisoformat(meta["observed_on"])
short = observed.strftime("%d/%m/%Y")
long = f"{observed.day} de {MONTHS[observed.month-1]} de {observed.year}"
paths = meta["course_paths"]
courses = {c["id"]: c for c in catalog}
assert len(courses) == len(catalog) and set(courses) == set(paths), "Unmapped or duplicate course"
assert len(set(paths.values())) == len(paths), "Duplicate destination"
for c in catalog:
    assert isinstance(c["hours"], int) and c["hours"] > 0
    assert c["units"] == len(c["modules"]) and c["units"] > 0
    assert all(m["title"].strip() for m in c["modules"])
    assert len({m["id"] for m in c["modules"]}) == c["units"]

pending = {}
material = set()
def read(path):
    return pending.get(path, (ROOT / path).read_text(encoding="utf-8"))
def put(path, txt, significant=False):
    if txt != (ROOT / path).read_text(encoding="utf-8"):
        pending[path] = txt
        if significant:
            material.add(path)
def exactly(pattern, repl, text, count=1):
    if len(list(re.finditer(pattern, text))) != count:
        raise ValueError(f"Expected {count} occurrences of {pattern!r}")
    return re.sub(pattern, repl, text)
def hours(c):
    return f'{c["hours"]:,}'.replace(",", ".")
def dayless(s):
    # Reconfirming an unchanged figure alone is not a significant update.
    return re.sub(r'\d{1,2} de [a-z]+ de \d{4}|\d{2}/\d{2}/\d{4}', 'DATE', s)
def structured(s, transform):
    def replace(m):
        data = json.loads(m[2])
        old = json.dumps(data, ensure_ascii=False, sort_keys=True)
        for node in data.get("@graph", [data]):
            transform(node)
        if json.dumps(data, ensure_ascii=False, sort_keys=True) == old:
            return m[0]
        return m[1] + json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c") + m[3]
    return LD.sub(replace, s)
def brand(node):
    if node.get("@id") == BASE + "#acsa":
        node["alternateName"] = ALIASES
    elif node.get("@type") == "WebSite" and node.get("url") == BASE:
        node["name"] = SITE_NAME
        node["alternateName"] = SITE_ALIASES

tree = ET.parse(ROOT / "sitemap.xml")
nodes = tree.findall(".//{*}url")
urls = [n.find("{*}loc").text for n in nodes]
assert len(set(urls)) == len(urls) and all(u.startswith(BASE) for u in urls)
urlpaths = {u[len(BASE):] + ("index.html" if u.endswith("/") else ""): u for u in urls}
assert set(paths.values()) <= set(urlpaths), "Mapped course missing from sitemap"

for id, c in courses.items():
    path = paths[id]
    old = read(path)
    h, units = hours(c), c["units"]
    assert unescape(re.search(r'<h1>(.*?)</h1>', old)[1]) == c["title"], f"Title change needs review: {path}"
    s = exactly(r'(<div class="disc-facts"><span>)[\d.]+ horas</span><span>\d+ módulos</span>',
                lambda m: m[1] + f'{h} horas</span><span>{units} módulos</span>', old)
    s = exactly(r'(<h2>Temario publicado</h2><ol class="disc-list">).*?(</ol>)',
                lambda m: m[1] + "".join(f'<li>{escape(x["title"], quote=False)}</li>' for x in c["modules"]) + m[2], s)
    s = exactly(r'Fuente: catálogo académico público de ACSA, consultado el \d{1,2} de [a-z]+ de \d{4}\.',
                f'Fuente: catálogo académico público de ACSA, consultado el {long}.', s)
    # The same sentence appears in the visible answer and its JSON-LD.
    s = exactly(r'El catálogo público consultado el \d{2}/\d{2}/\d{4} registra [\d.]+ horas y \d+ módulos\.',
                f'El catálogo público consultado el {short} registra {h} horas y {units} módulos.', s, 2)
    put(path, s, dayless(s) != dayless(old))

for path in ("formaciones/index.html", "conocimiento/comparador-cursos.html", "llms.txt"):
    old = read(path)
    s = old
    for id, c in courses.items():
        title = re.escape(escape(c["title"], quote=False))
        if path == "formaciones/index.html":
            s = exactly(r'(<h3>' + title + r'</h3><p>)\d+ h · \d+ módulos\.',
                        lambda m: m[1] + f'{c["hours"]} h · {c["units"]} módulos.', s)
        elif path == "conocimiento/comparador-cursos.html":
            s = exactly(r'(data-hours=")\d+("><h3>' + title + r'</h3><div class="compare-facts"><strong>)[\d.]+ horas</strong><span>\d+ módulos</span>',
                        lambda m: m[1] + str(c["hours"]) + m[2] + f'{hours(c)} horas</strong><span>{c["units"]} módulos</span>', s)
        else:
            s = exactly(r'(\[' + re.escape(c["title"]) + r'\]\(' + re.escape(BASE + paths[id]) + r'\): )\d+ horas; \d+ módulos\.',
                        lambda m: m[1] + f'{c["hours"]} horas; {c["units"]} módulos.', s)
    if path == "formaciones/index.html":
        s = exactly(r'catálogo institucional del \d{2}/\d{2}/\d{4}', f'catálogo institucional del {short}', s)
    elif path == "conocimiento/comparador-cursos.html":
        s = exactly(r'Fuente: catálogo público de ACSA consultado el \d{2}/\d{2}/\d{4}', f'Fuente: catálogo público de ACSA consultado el {short}', s)
        if dayless(s) != dayless(old):
            s = exactly(r'Actualizado el \d{2}/\d{2}/\d{4}', f'Actualizado el {short}', s)
            def update(node):
                if node.get("@type") == "CollectionPage":
                    node["dateModified"] = observed.isoformat()
            s = structured(s, update)
    else:
        s = exactly(r'## Formaciones publicadas \(snapshot \d{4}-\d{2}-\d{2}\)', f'## Formaciones publicadas (snapshot {observed})', s)
    put(path, s, dayless(s) != dayless(old))

# Keep the entity consistent in all existing public structured data.
for path in urlpaths:
    old = read(path)
    s = structured(old, brand)
    # REGISA has its own social identity, not a separate Google site name.
    # On ACSA public pages consistently declare the digital brand.
    if not path.startswith("regisa/"):
        tag = f'<meta property="og:site_name" content="{SITE_NAME}">'
        pattern = r'<meta property="og:site_name" content="[^"]*">'
        if re.search(pattern, s):
            s = exactly(pattern, tag, s)
        else:
            s = exactly(r'</head>', tag + '</head>', s)
    if s != old:
        put(path, s, True)

label_path = "assets/public-course-labels.mjs"
old = read(label_path)
s = exactly(r'(// Public catalog snapshot: )\d{4}-\d{2}-\d{2}', lambda m: m[1] + str(observed), old)
s = exactly(r'(export const COURSE_LABELS=Object.freeze\()[\s\S]*?(\);)',
            lambda m: m[1] + json.dumps({k: courses[k]["title"] for k in sorted(courses)}, ensure_ascii=False, indent=1) + m[2], s)
put(label_path, s)

context_path = "assets/iris-course-context.mjs"
old = read(context_path)
context_rows = [{"id": k, "title": courses[k]["title"], "hours": courses[k]["hours"], "path": "/" + paths[k]} for k in sorted(courses)]
s = exactly(r'(export const PUBLIC_COURSES=Object.freeze\()[\s\S]*?(\);)', lambda m: m[1] + json.dumps(context_rows, ensure_ascii=False, indent=1) + m[2], old)
put(context_path, s)

# Only add lastmod to genuinely changed public pages. Preserve URLs and prior dates.
sitemap = read("sitemap.xml")
for path in sorted(material & set(urlpaths)):
    url = urlpaths[path]
    sitemap = exactly(r'(<url><loc>' + re.escape(url) + r'</loc>)(?:<lastmod>[^<]+</lastmod>)?(</url>)',
                      lambda m: m[1] + f'<lastmod>{observed}</lastmod>' + m[2], sitemap)
put("sitemap.xml", sitemap)

if pending:
    print(("DRIFT" if args.check else "Updated") + ": " + ", ".join(sorted(pending)))
    if args.check:
        raise SystemExit(1)
    for path, text in pending.items():
        (ROOT / path).write_text(text, encoding="utf-8")
else:
    print(f"PASS: {len(catalog)} verified courses; no discovery drift.")
