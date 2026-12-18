#!/usr/bin/env python3
"""Probe official IECM statistical-resource endpoints for dataset 307_000013.\n\nTemporary connectivity validation.\n"""
import urllib.request
from urllib.error import HTTPError, URLError

BASES = [
 "https://iestadis.edatos.io/apis/statistical-resources/v1.0/datasets/IECM/307_000013/1.0.csv",
 "https://iestadis.edatos.io/statistical-resources/v1.0/datasets/IECM/307_000013/1.0.csv",
 "https://iestadis.edatos.io/apis/statistical-resources/latest/datasets/IECM/307_000013/latest.csv",
 "https://iestadis.edatos.io/statistical-resources/latest/datasets/IECM/307_000013/latest.csv",
 "https://iestadis.edatos.io/apis/statistical-resources/v1.0/datasets/IECM/307_000013/latest.csv",
 "https://iestadis.edatos.io/statistical-resources/v1.0/datasets/IECM/307_000013/latest.csv",
]
for url in BASES:
    req=urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0","Accept":"text/csv,application/json,*/*"})
    try:
        with urllib.request.urlopen(req,timeout=30) as r:
            body=r.read(1200)
            print("OK",r.status,r.headers.get("Content-Type"),r.geturl(),repr(body[:500]))
    except HTTPError as e:
        print("HTTP",e.code,url,repr(e.read(300)))
    except Exception as e:
        print("ERR",url,type(e).__name__,str(e))
