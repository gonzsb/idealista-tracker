#!/usr/bin/env python3
"""Download the official IPVCM district dataset from Comunidad de Madrid CKAN."""
import json
import os
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

RESOURCE_ID = "947411b3-f6df-4ec6-b42f-b361a3a6a269"
API = "https://datos.comunidad.madrid/api/3/action/datastore_search"
OUT = Path("data/market-districts.json")
PAGE_SIZE = 1000


def fetch_page(offset: int) -> dict:
    query = urllib.parse.urlencode({
        "resource_id": RESOURCE_ID,
        "limit": PAGE_SIZE,
        "offset": offset,
    })
    request = urllib.request.Request(
        f"{API}?{query}",
        headers={"User-Agent": "Vivienda-Idealista-Tracker/1.0"},
    )
    with urllib.request.urlopen(request, timeout=45) as response:
        payload = json.load(response)
    if not payload.get("success") or not isinstance(payload.get("result"), dict):
        raise RuntimeError("CKAN devolvió una respuesta no válida")
    return payload["result"]


def main() -> None:
    records = []
    offset = 0
    total = None
    while total is None or offset < total:
        page = fetch_page(offset)
        batch = page.get("records") or []
        if total is None:
            total = int(page.get("total") or 0)
        if not batch:
            break
        for row in batch:
            year = row.get("Año")
            period = str(row.get("Periodo") or "").strip()
            district = str(row.get("Territorio") or "").strip()
            indicator = str(row.get("Indicador") or "").strip()
            unit = str(row.get("Unidad") or "").strip()
            value = row.get("Valor")
            try:
                value = float(value)
            except (TypeError, ValueError):
                value = None
            if not district or not indicator or value is None:
                continue
            try:
                year = int(year)
            except (TypeError, ValueError):
                year = None
            records.append({
                "year": year,
                "period": period,
                "district": district,
                "indicator": indicator,
                "value": value,
                "unit": unit,
                "status": str(row.get("Estado dato") or "").strip(),
            })
        offset += len(batch)
        if len(batch) < PAGE_SIZE:
            break

    districts = sorted({row["district"] for row in records})
    periods = sorted(
        {f'{row["year"]}-{row["period"]}' for row in records if row["year"] and row["period"]}
    )
    if len(districts) < 15 or len(records) < 100:
        raise RuntimeError(
            f"Dataset incompleto: {len(districts)} distritos y {len(records)} registros"
        )

    payload = {
        "schemaVersion": 1,
        "source": "Comunidad de Madrid · IPVCM base 2025",
        "resourceId": RESOURCE_ID,
        "sourceUrl": "https://datos.comunidad.madrid/dataset/ipvcm_base_2025_distrito_madrid",
        "license": "Creative Commons Attribution",
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
        "recordCount": len(records),
        "districtCount": len(districts),
        "latestPeriod": periods[-1] if periods else None,
        "districts": districts,
        "indicators": sorted({row["indicator"] for row in records}),
        "records": records,
        "methodologyNote": (
            "Precios estimados modelizados para una cesta de referencia; "
            "no equivalen a medias directas de las compraventas del trimestre "
            "ni a precios de oferta."
        ),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        f"Publicado localmente {OUT}: {len(records)} registros, "
        f"{len(districts)} distritos, último periodo {payload['latestPeriod']}"
    )


if __name__ == "__main__":
    main()
