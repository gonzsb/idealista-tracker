#!/usr/bin/env python3
"""Conservative source monitor for Vivienda Radar.

Fetches only explicitly curated public source pages. Captures link, metadata and
JSON-LD evidence for human review; it never infers availability or changes stock.
"""
import hashlib
import json
import re
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlparse

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ROOT / "data" / "sources.json"
OUT = ROOT / "data" / "scan-results.json"
MAX_BYTES = 2_500_000
KEYWORDS = re.compile(
    r"obra nueva|promoci[oó]n|comercializaci[oó]n|pre.?comercializaci[oó]n|"
    r"pr[oó]ximo lanzamiento|[uú]ltimas viviendas|residencial|viviendas|"
    r"cooperativa|licencia|urban[ií]stic|edificaci[oó]n|desarrollo",
    re.I,
)
EARLY_SIGNALS = {
    "early_launch": re.compile(r"pr[oó]ximo lanzamiento|lista de espera|lista de interesados|pre.?comercializaci[oó]n|reserva", re.I),
    "planning_or_permit": re.compile(r"licencia|urban[ií]stic|planeamiento|edificaci[oó]n|desarrollo", re.I),
    "new_build": re.compile(r"obra nueva|promoci[oó]n|residencial|viviendas", re.I),
    "commercial_status": re.compile(r"comercializaci[oó]n|[uú]ltimas viviendas|disponibilidad", re.I),
}
TARGET_AREAS = [
    "Nueva España", "Hispanoamérica", "Ciudad Lineal", "Arturo Soria",
    "Ciudad Jardín", "Chamartín", "Concepción", "San Pascual",
    "San Juan Bautista", "Prosperidad", "El Viso", "Colina", "Quintana",
]


def candidate_evidence(label, url, page_title, source):
    text = " ".join([label or "", url or "", page_title or ""])
    signals = [name for name, pattern in EARLY_SIGNALS.items() if pattern.search(text)]
    areas = [area for area in TARGET_AREAS if re.search(r"\\b" + re.escape(area) + r"\\b", text, re.I)]
    score = min(95, 15 + len(signals) * 12 + len(areas) * 20 + (10 if source.get("kind") == "developer" else 0))
    return {
        "relevanceScore": score, "signals": signals, "matchedAreas": areas,
        "confidence": "lead", "reviewRequired": True,
    }


TITLE_RE = re.compile(r"<title[^>]*>(.*?)</title>", re.I | re.S)
META_RE = re.compile(
    r'<meta[^>]+(?:property|name)=["\'](?:og:title|twitter:title|description|og:description)["\'][^>]+content=["\'](.*?)["\']',
    re.I | re.S,
)


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.text = []
        self.jsonld_raw = []
        self._href = None
        self._anchor = []
        self._in_jsonld = False
        self._jsonld_parts = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "a":
            self._href = attrs.get("href")
            self._anchor = []
        if tag == "script" and "ld+json" in attrs.get("type", "").lower():
            self._in_jsonld = True
            self._jsonld_parts = []

    def handle_data(self, data):
        if self._in_jsonld:
            self._jsonld_parts.append(data)
        s = " ".join(data.split())
        if s and not self._in_jsonld:
            self.text.append(s)
            if self._href is not None:
                self._anchor.append(s)

    def handle_endtag(self, tag):
        if tag == "a" and self._href is not None:
            label = " ".join(self._anchor).strip()
            if label:
                self.links.append((self._href, label))
            self._href, self._anchor = None, []
        if tag == "script" and self._in_jsonld:
            raw = "".join(self._jsonld_parts).strip()
            if raw:
                self.jsonld_raw.append(raw)
            self._in_jsonld, self._jsonld_parts = False, []


def clean(value, limit=500):
    if isinstance(value, (str, int, float)):
        return " ".join(str(value).split())[:limit]
    if isinstance(value, dict):
        return clean(value.get("name") or value.get("@id") or "", limit)
    if isinstance(value, list):
        return clean(", ".join(clean(x, 120) for x in value[:5]), limit)
    return ""


def jsonld_evidence(raw_blocks):
    evidence = []

    def visit(node):
        if isinstance(node, list):
            for child in node:
                visit(child)
        elif isinstance(node, dict):
            typ = clean(node.get("@type"), 100)
            name = clean(node.get("name"), 180)
            description = clean(node.get("description"), 500)
            url = clean(node.get("url") or node.get("@id"), 500)
            address = node.get("address")
            address_text = clean(address.get("streetAddress") if isinstance(address, dict) else address, 180)
            offers = node.get("offers")
            price = ""
            if isinstance(offers, dict):
                price = clean(offers.get("price") or offers.get("lowPrice"), 80)
            elif isinstance(offers, list) and offers:
                first = offers[0]
                if isinstance(first, dict):
                    price = clean(first.get("price") or first.get("lowPrice"), 80)
            if typ or name or description:
                item = {k: v for k, v in {
                    "type": typ, "name": name, "url": url,
                    "description": description, "address": address_text,
                    "priceEvidence": price,
                }.items() if v}
                if item and item not in evidence:
                    evidence.append(item)
            for value in node.values():
                if isinstance(value, (dict, list)):
                    visit(value)

    for raw in raw_blocks:
        try:
            visit(json.loads(raw))
        except (json.JSONDecodeError, TypeError):
            continue
    return evidence[:40]


def scan(source):
    base = {
        "sourceId": source["id"], "name": source["name"],
        "url": source["url"], "checkedAt": NOW,
    }
    req = urllib.request.Request(
        source["url"],
        headers={
            "User-Agent": "Mozilla/5.0 (compatible; ViviendaRadar/1.1; +https://gonzsb.github.io/idealista-tracker/)",
            "Accept": "text/html,application/xhtml+xml",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=25) as response:
            content_type = response.headers.get("Content-Type", "")
            if "html" not in content_type.lower():
                return {**base, "status": "skipped-non-html",
                        "httpStatus": response.status, "contentType": content_type}
            raw = response.read(MAX_BYTES)
            charset = response.headers.get_content_charset() or "utf-8"
            html = raw.decode(charset, errors="replace")
            final_url = response.geturl()
            http_status = response.status

        parser = PageParser()
        parser.feed(html)
        title_match = TITLE_RE.search(html)
        page_title = clean(re.sub(r"<[^>]+>", " ", title_match.group(1)), 220) if title_match else ""
        meta = [clean(re.sub(r"<[^>]+>", " ", x), 240) for x in META_RE.findall(html)]
        structured = jsonld_evidence(parser.jsonld_raw)

        candidates, seen = [], set()
        for href, label in parser.links:
            full = urljoin(final_url, href)
            if urlparse(full).scheme not in ("http", "https") or full in seen:
                continue
            seen.add(full)
            if KEYWORDS.search(label) or KEYWORDS.search(full):
                candidates.append({"title": label[:180] or full, "url": full, "evidenceType": "link", **candidate_evidence(label, full, page_title, source)})
        for item in structured:
            name = item.get("name") or item.get("type") or "Elemento JSON-LD"
            link = urljoin(final_url, item.get("url") or final_url)
            if KEYWORDS.search(" ".join([name, item.get("description", "")])):
                key = (name, link)
                if key not in seen:
                    seen.add(key)
                    candidates.append({"title": name[:180], "url": link, "evidenceType": "json-ld", **candidate_evidence(name + " " + item.get("description", ""), link, page_title, source)})

        text = " ".join(parser.text)
        matches, excerpts_seen = [], set()
        for match in KEYWORDS.finditer(text):
            excerpt = text[max(0, match.start() - 90):min(len(text), match.end() + 150)]
            if excerpt not in excerpts_seen:
                excerpts_seen.add(excerpt)
                matches.append(excerpt)
            if len(matches) >= 15:
                break

        return {
            **base, "status": "ok", "httpStatus": http_status,
            "contentType": content_type, "finalUrl": final_url,
            "pageTitle": page_title, "metaEvidence": meta[:8],
            "contentSha256": hashlib.sha256(raw).hexdigest(),
            "candidateLinks": candidates[:100],
            "jsonLdEvidence": structured,
            "keywordEvidence": matches,
        }
    except urllib.error.HTTPError as exc:
        return {**base, "status": "http-error", "httpStatus": exc.code,
                "error": str(exc)[:240]}
    except Exception as exc:
        return {**base, "status": "error", "error": str(exc)[:240]}


NOW = datetime.now(timezone.utc).isoformat()
catalog = json.loads(SOURCES.read_text(encoding="utf-8"))
scheduled = [s for s in catalog["sources"] if s.get("method") == "scheduled-scan"]
results_by_id = {}
with ThreadPoolExecutor(max_workers=8) as pool:
    futures = {pool.submit(scan, source): source for source in scheduled}
    for future in as_completed(futures):
        source = futures[future]
        try:
            result = future.result()
        except Exception as exc:
            result = {"sourceId": source.get("id"), "name": source.get("name"),
                      "url": source.get("url"), "checkedAt": NOW,
                      "status": "error", "error": str(exc)[:240]}
        results_by_id[source.get("id", source.get("url"))] = result
results = [results_by_id[s.get("id", s.get("url"))] for s in scheduled]
payload = {
    "schema": "vivienda-source-scan-v2",
    "scannedAt": NOW,
    "policy": "Discovery evidence only. Human verification required; no availability, price or stock is inferred.",
    "results": results,
}
OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
ok = sum(x["status"] == "ok" for x in results)
print(f"Scanned {len(results)} sources; successful: {ok}; review/errors: {len(results) - ok}")
