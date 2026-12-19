#!/usr/bin/env python3
"""Refresh annual Madrid district registral price history from a secondary transcription.

The publisher attributes the underlying series to Ayuntamiento de Madrid / Colegio
de Registradores. This is not a direct municipal download and is kept separate from
the neighbourhood-level secondary republication.
"""
import json
import re
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

OUT = Path("data/registral-district-history-secondary.json")
DISTRICTS = {
    "Chamartín": "chamartin",
    "Ciudad Lineal": "ciudad-lineal",
    "Hortaleza": "hortaleza",
}
BASE = "https://cerebroinversor.com/vivienda-madrid/"

class Tables(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows, self.row, self.cell = [], None, None
    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.row = []
        elif tag in ("td", "th") and self.row is not None:
            self.cell = []
    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)
    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.cell is not None:
            self.row.append(" ".join("".join(self.cell).split()))
            self.cell = None
        elif tag == "tr" and self.row is not None:
            self.rows.append(self.row)
            self.row = None

def parse_eur(value):
    match = re.search(r"([0-9][0-9.]*,[0-9]{2})", value)
    if not match:
        return None
    return float(match.group(1).replace(".", "").replace(",", "."))

def fetch(district, slug):
    url = BASE + slug
    req = urllib.request.Request(url, headers={
        "User-Agent": "Vivienda-Radar/1.0 (+https://github.com/gonzsb/idealista-tracker)",
        "Accept": "text/html",
    })
    with urllib.request.urlopen(req, timeout=45) as response:
        html = response.read().decode("utf-8", "replace")
    parser = Tables()
    parser.feed(html)
    series = {}
    for row in parser.rows:
        if len(row) < 2:
            continue
        year_match = re.fullmatch(r"20(?:0[7-9]|1[0-9]|2[0-5])", row[0].strip())
        if not year_match:
            continue
        value = parse_eur(row[1])
        if value is not None:
            series[int(row[0])] = value
    expected = set(range(2007, 2026))
    missing = sorted(expected - set(series))
    if missing:
        raise RuntimeError(f"{district}: faltan años {missing}; tabla detectada={len(series)}")
    return {
        "district": district,
        "series": [{"year": year, "priceUsedEurM2": series[year]} for year in sorted(series)],
        "sourceUrl": url,
    }

def main():
    records = [fetch(name, slug) for name, slug in DISTRICTS.items()]
    payload = {
        "schemaVersion": 1,
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
        "records": records,
        "provenance": {
            "status": "secondary_transcription_unverified",
            "publisher": "El Cerebro · Cerebro Inversor",
            "publisherUrl": "https://cerebroinversor.com/",
            "declaredOriginalSource": "Ayuntamiento de Madrid, Banco de Datos serie 0504020100060; fuente original Colegio de Registradores de España",
            "officialSeriesUrl": "https://servpub.madrid.es/CSEBD_WBINTER/seleccionSerie.html?numSerie=0504020100060",
            "definition": "Precio medio declarado en compraventas registradas de vivienda usada, €/m² construido, por distrito y año.",
            "warning": "Transcripción secundaria publicada por un tercero. No es descarga directa del Ayuntamiento ni ha sido cotejada fila a fila. Se presenta separada de las referencias oficiales y no se utiliza para tasación ni scoring."
        }
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"OK: {len(records)} distritos · {sum(len(r['series']) for r in records)} observaciones · 2007–2025")

if __name__ == "__main__":
    main()
