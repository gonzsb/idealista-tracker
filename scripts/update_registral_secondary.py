#!/usr/bin/env python3
"""Download a secondary republication of Madrid's 2025 registral neighbourhood indicators.

This is deliberately NOT treated as an official direct feed. Values are retained with
explicit provenance and must be checked against the Ayuntamiento export before use
in valuation or negotiation logic.
"""
import json
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

URL = "https://sukelly.com/data/metrics.json"
OUT = Path("data/registral-madrid-secondary.json")
HEADERS = {"User-Agent": "Vivienda-Idealista-Tracker/1.0", "Accept": "application/json"}
TARGETS = {
    "Nueva España", "Hispanoamérica", "Ciudad Jardín", "Prosperidad", "El Viso",
    "La Concepción", "San Pascual", "San Juan Bautista", "Colina", "Quintana",
    "Atalaya", "Costillares",
}

def main():
    req = urllib.request.Request(URL, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=60) as response:
        raw = response.read()
    payload = json.loads(raw.decode("utf-8"))
    barrios = payload.get("barrios")
    if not isinstance(barrios, dict) or len(barrios) < 120:
        raise RuntimeError("La fuente secundaria no contiene el catálogo esperado de barrios")
    year = int(payload.get("year") or 0)
    if year != 2025:
        raise RuntimeError(f"Se esperaba la publicación 2025; recibido {year}")
    records = []
    for key, row in barrios.items():
        name = str(row.get("barrio") or "").strip()
        if not name:
            continue
        records.append({
            "neighbourhoodCode": str(row.get("cod_bar") or key),
            "districtCode": str(row.get("cod_dis") or ""),
            "neighbourhood": name,
            "district": str(row.get("distrito") or ""),
            "year": year,
            "priceAllEurM2": row.get("eur_m2"),
            "priceSecondHandEurM2": row.get("eur_m2_usada"),
            "priceNewBuildEurM2": row.get("eur_m2_nueva"),
            "transactions": row.get("compraventas"),
            "meanBuiltAreaM2": row.get("superficie"),
            "newBuildSharePct": row.get("pct_nueva"),
            "priceYoYPct": row.get("growth_yoy"),
            "price5yPct": row.get("growth_5y"),
            "priceVsPreviousPeakPct": row.get("vs_peak"),
            "priceLongRunCagrPct": row.get("cagr_lr"),
            "priceLongRunSpan": row.get("cagr_lr_span"),
            "transactionsYoYPct": row.get("ventas_yoy"),
            "transactions5yPct": row.get("ventas_5y"),
            "newBuildPremiumPct": row.get("prima_nueva"),
            "newBuildPremiumYear": row.get("prima_nueva_year"),
            "suppressed": bool(row.get("suppressed", False)),
        })
    names = {r["neighbourhood"] for r in records}
    missing = sorted(TARGETS - names)
    if len(records) < 120 or missing:
        raise RuntimeError(f"Datos incompletos: {len(records)} barrios; faltan objetivos {missing}")
    for r in records:
        if r["suppressed"]:
            r["priceSecondHandEurM2"] = None
            r["priceNewBuildEurM2"] = None
            r["priceAllEurM2"] = None
    output = {
        "schemaVersion": 1,
        "referenceYear": year,
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
        "recordCount": len(records),
        "records": sorted(records, key=lambda x: (x["district"], x["neighbourhood"])),
        "provenance": {
            "status": "secondary_republication_unverified",
            "publisher": "Sukelly · datos abiertos PrecioBarrio",
            "publisherUrl": "https://sukelly.com/datos",
            "dataUrl": URL,
            "declaredOriginalSource": "Colegio de Registradores de España, vía Ayuntamiento de Madrid",
            "officialSeriesUrl": "https://servpub.madrid.es/CSEBD_WBINTER/seleccionSerie.html?numSerie=0504020100060",
            "warning": "Reproducción secundaria de datos registrales municipales. No es una descarga directa del Ayuntamiento ni ha sido cotejada fila a fila con el Excel oficial. No utilizar como tasación, comparables automáticos ni regla de oferta.",
            "fieldNotes": "Solo se conservan campos atribuidos por el publicador a la estadística registral: precios, número de compraventas, superficie media y cuota de obra nueva. No se incorporan scores, alquileres, rentas ni previsiones del publicador."
        }
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"OK: {len(records)} barrios · año {year} · {len(TARGETS)} áreas objetivo")

if __name__ == "__main__":
    main()
