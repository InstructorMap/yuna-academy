#!/usr/bin/env python3
"""Submit the current sitemap's public URLs to IndexNow, after production deployment.
No account or private token is needed; the verification key is intentionally public.
"""
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import json, xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1]
host="acsaedu.com.ar"
key=(root/"scripts/indexnow-key.txt").read_text().strip()
key_location=f"https://{host}/{key}.txt"
with urlopen(key_location,timeout=15) as f:
    assert f.status==200 and f.read().decode().strip()==key, "Production key verification failed"
urls=[e.text for e in ET.parse(root/"sitemap.xml").findall(".//{*}loc")]
assert urls and all(url.startswith(f"https://{host}/") for url in urls)
data=json.dumps({"host":host,"key":key,"keyLocation":key_location,"urlList":urls}).encode()
request=Request("https://api.indexnow.org/indexnow",data=data,headers={"Content-Type":"application/json; charset=utf-8","User-Agent":"ACSA-Discovery/1.0"},method="POST")
try:
    with urlopen(request,timeout=25) as f: print(f"IndexNow response {f.status}; {len(urls)} public URLs submitted. Submission is not confirmation of indexing.")
except HTTPError as e:
    print(f"IndexNow response {e.code}: {e.read().decode(errors='replace')[:500]}")
    raise
