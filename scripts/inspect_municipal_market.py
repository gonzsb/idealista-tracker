#!/usr/bin/env python3
"""Inspect the official Madrid municipal registry-price workbook structure.\n\nTriggered automatically after the workflow is installed.\n"""
import json
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from openpyxl import load_workbook
from io import BytesIO

URL = "https://www.madrid.es/UnidadesDescentralizadas/UDCEstadistica/Nuevaweb/Edificaci%C3%B3n%20y%20Vivienda/Mercado%20de%20la%20Vivienda/Compra-Venta%20de%20vivienda/registral/E3210626.xlsx"
req = urllib.request.Request(URL, headers={"User-Agent":"Mozilla/5.0 ViviendaTracker/1.0"})
with urllib.request.urlopen(req, timeout=60) as response:
    raw = response.read()
wb = load_workbook(BytesIO(raw), read_only=True, data_only=True)
result = {"sourceUrl": URL, "fetchedAt": datetime.now(timezone.utc).isoformat(),
          "bytes": len(raw), "sheets": []}
for ws in wb.worksheets:
    rows=[]
    for row in ws.iter_rows(min_row=1, max_row=min(ws.max_row or 30, 35), values_only=True):
        rows.append([str(v) if v is not None else None for v in row[:18]])
    result["sheets"].append({"name":ws.title,"maxRow":ws.max_row,"maxColumn":ws.max_column,"preview":rows})
Path("data/municipal-market-inspection.json").write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print("Workbook bytes:",len(raw),"sheets:",[(s["name"],s["maxRow"],s["maxColumn"]) for s in result["sheets"]])
