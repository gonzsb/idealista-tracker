"use strict";
(function(root){
 const RATES={
  cosmetic:{label:"Puesta a punto / cosmética",low:180,base:260,high:380,shares:[["Pintura y acabados",.25],["Suelos y revestimientos",.3],["Carpintería y herrajes",.25],["Iluminación",.1],["Varios",.1]]},
  partial:{label:"Reforma parcial",low:400,base:600,high:850,shares:[["Cocina y/o baños",.4],["Electricidad y fontanería",.2],["Suelos y revestimientos",.15],["Carpintería",.1],["Pintura y albañilería",.15]]},
  integral:{label:"Reforma integral estándar",low:650,base:900,high:1300,shares:[["Demoliciones y albañilería",.12],["Cocina",.16],["Baños",.16],["Electricidad y fontanería",.22],["Ventanas y carpintería",.12],["Suelos y revestimientos",.12],["Pintura y acabados",.1]]},
  premium:{label:"Reforma integral alta calidad",low:1100,base:1450,high:1900,shares:[["Demoliciones y albañilería",.1],["Cocina de alta gama",.2],["Baños",.16],["Instalaciones y climatización",.2],["Ventanas y carpintería",.14],["Suelos y revestimientos",.12],["Pintura y acabados",.08]]}
 };
 const SOURCES=[
  {name:"Cathedral Group · precios reforma integral Madrid 2026",url:"https://cathedralgroup.es/blog/precio-reforma-integral-madrid-2026",scope:"integral",note:"650–950 €/m² estándar; 950–1.250 €/m² premium; 1.250–1.900 €/m² alto standing; sin IVA."},
  {name:"Capital Reformas · precios reformas Madrid 2026",url:"https://capitalreformas.es/presupuestos-reformas/",scope:"integral",note:"450–650 €/m² básico; 700–900 €/m² medio; 1.000–1.500 €/m² alto; sin IVA."},
  {name:"Grupo Conerys · reforma integral Madrid",url:"https://grupoconerys.es/antes-despues-reformas-madrid/",scope:"integral",note:"520–650 €/m² económico; 700–950 €/m² medio; 1.000–1.400 €/m² alto; antes de IVA."},
  {name:"GTI Arquitectos · precio reforma integral",url:"https://gtiarquitectos.com/precio-arquitectura/precio-reforma-integral/",scope:"integral",note:"Desde 750 €/m² para calidades medias; sin IVA, proyecto y tasas aparte."},
  {name:"Reformadísimo · reforma integral Madrid",url:"https://www.reformadisimo.es/reformas-integrales-madrid",scope:"integral",note:"900–1.200 €/m²; sin IVA; describe doce capítulos habituales y exclusiones."},
  {name:"MULTI DIRECT · reformas Madrid",url:"https://multidirect.es/reformas-madrid/",scope:"partial",note:"Integral 450–800 €/m², IVA incluido; baño 4.000–8.000 € y cocina 6.000–12.000 €. No comparable directamente por tratamiento fiscal."}
 ];
 const CASE_STUDY={id:"madrid-edgar-neville-redistribution-2026",location:"Calle Edgar Neville, Madrid",floor:4,bedrooms:4,bathrooms:2,usefulArea:100,totalCost:100000,scope:"Reforma integral con redistribución intensiva: demolición de tabiques interiores y reorganización de habitaciones, baños, salón y cocina",observedCostPerUsefulM2:1000,quality:"No documentada",taxAndFees:"No desglosados; se desconoce si el total incluye IVA, proyecto, licencias y honorarios",evidence:"Un único caso real comunicado por el usuario; coste ejecutado declarado, sin factura ni desglose auditados."};
 const QUALITY={economical:{label:"Económica",factor:.85},standard:{label:"Estándar",factor:1},high:{label:"Alta",factor:1.25}};
 const num=(v,d)=>v===null||v===""||v===undefined?d:Number(v);
 const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
 function recommendedScope(condition){
  const c=String(condition||"").toLowerCase();
  if(c==="a reformar")return "integral";
  if(c==="para actualizar")return "partial";
  if(c==="buen estado"||c==="reformado"||c==="obra nueva")return "cosmetic";
  return "partial";
 }
 function estimate(input={}){
  const scope=RATES[input.scope]?input.scope:"partial",quality=QUALITY[input.quality]?input.quality:"standard";
  const area=num(input.area,null),contingencyPct=clamp(num(input.contingencyPct,10),0,30);
  const softCostsPct=clamp(num(input.softCostsPct,12),0,35),taxPct=clamp(num(input.taxPct,0),0,30);
  if(!Number.isFinite(area)||area<=0||area>1000)return {valid:false,error:"Introduce una superficie de intervención entre 1 y 1.000 m²."};
  const rate=RATES[scope],factor=QUALITY[quality].factor;
  const multiplier=factor*(1+contingencyPct/100)*(1+softCostsPct/100)*(1+taxPct/100);
  const totals={low:area*rate.low*multiplier,base:area*rate.base*multiplier,high:area*rate.high*multiplier};
  const direct={low:area*rate.low*factor,base:area*rate.base*factor,high:area*rate.high*factor};
  const breakdown=rate.shares.map(([label,share])=>({label,share,cost:direct.base*share}));
  return {valid:true,scope,scopeLabel:rate.label,quality,qualityLabel:QUALITY[quality].label,area,rateConfidence:scope==="integral"||scope==="premium"?"contrastada con referencias públicas, no presupuestos auditados":"baja: faltan referencias públicas homogéneas por m²",sources:SOURCES,ratePerM2:{low:rate.low*factor,base:rate.base*factor,high:rate.high*factor},direct,contingencyPct,softCostsPct,taxPct,totals,contingency:direct.base*contingencyPct/100,softCosts:direct.base*(1+contingencyPct/100)*softCostsPct/100,tax:direct.base*(1+contingencyPct/100)*(1+softCostsPct/100)*taxPct/100,breakdown,recommendedScope:recommendedScope(input.condition),assumptions:"Bandas orientativas de coste directo por m²; no son presupuestos ni precios de contratistas. Los gastos indirectos, contingencia e impuestos son hipótesis editables."};
 }
 function projectCaseStudy(usefulArea){const area=num(usefulArea,null);if(!Number.isFinite(area)||area<=0||area>1000)return {valid:false};return {valid:true,usefulArea:area,observedRate:CASE_STUDY.observedCostPerUsefulM2,projectedCost:area*CASE_STUDY.observedCostPerUsefulM2,referenceArea:CASE_STUDY.usefulArea,referenceCost:CASE_STUDY.totalCost,warning:"Extrapolación lineal de un único caso; no es una banda estadística ni un presupuesto."};}
 const api={estimate,recommendedScope,caseStudy:CASE_STUDY,projectCaseStudy,sources:SOURCES,rates:Object.fromEntries(Object.entries(RATES).map(([k,v])=>[k,{label:v.label,low:v.low,base:v.base,high:v.high}])),quality:QUALITY};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 root.PropertyReform=api;
})(typeof globalThis!=="undefined"?globalThis:this);
