import urllib.request, io
from openpyxl import load_workbook
url="https://www.madrid.es/UnidadesDescentralizadas/UDCEstadistica/Nuevaweb/Edificaci%C3%B3n%20y%20Vivienda/Mercado%20de%20la%20Vivienda/Compra-Venta%20de%20vivienda/registral/E3210626.xlsx"
req=urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0"})
raw=urllib.request.urlopen(req,timeout=60).read()
print("BYTES",len(raw))
wb=load_workbook(io.BytesIO(raw),data_only=True,read_only=True)
print("SHEETS",wb.sheetnames)
for ws in wb.worksheets:
 print("SHEET",ws.title,"DIM",ws.max_row,ws.max_column)
 for row in ws.iter_rows(min_row=1,max_row=min(ws.max_row,28),values_only=True):
  print(repr(row))
