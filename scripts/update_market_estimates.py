#!/usr/bin/env python3
"""Download official IPVCM modelled average second-hand price estimates by Madrid district.\n\nValidated against the public statistical-resource API.\n"""
import csv
import io
import json
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

URL = "https://iestadis.edatos.io/statistical-resources/v1.0/datasets/IECM/307_000013/1.0.csv"
OUT = Path("data/market-estimates.json")
HEADERS = {
    "User-Agent": "Vivienda-Idealista-Tracker/1.0",
    "Accept": "text/csv",
}

def fetch():
    request = urllib.request.Request(URL, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=60) as response:
        raw = response.read()
    rows = csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
    return list(rows), len(raw)

def fetch_resource(resource_id):
    url = f"https://iestadis.edatos.io/statistical-resources/v1.0/datasets/IECM/{resource_id}/1.0.csv"
    request = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=60) as response:
        raw = response.read()
    return list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))), len(raw)

def parse_regional(rows, dimensions):
    parsed = []
    for row in rows:
        period = (row.get("TIME_PERIOD_CODE") or "").strip()
        value_raw = (row.get("OBS_VALUE") or "").strip()
        if not period or not value_raw:
            continue
        try:
            value = float(value_raw.replace(",", "."))
            year, quarter = period.split("-Q")
            year, quarter = int(year), int(quarter)
        except (ValueError, TypeError):
            continue
        item = {"period": period, "year": year, "quarter": quarter, "value": value, "unit": "€/m²"}
        for label, field in dimensions.items():
            item[label] = (row.get(field) or "").strip()
        parsed.append(item)
    return parsed

def main():
    source_rows, byte_count = fetch()
    records = []
    for row in source_rows:
        code = (row.get("TERRITORIO_CODE") or "").strip()
        if not code.startswith("28079_D"):
            continue
        district = (row.get("TERRITORIO#es") or "").strip()
        period_code = (row.get("TIME_PERIOD_CODE") or "").strip()
        value_raw = (row.get("OBS_VALUE") or "").strip()
        if not district or not period_code or not value_raw:
            continue
        try:
            value = float(value_raw.replace(",", "."))
            year, quarter = period_code.split("-Q")
            year, quarter = int(year), int(quarter)
        except (ValueError, TypeError):
            continue
        records.append({
            "district": district,
            "districtCode": code,
            "period": period_code,
            "year": year,
            "quarter": quarter,
            "value": value,
            "measure": (row.get("MEDIDA#es") or "Precio estimado promedio").strip(),
            "unit": "€/m²",
        })
    districts = sorted({r["district"] for r in records})
    periods = sorted({r["period"] for r in records})
    latest = periods[-1] if periods else None
    if len(districts) != 21 or len(records) < 300 or not latest:
        raise RuntimeError(f"Dataset incompleto: {len(districts)} distritos, {len(records)} filas, periodo {latest}")
    latest_rows = [r for r in records if r["period"] == latest]
    if len(latest_rows) != 21:
        raise RuntimeError(f"El periodo más reciente {latest} solo tiene {len(latest_rows)} distritos")
    typology_rows, typology_bytes = fetch_resource("307_000015")
    age_rows, age_bytes = fetch_resource("307_000016")
    zone_rows, zone_bytes = fetch_resource("307_000014")
    regional_typology = parse_regional(typology_rows, {
        "category": "TIPOLOGIA_SUPERFICIE#es",
        "categoryCode": "TIPOLOGIA_SUPERFICIE_CODE",
    })
    regional_age = parse_regional(age_rows, {
        "typology": "TIPOLOGIA#es",
        "typologyCode": "TIPOLOGIA_CODE",
        "buildingAge": "ANIO_ANTIGUEDAD#es",
        "buildingAgeCode": "ANIO_ANTIGUEDAD_CODE",
    })
    zone_dimension_keys = [
        key for key in (zone_rows[0].keys() if zone_rows else [])
        if (key.endswith("#es") or key.endswith("_CODE"))
        and key not in {"TIME_PERIOD_CODE", "OBS_VALUE"}
    ]
    regional_zones = []
    for row in zone_rows:
        period = (row.get("TIME_PERIOD_CODE") or "").strip()
        value_raw = (row.get("OBS_VALUE") or "").strip()
        if not period or not value_raw:
            continue
        try:
            value = float(value_raw.replace(",", "."))
            year, quarter = period.split("-Q")
            year, quarter = int(year), int(quarter)
        except (ValueError, TypeError):
            continue
        item = {"period": period, "year": year, "quarter": quarter, "value": value, "unit": "€/m²"}
        for key in zone_dimension_keys:
            item[key] = (row.get(key) or "").strip()
        regional_zones.append(item)
    if len(regional_zones) < 100 or not zone_dimension_keys:
        raise RuntimeError(f"Dataset de zonas incompleto: {len(regional_zones)} observaciones; dimensiones {zone_dimension_keys}")
    if len(regional_typology) < 200 or len(regional_age) < 400:
        raise RuntimeError(f"Segmentos regionales incompletos: tipología/superficie {len(regional_typology)}, antigüedad {len(regional_age)}")
    payload = {
        "schemaVersion": 1,
        "source": "Instituto de Estadística de la Comunidad de Madrid · IPVCM base 2025",
        "datasetId": "IECM:307_000013",
        "datasetVersion": "1.0",
        "sourceUrl": "https://iestadis.edatos.io/statistical-visualizer/visualizer/data.html?agencyId=IECM&resourceId=307_000013&resourceType=dataset&version=~latest",
        "apiUrl": URL,
        "license": "Consultar aviso legal del IECM",
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
        "sourceRecordCount": len(source_rows),
        "recordCount": len(records),
        "districtCount": len(districts),
        "latestPeriod": latest,
        "districts": districts,
        "records": sorted(records, key=lambda r: (r["district"], r["year"], r["quarter"])),
        "regionalTypologySurface": regional_typology,
        "regionalBuildingAge": regional_age,
        "regionalZones": regional_zones,
        "regionalZoneDimensionKeys": zone_dimension_keys,
        "regionalLatestPeriod": latest,
        "regionalTypologySourceUrl": "https://iestadis.edatos.io/statistical-visualizer/visualizer/data.html?agencyId=IECM&resourceId=307_000015&resourceType=dataset&version=~latest",
        "regionalZoneSourceUrl": "https://iestadis.edatos.io/statistical-visualizer/visualizer/data.html?agencyId=IECM&resourceId=307_000014&resourceType=dataset&version=~latest",
        "regionalBuildingAgeSourceUrl": "https://iestadis.edatos.io/statistical-visualizer/visualizer/data.html?agencyId=IECM&resourceId=307_000016&resourceType=dataset&version=~latest",
        "methodologyNote": (
            "Precio estimado promedio (€/m²) de vivienda de segunda mano por distrito. "
            "Es una estimación modelizada aplicada a una cesta de referencia; no es la media "
            "aritmética de las compraventas del trimestre ni un precio de oferta. "
            "Este dataset no desglosa por tipología ni superficie."
        ),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Actualizado {OUT}: distritos {len(records)}, tipología/superficie {len(regional_typology)}, antigüedad {len(regional_age)}, último {latest}, bytes {byte_count + typology_bytes + age_bytes + zone_bytes}")

if __name__ == "__main__":
    main()
