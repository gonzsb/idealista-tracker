"use strict";
/* Explainable Madrid property valuation. All private inputs stay in localStorage. */
(function(root){
  const norm = value => String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const finite = value => Number.isFinite(Number(value)) && value !== "" && value != null;
  const median = values => { const a=values.filter(finite).map(Number).sort((x,y)=>x-y); if(!a.length)return null; const m=(a.length-1)/2; return (a[Math.floor(m)]+a[Math.ceil(m)])/2; };
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const neighbourhoods = [
    ["El Viso","Chamartín"],["Prosperidad","Chamartín"],["Ciudad Jardín","Chamartín"],["Hispanoamérica","Chamartín"],["Nueva España","Chamartín"],
    ["Castilla","Chamartín"],["Bernabéu-Hispanoamérica","Chamartín"],
    ["Atalaya","Ciudad Lineal"],["Colina","Ciudad Lineal"],["Costillares","Ciudad Lineal"],
    ["San Pascual","Ciudad Lineal"],["San Juan Bautista","Ciudad Lineal"],["La Concepción","Ciudad Lineal"],["Quintana","Ciudad Lineal"],
    ["Ventas","Ciudad Lineal"],["Pueblo Nuevo","Ciudad Lineal"],["San Isidro","Carabanchel"],["Lista","Salamanca"]
  ];
  const aliases = new Map([
    ["bernabeu","Hispanoamérica"],["bernabeu hispanoamerica","Hispanoamérica"],["concepcion","La Concepción"],
    ["pinar chamartin","Pinar de Chamartín"],["pinar de chamartin","Pinar de Chamartín"]
  ]);
  function detectNeighbourhood(text, records){
    const source=norm(text), catalog=(records||[]).map(x=>[x.neighbourhood,x.district]).concat(neighbourhoods);
    const candidates=[...new Map(catalog.map(([n,d])=>[norm(n),[n,d]])).values()].sort((a,b)=>norm(b[0]).length-norm(a[0]).length);
    for(const [name,district] of candidates){const n=norm(name);if(n && (source.includes(n) || source.includes(norm(name.replace(/^La /,"")))))return {name,district,method:"coincidencia textual",confidence:"media"};}
    for(const [alias,name] of aliases){if(source.includes(alias)){const hit=candidates.find(x=>x[0]===name);if(hit)return {name:hit[0],district:hit[1],method:"alias",confidence:"media"};}}
    return {name:null,district:null,method:"sin identificar",confidence:"baja"};
  }
  function parseListingAttributes(text){
    const s=String(text||"").toLowerCase();
    const floorMatch=s.match(/(?:planta\s*)?(bajo|entresuelo|semis[oó]tano|[1-9][0-9]?\s*(?:ª|a)?\s*planta|[1-9][0-9]?\s*º)/i);
    const exterior=/\bexterior\b/.test(s)?true:/\binterior\b/.test(s)?false:null;
    const elevator=/\bsin ascensor\b/.test(s)?false:/\b(?:con|dispone de|tiene)\s+ascensor\b|\bascensor\b/.test(s)?true:null;
    const terrace=/\b(?:terraza|terrazas)\b/.test(s)?true:null;
    const garage=/\b(?:garaje|plaza de garaje)\b/.test(s)?true:null;
    return {floorText:floorMatch?.[0]||null,exterior,elevator,terrace,garage};
  }
  function findRecord(name, records){const target=norm(name);return (records||[]).find(x=>norm(x.neighbourhood)===target)||null;}
  function districtTrend(district, history){
    const row=(history?.records||[]).find(x=>norm(x.district)===norm(district));
    if(!row||!Array.isArray(row.series)||row.series.length<2)return null;
    const series=[...row.series].sort((a,b)=>a.year-b.year),last=series.at(-1),prior=series.at(-2),five=series.find(x=>x.year===last.year-5);
    return {district:row.district,year:last.year,priceYoYPct:prior.priceUsedEurM2?((last.priceUsedEurM2/prior.priceUsedEurM2)-1)*100:null,price5yPct:five?.priceUsedEurM2?((last.priceUsedEurM2/five.priceUsedEurM2)-1)*100:null,source:row.sourceUrl||"Histórico distrital secundario",series};
  }
  const numericFloor=value=>{const s=String(value??"").toLowerCase();if(/bajo|semis[oó]tano/.test(s))return 0;if(/entresuelo/.test(s))return 0.5;const m=s.match(/(\d{1,2})/);return m?Number(m[1]):null;};
  const coords=row=>{const d=row.privateData||row;const lat=Number(d.latitude??d.lat),lon=Number(d.longitude??d.lng??d.lon);return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180?{lat,lon}:null;};
  const haversineKm=(a,b)=>{const rad=n=>n*Math.PI/180,dl=rad(b.lat-a.lat),dn=rad(b.lon-a.lon),q=Math.sin(dl/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dn/2)**2;return 6371*2*Math.atan2(Math.sqrt(q),Math.sqrt(1-q));};
  const conditionRank=value=>({"a reformar":0,"para actualizar":1,"buen estado":2,"reformado":3,"obra nueva":4}[norm(value)]??null);
  function comparableSimilarity(subject, candidate){
    const sd=subject.privateData||{},cd=candidate.privateData||{},weights={location:30,size:20,age:10,floor:10,exterior:10,condition:20},parts=[];
    const push=(key,score)=>{if(Number.isFinite(score))parts.push({key,score:clamp(score,0,1),weight:weights[key]});};
    const a=coords(subject),b=coords(candidate);
    if(a&&b){const km=haversineKm(a,b);push("location",Math.exp(-km/1.5));}
    else push("location",1);
    const areaA=Number(subject.size),areaB=Number(candidate.size);
    if(areaA>0&&areaB>0)push("size",Math.max(0,1-Math.abs(Math.log(areaB/areaA))/Math.log(1.25)));
    const yearA=Number(sd.year),yearB=Number(cd.year);
    if(yearA>1800&&yearB>1800)push("age",Math.max(0,1-Math.abs(yearA-yearB)/40));
    const floorA=numericFloor(sd.floor??subject.floor),floorB=numericFloor(cd.floor??candidate.floor);
    if(floorA!=null&&floorB!=null)push("floor",Math.max(0,1-Math.abs(floorA-floorB)/5));
    const extA=sd.exterior??subject.exterior,extB=cd.exterior??candidate.exterior;
    if(typeof extA==="boolean"&&typeof extB==="boolean")push("exterior",extA===extB?1:0);
    const condA=conditionRank(sd.condition),condB=conditionRank(cd.condition);
    if(condA!=null&&condB!=null)push("condition",Math.max(0,1-Math.abs(condA-condB)/4));
    const weight=parts.reduce((s,p)=>s+p.weight,0),score=weight?parts.reduce((s,p)=>s+p.score*p.weight,0)/weight:0;
    return {score,coverage:weight/100,parts};
  }
  function weightedMedian(rows){
    const sorted=rows.filter(x=>Number.isFinite(x.unit)&&x.weight>0).sort((a,b)=>a.unit-b.unit);
    if(!sorted.length)return null;const total=sorted.reduce((s,x)=>s+x.weight,0);let acc=0;
    for(const row of sorted){acc+=row.weight;if(acc>=total/2)return row.unit;}return sorted.at(-1).unit;
  }
  function assess(listing, privateData, registral, districtHistory, settings, allListings){
    const d={...(listing||{}),...(privateData||{})}, s={registralWeight:70,comparablesWeight:30,thresholdPct:5,minComparables:3,...settings};
    const area=Number(listing.size)||0, useful=finite(d.useful)?Number(d.useful):null, price=Number(listing.price)||0;
    const zone=d.zone||detectNeighbourhood([listing.title,listing.location,listing.address].filter(Boolean).join(" "),registral?.records).name;
    const record=findRecord(zone,registral?.records);
    const sourceMetric=listing.type==="obra-nueva"?"priceNewBuildEurM2":"priceSecondHandEurM2";
    const registralUnit=record?.[sourceMetric]??record?.priceAllEurM2??null;
    const comparables=(allListings||[]).filter(x=>x.active&&x.type==="inmueble"&&!x.from&&x.id!==listing.id&&x.price>0&&x.size>0)
      .map(x=>({row:x,zone:(x.privateData||{}).zone||detectNeighbourhood(x.title,registral?.records).name,unit:x.price/x.size}))
      .filter(x=>zone&&norm(x.zone)===norm(zone)&&x.unit>0&&area>0&&Math.abs(x.row.size-area)/area<=.25)
      .map(x=>{const similarity=comparableSimilarity({...listing,privateData:d},{...x.row,privateData:x.row.privateData||{}});return {...x,...similarity,weight:similarity.score*similarity.coverage};})
      .filter(x=>x.weight>0);
    const compUnit=weightedMedian(comparables), compN=comparables.length;
    const compQuality=compN?comparables.reduce((s,x)=>s+x.score,0)/compN:null;
    const compDetails=comparables.map(x=>({id:x.row.id,unit:x.unit,score:x.score,coverage:x.coverage,weight:x.weight,distanceKm:coords({...listing,privateData:d})&&coords(x.row)?haversineKm(coords({...listing,privateData:d}),coords(x.row)):null,parts:x.parts}));
    let baseUnit=null,method="sin referencia",compWeight=0;
    if(finite(registralUnit)&&registralUnit>0){
      if(compN>=Number(s.minComparables)&&finite(compUnit)){
        compWeight=clamp(Number(s.comparablesWeight)/100,0,.5);
        baseUnit=Number(registralUnit)*(1-compWeight)+compUnit*compWeight;
        method="híbrido registral + comparables propios";
      } else {baseUnit=Number(registralUnit);method="registral por barrio";}
    } else if(compN>=Number(s.minComparables)&&finite(compUnit)){baseUnit=compUnit;method="comparables propios (sin referencia registral)";}
    const adjustmentKeys=["floor","exterior","elevator","condition","year","terrace","garage"];
    const adjustments=d.adjustments||{};
    const adjustmentTotal=adjustmentKeys.reduce((sum,k)=>sum+(finite(adjustments[k])?Number(adjustments[k]):0),0);
    const adjustedUnit=finite(baseUnit)?baseUnit*(1+adjustmentTotal/100):null;
    const valuation=adjustedUnit&&area?adjustedUnit*area:null;
    const deviation=valuation&&price?((price/valuation)-1)*100:null;
    const confidenceParts=[
      {key:"barrio",points:20,ok:!!zone},
      {key:"superficie construida",points:15,ok:area>0},
      {key:"precio",points:10,ok:price>0&&!listing.from},
      {key:"comparables",points:30,ok:compN>=Number(s.minComparables)},
      {key:"características",points:15,ok:adjustmentKeys.some(k=>d[k]!=null)||d.exterior!=null||d.elevator!=null},
      {key:"referencia registral",points:10,ok:finite(registralUnit)&&registralUnit>0}
    ];
    const confidenceScore=confidenceParts.reduce((a,x)=>a+(x.ok?x.points:0),0);
    const confidence=confidenceScore>=80?"Alta":confidenceScore>=55?"Media":"Baja";
    const threshold=Number(s.thresholdPct)||5;
    const verdict=!valuation||confidenceScore<55?"Faltan datos":deviation < -threshold?"Barato":deviation > threshold?"Caro":"En precio";
    const spread=confidence==="Alta"?.08:confidence==="Media"?.13:.2;
    const missing=[];
    if(!zone)missing.push("Confirmar barrio y distrito");
    if(!area)missing.push("Confirmar superficie construida");
    if(!price||listing.from)missing.push("Confirmar precio cerrado de la vivienda");
    if(d.useful==null)missing.push("Obtener superficie útil");
    if(d.year==null)missing.push("Año de construcción");
    if(d.exterior==null)missing.push("Confirmar si es exterior o interior");
    if(d.elevator==null)missing.push("Confirmar ascensor");
    if(d.condition==null)missing.push("Estado de conservación");
    if(d.terrace==null)missing.push("Confirmar terraza");
    if(d.community==null)missing.push("Gastos de comunidad");
    if(d.assessments==null)missing.push("Derramas aprobadas o previstas");
    if(compN<Number(s.minComparables))missing.push("Aumentar comparables propios de la misma zona");
    const trend=districtTrend(record?.district,districtHistory);
    const reformCost=finite(d.reformCost)?Number(d.reformCost):0;
    const fees=finite(d.purchaseCostsPct)?Number(d.purchaseCostsPct):0;
    const totalCost=price?price*(1+fees/100)+reformCost+(finite(d.assessments)?Number(d.assessments):0):null;
    return {zone,district:record?.district||detectNeighbourhood(zone,registral?.records).district,price,area,useful,askingUnit:price&&area?price/area:null,
      registralUnit,registralYear:record?.year??registral?.referenceYear??null,registralTransactions:record?.transactions??null,
      registralSource:registral?.provenance?.publisher||"Fuente no identificada",registralFetchedAt:registral?.fetchedAt||null,officialSeriesUrl:registral?.provenance?.officialSeriesUrl||null,registralWarning:registral?.provenance?.warning||"Fuente y metodología pendientes de verificar",
      compUnit,compN,compQuality,compDetails,method,compWeightPct:compWeight*100,baseUnit,adjustmentTotal,adjustments,adjustedUnit,valuation,
      low:valuation?valuation*(1-spread):null,high:valuation?valuation*(1+spread):null,deviation,confidence,confidenceScore,confidenceParts,verdict,missing,trend,totalCost,
      reformCost,community:d.community??null,assessments:d.assessments??null,thresholdPct:threshold};
  }
  const api={detectNeighbourhood,parseListingAttributes,assess,median,neighbourhoods,numericFloor};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  root.PropertyValuation=api;
})(typeof globalThis!=="undefined"?globalThis:this);
