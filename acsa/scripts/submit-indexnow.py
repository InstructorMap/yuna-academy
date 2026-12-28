#!/usr/bin/env python3
"""Notify IndexNow of deliberate public URL changes AFTER production deployment.

Use --lastmod YYYY-MM-DD, --url (repeatable), or explicitly --all.
A successful HTTP response acknowledges submission, not indexing or ranking.
"""
import argparse
from datetime import date
import json
from pathlib import Path
import re
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
host = "acsaedu.com.ar"
base = f"https://{host}/"
parser = argparse.ArgumentParser(description=__doc__)
group = parser.add_mutually_exclusive_group(required=True)
group.add_argument("--url", action="append", help="Exact canonical public URL; repeat for each")
group.add_argument("--lastmod", type=date.fromisoformat, help="Select URLs carrying this exact genuine lastmod")
group.add_argument("--all", action="store_true", help="Explicit full sitemap submission (only when justified)")
parser.add_argument("--dry-run", action="store_true", help="Show validated selection, without network requests")
args = parser.parse_args()
key = (root / "scripts/indexnow-key.txt").read_text().strip()
assert re.fullmatch(r"[A-Za-z0-9-]{8,128}", key), "Invalid verification key"
key_location = base + key + ".txt"
nodes = ET.parse(root / "sitemap.xml").findall(".//{*}url")
sitemap = {n.find("{*}loc").text: n.findtext("{*}lastmod") for n in nodes}
assert len(sitemap) == len(nodes) and all(u.startswith(base) for u in sitemap)
if args.all:
    urls = list(sitemap)
elif args.lastmod:
    urls = [u for u, modified in sitemap.items() if modified == args.lastmod.isoformat()]
else:
    urls = list(dict.fromkeys(args.url))
assert 1 <= len(urls) <= 10000 and all(u in sitemap for u in urls), "Only nonempty exact public sitemap URLs allowed"
print(f"IndexNow selection: {len(urls)} URLs")
if args.dry_run:
    print("\n".join(urls))
    raise SystemExit(0)
try:
    with urlopen(Request(key_location, headers={"User-Agent": "ACSA-Discovery/2.0"}), timeout=15) as f:
        assert f.status == 200 and f.read().decode().strip() == key, "Production key verification failed"
    body = json.dumps({"host": host, "key": key, "keyLocation": key_location, "urlList": urls}).encode()
    request = Request("https://api.indexnow.org/indexnow", data=body, headers={"Content-Type": "application/json; charset=utf-8", "User-Agent": "ACSA-Discovery/2.0"}, method="POST")
    with urlopen(request, timeout=25) as f:
        if f.status not in (200,202):
            raise RuntimeError(f"Unconfirmed response {f.status}")
        print(f"IndexNow HTTP {f.status}; {len(urls)} URLs submitted. Not confirmation of indexing.")
except (HTTPError, URLError, TimeoutError) as e:
    raise SystemExit(f"Submission not confirmed: {e}")
