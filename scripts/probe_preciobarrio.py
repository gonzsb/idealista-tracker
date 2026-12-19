#!/usr/bin/env python3
"""Read-only schema probe for PrecioBarrio open-data endpoints. No data is committed."""
import csv, io, json, urllib.request
URLS = [
 "https://sukelly.com/data/preciobarrio-dataset.csv",
 "https://sukelly.com/api/v1/barrio/041.json",
 "https://sukelly.com/api/v1/barrios.json",
]
for url in URLS:
    print("\\n###", url)
    req=urllib.request.Request(url,headers={"User-Agent":"Vivienda-Research/1.0","Accept":"*/*"})
    with urllib.request.urlopen(req,timeout=45) as r:
        raw=r.read()
        print("HTTP",r.status,"bytes",len(raw),"content-type",r.headers.get("Content-Type"))
    if url.endswith(".csv"):
        text=raw.decode("utf-8-sig")
        reader=csv.DictReader(io.StringIO(text))
        print("CSV_HEADERS",reader.fieldnames)
        print("CSV_FIRST_ROW",next(reader,None))
    else:
        obj=json.loads(raw.decode("utf-8"))
        print("TOP_TYPE",type(obj).__name__)
        if isinstance(obj,dict):
            print("TOP_KEYS",list(obj.keys()))
            for k,v in obj.items():
                if isinstance(v,dict) and v:
                    first=next(iter(v.values()))
                    print("DICT_SAMPLE",k,"count",len(v),"sample_keys",list(first.keys()) if isinstance(first,dict) else type(first).__name__)
                elif isinstance(v,list) and v:
                    print("LIST_SAMPLE",k,"count",len(v),"sample_keys",list(v[0].keys()) if isinstance(v[0],dict) else type(v[0]).__name__)
