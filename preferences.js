"use strict";
const preferenceKey="idealista-tracker/intelligence/v1";
const defaults={value:25,location:15,size:15,light:15,condition:10,amenities:10,growth:10};
function validatePreferences(input) {
  if (!input || typeof input!=="object" || Array.isArray(input)) throw Error("Preferencias no válidas.");
  const weights={...defaults,...input.weights};
  for(const k of Object.keys(weights)) {
    if(!(k in defaults) || !Number.isFinite(weights[k]) || weights[k]<0 || weights[k]>100) throw Error("Peso no válido.");
  }
  const home=input.home??null;
  if(home && (!Number.isFinite(home.lat)||!Number.isFinite(home.lon)||Math.abs(home.lat)>90||Math.abs(home.lon)>180)) throw Error("Coordenadas del domicilio no válidas.");
  const rows=input.rows??{};
  if(typeof rows!=="object"||Array.isArray(rows)) throw Error("Fichas privadas no válidas.");
  for(const [key,row] of Object.entries(rows)) {
    if(!/^(inmueble|obra-nueva)\/\d{5,12}$/.test(key)||!row||Array.isArray(row)||typeof row!=="object") throw Error("Ficha privada no válida.");
    for(const k of ["light","condition","amenities","growth"]) if(row[k]!=null && (!Number.isFinite(row[k])||row[k]<0||row[k]>100)) throw Error("Subscore fuera de rango.");
  }
  return {...input,weights,home,rows};
}
function readPreferences() {
  const raw=localStorage.getItem(preferenceKey);
  return validatePreferences(raw?JSON.parse(raw):{});
}
function allocateWeights(weights, locked, key, requested) {
  const others=Object.keys(defaults).filter(k=>k!==key&&!locked[k]);
  const available=100-Object.keys(defaults).reduce((sum,k)=>sum+(k!==key&&locked[k]?weights[k]:0),0);
  const target=others.length?Math.min(requested,available):available;
  const total=others.reduce((sum,k)=>sum+weights[k],0);
  const portions=others.map(k=>({k,v:(available-target)*(total?weights[k]/total:1/others.length)}));
  const result={...weights,[key]:target};
  for(const {k,v} of portions)result[k]=Math.floor(v);
  let remainder=100-Object.values(result).reduce((a,b)=>a+b,0);
  for(const {k} of portions.sort((a,b)=>(b.v%1)-(a.v%1)))if(remainder-->0)result[k]++;
  return result;
}
