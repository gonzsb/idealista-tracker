#!/usr/bin/env python3
"""Inspect official IECM IPVCM estimated-price dataset 307_000013."""
import csv, io, urllib.request
URL="https://iestadis.edatos.io/statistical-resources/v1.0/datasets/IECM/307_000013/1.0.csv"
req=urllib.request.Request(URL,headers={"User-Agent":"ViviendaTracker/1.0","Accept":"text/csv"})
with urllib.request.urlopen(req,timeout=60) as response:
    raw=response.read()
text=raw.decode("utf-8-sig")
rows=list(csv.DictReader(io.StringIO(text)))
print("HTTP 200; bytes",len(raw),"records",len(rows))
print("FIELDS",list(rows[0]) if rows else [])
for field in (list(rows[0]) if rows else []):
    vals=sorted({row.get(field,"") for row in rows})
    print("DIM",field,"unique",len(vals),"values",vals[:60])
print("SAMPLE",rows[:12])
