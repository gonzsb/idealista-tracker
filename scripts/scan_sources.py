#!/usr/bin/env python3
"""Conservative source monitor for Vivienda Radar.
Fetches only explicitly curated public source pages. It records links and keyword
matches for human review; it never infers availability or silently changes stock.
"""
import json, re, urllib.request, urllib.error
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlparse

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ROOT / "data" / "sources.json"
OUT = ROOT / "data" / "scan-results.json"
KEYWORDS = re.compile(r"obra nueva|promoci[oó]n|comercializaci[oó]n|pre.?comercializaci[oó]n|pr[oó]ximo lanzamiento|[uú]ltimas viviendas|residencial|viviendas", re.I)

class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(); self.links=[]; self.text=[]; self._href=None; self._anchor=[]
    def handle_starttag(self, tag, attrs):
        if tag=="a":
            self._href=dict(attrs).get("href"); self._anchor=[]
    def handle_data(self, data):
        s=" ".join(data.split())
        if s:
            self.text.append(s)
            if self._href is not None: self._anchor.append(s)
    def handle_endtag(self, tag):
        if tag=="a" and self._href is not None:
            label=" ".join(self._anchor).strip()
            if label: self.links.append((self._href,label))
            self._href=None; self._anchor=[]

def scan(source):
    req=urllib.request.Request(source["url"],headers={"User-Agent":"Mozilla/5.0 (compatible; ViviendaRadar/1.0; +https://gonzsb.github.io/idealista-tracker/)","Accept":"text/html,application/xhtml+xml"})
    try:
        with urllib.request.urlopen(req,timeout=25) as response:
            ctype=response.headers.get("Content-Type","")
            if "html" not in ctype.lower(): return {"sourceId":source["id"],"url":source["url"],"status":"skipped-non-html","checkedAt":NOW}
            raw=response.read(2_500_000)
            charset=response.headers.get_content_charset() or "utf-8"
            html=raw.decode(charset,errors="replace")
        parser=PageParser(); parser.feed(html)
        candidates=[]
        seen=set()
        for href,label in parser.links:
            full=urljoin(source["url"],href)
            if urlparse(full).scheme not in ("http","https") or full in seen: continue
            seen.add(full)
            combined=label
            if KEYWORDS.search(combined) and len(combined)>3:
                candidates.append({"title":combined[:180],"url":full})
        text=" ".join(parser.text)
        matches=[]
        for m in KEYWORDS.finditer(text):
            excerpt=text[max(0,m.start()-90):min(len(text),m.end()+150)]
            if excerpt not in matches: matches.append(excerpt)
            if len(matches)>=15: break
        return {"sourceId":source["id"],"name":source["name"],"url":source["url"],"status":"ok","checkedAt":NOW,"pageTitle":next((x for x in parser.text if len(x)>12),""),"candidateLinks":candidates[:80],"keywordEvidence":matches}
    except Exception as exc:
        return {"sourceId":source["id"],"name":source["name"],"url":source["url"],"status":"error","checkedAt":NOW,"error":str(exc)[:240]}

NOW=datetime.now(timezone.utc).isoformat()
catalog=json.loads(SOURCES.read_text(encoding="utf-8"))
results=[scan(s) for s in catalog["sources"] if s.get("method")=="scheduled-scan"]
payload={"schema":"vivienda-source-scan-v1","scannedAt":NOW,"policy":"Discovery signals only. Human verification required; no availability is inferred.","results":results}
OUT.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print("Scanned",len(results),"sources; successful:",sum(x["status"]=="ok" for x in results))
