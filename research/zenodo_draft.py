"""Create a Zenodo draft only. Never publish. Upload only approved report source."""
import json
import os
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode

folder = os.environ["PUBLICATION"]
if folder not in {"ACSA-XR", "Apollo", "Sophia", "Daniel"}:
    raise SystemExit("Invalid publication")
root = Path(__file__).resolve().parent / folder
m = json.loads((root / "metadata.draft.json").read_text())
token = os.environ.get("ZENODO_TOKEN")
if not token:
    raise SystemExit("ZENODO_TOKEN is missing")
base = "https://zenodo.org/api/deposit/depositions"

def call(url, method="GET", payload=None, raw=None):
    if not url.startswith("https://zenodo.org/"):
        raise RuntimeError("Unexpected API destination")
    headers = {"Authorization": "Bearer " + token}
    data = raw
    if payload is not None:
        data = json.dumps(payload).encode()
        headers["Content-Type"] = "application/json"
    elif raw is not None:
        headers["Content-Type"] = "application/octet-stream"
    with urlopen(Request(url, data=data, headers=headers, method=method), timeout=60) as r:
        return json.load(r)

# Draft reports must be explicitly approved before any external transfer.
if m.get("status") != "approved_for_draft_deposit":
    raise SystemExit("Report not yet approved for external deposit")
if not m.get("authorship_confirmed") or m.get("license") != "CC-BY-4.0":
    raise SystemExit("Author or license confirmation missing")
report = root / "report.pdf"
if not report.is_file():
    raise SystemExit("Approved report.pdf is missing")
title = m["title"]
creators = [{k:v for k,v in c.items() if k in {"name","affiliation","orcid"}} for c in m["creators"]]
metadata = {"title":title,"upload_type":"publication","publication_type":"report",
            "description":m["abstract"],"creators":creators,"access_right":"open",
            "license":"cc-by-4.0","keywords":m["keywords"],"version":m["version"]}
# Match exact title, never overwrite an existing published record.
records = call(base + "?" + urlencode({"q": 'title:"' + title + '"', "size":100}))
matches = [d for d in records if d.get("metadata",{}).get("title")==title]
if len(matches)>1 or any(d.get("submitted") for d in matches):
    raise SystemExit("Existing or ambiguous publication; review manually")
d = matches[0] if matches else call(base,"POST",{})
d = call(base+"/"+str(d["id"]),"PUT",{"metadata":metadata})
bucket = d["links"]["bucket"]
call(bucket+"/report.pdf","PUT",raw=report.read_bytes())
d = call(base+"/"+str(d["id"]))
print("Draft ID:", d["id"])
print("Reserved DOI:", d.get("metadata",{}).get("prereserve_doi",{}).get("doi","Not returned"))
print("Review:", "https://zenodo.org/deposit/"+str(d["id"]))
