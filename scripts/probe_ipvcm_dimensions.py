#!/usr/bin/env python3
"""Inspect adjacent official IPVCM resources for median, typology and surface.\n\nTemporary validation of public API dimensions.\n"""
import csv,io,urllib.request
for rid in ("307_000014","307_000015","307_000016"):
 url=f"https://iestadis.edatos.io/statistical-resources/v1.0/datasets/IECM/{rid}/1.0.csv"
 req=urllib.request.Request(url,headers={"User-Agent":"ViviendaTracker/1.0","Accept":"text/csv"})
 try:
  with urllib.request.urlopen(req,timeout=60) as response: raw=response.read()
  rows=list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))
  print("RESOURCE",rid,"bytes",len(raw),"records",len(rows),"fields",list(rows[0]) if rows else [])
  for field in (list(rows[0]) if rows else []):
   vals=sorted({r.get(field,"") for r in rows})
   if len(vals)<60: print("DIM",field,len(vals),vals)
   else: print("DIM",field,len(vals),vals[:20])
  print("SAMPLE",rows[:5])
 except Exception as e: print("ERROR",rid,type(e).__name__,str(e))
