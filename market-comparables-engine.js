"use strict";
(function(root){
  const median=values=>{const a=values.filter(Number.isFinite).sort((x,y)=>x-y);if(!a.length)return null;const m=(a.length-1)/2;return(a[Math.floor(m)]+a[Math.ceil(m)])/2;};
  const validStatuses=["asking","closed_verified","closed_unverified","unknown"];
  function validate(record){
    const errors=[];
    if(!String(record.zone||"").trim())errors.push("Indica el barrio.");
    if(!(Number(record.price)>0))errors.push("El precio debe ser mayor que cero.");
    if(!(Number(record.area)>0))errors.push("La superficie construida debe ser mayor que cero.");
    if(!validStatuses.includes(record.status))errors.push("Selecciona el tipo de precio.");
    if(record.url){try{const u=new URL(record.url);if(!["http:","https:"].includes(u.protocol))errors.push("El enlace debe ser HTTP o HTTPS.");}catch{errors.push("El enlace no es válido.");}}\n    if(record.status==="closed_verified"&&(!record.date||(!String(record.url||"").trim()&&!String(record.notes||"").trim())))errors.push("Para marcar un cierre como verificado, añade fecha y fuente o nota de verificación.");
    return errors;
  }
  function summarize(records,zone){
    const target=String(zone||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
    const rows=(records||[]).filter(r=>String(r.zone||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()===target&&Number(r.price)>0&&Number(r.area)>0);
    const unit=r=>Number(r.price)/Number(r.area);
    const group=status=>rows.filter(r=>r.status===status);
    const asking=group("asking"),verified=group("closed_verified"),unverified=group("closed_unverified"),unknown=group("unknown");
    return {zone:zone||null,total:rows.length,asking:{count:asking.length,median:median(asking.map(unit))},closedVerified:{count:verified.length,median:median(verified.map(unit))},closedUnverified:{count:unverified.length,median:median(unverified.map(unit))},unknown:{count:unknown.length,median:median(unknown.map(unit))},verifiedTransactions:verified.length};
  }
  const api={validate,summarize,median,validStatuses};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  root.MarketComparables=api;
})(typeof globalThis!=="undefined"?globalThis:this);
