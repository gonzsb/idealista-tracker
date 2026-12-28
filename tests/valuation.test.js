"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const V=require("../valuation-engine");
const registral={referenceYear:2025,provenance:{publisher:"Fuente secundaria",warning:"No es tasación."},records:[
 {neighbourhood:"Prosperidad",district:"Chamartín",year:2025,priceSecondHandEurM2:7000,priceNewBuildEurM2:null,transactions:451}
]};
const history={records:[{district:"Chamartín",series:[{year:2020,priceUsedEurM2:5000},{year:2024,priceUsedEurM2:6500},{year:2025,priceUsedEurM2:7000}]}]};
const listing={id:"1234567",type:"inmueble",title:"Piso en Prosperidad",price:420000,size:60,rooms:2,active:true,from:false};
test("detecta Prosperidad y distrito Chamartín",()=>{
 const z=V.detectNeighbourhood("Piso en Prosperidad, Madrid",registral.records);
 assert.equal(z.name,"Prosperidad");assert.equal(z.district,"Chamartín");
});
test("detecta barrios de Ciudad Lineal",()=>{
 for(const n of ["Atalaya","Colina","Costillares","San Pascual","San Juan Bautista","La Concepción","Quintana","Pueblo Nuevo","Ventas"]){
  const z=V.detectNeighbourhood("Vivienda en "+n,registral.records);
  assert.equal(z.name,n);
  assert.equal(z.district,"Ciudad Lineal");
 }
});
test("extrae planta, exterior/interior, ascensor y terraza",()=>{
 const a=V.parseListingAttributes("3ª planta exterior con ascensor y terraza");
 assert.match(a.floorText,/3/);assert.equal(a.exterior,true);assert.equal(a.elevator,true);assert.equal(a.terrace,true);
 assert.equal(V.parseListingAttributes("bajo interior sin ascensor").elevator,false);
 assert.equal(V.parseListingAttributes("bajo interior sin ascensor").exterior,false);
});
test("usa referencia registral cuando no hay muestra comparable",()=>{
 const a=V.assess(listing,{zone:"Prosperidad"},registral,history,{minComparables:3},[]);
 assert.equal(a.registralUnit,7000);assert.equal(a.baseUnit,7000);assert.equal(a.method,"registral por barrio");assert.equal(a.confidence,"Media");
 assert.equal(a.trend.year,2025);assert.ok(a.trend.priceYoYPct>0);
});
test("combina comparables propios con referencia registral y aplica hipótesis visibles",()=>{
 const peers=[6800,7200,7400].map((unit,i)=>({id:String(2000000+i),type:"inmueble",price:unit*60,size:60,active:true,from:false,privateData:{zone:"Prosperidad"}}));
 const a=V.assess(listing,{zone:"Prosperidad",exterior:true,adjustments:{exterior:2,condition:3}},registral,history,{registralWeight:70,comparablesWeight:30,minComparables:3},peers);
 assert.equal(a.compN,3);assert.equal(a.compUnit,7200);assert.equal(a.baseUnit,7060);
 assert.equal(a.adjustmentTotal,5);assert.equal(a.adjustedUnit,7413);
 assert.equal(a.compWeightPct,30);assert.equal(a.confidence,"Alta");assert.equal(a.verdict,"Barato");
});
test("no inventa valoración cuando faltan referencias",()=>{
 const unknownListing={...listing,title:"Piso en Madrid"};
 const a=V.assess(unknownListing,{},null,null,{minComparables:3},[]);
 assert.equal(a.valuation,null);assert.equal(a.verdict,"Faltan datos");assert.ok(a.missing.includes("Confirmar barrio y distrito"));
});
test("el valor y la desviación usan superficie construida y precio anunciado",()=>{
 const a=V.assess(listing,{zone:"Prosperidad"},registral,history,{minComparables:3},[]);
 assert.equal(a.valuation,420000);assert.equal(a.deviation,0);assert.equal(a.verdict,"En precio");
});

test("pondera comparables por similitud de superficie, antigüedad, planta, exterioridad y estado",()=>{
 const subject={...listing,privateData:{zone:"Prosperidad",year:1970,floor:"2ª planta",exterior:true,condition:"buen estado",latitude:40.45,longitude:-3.67}};
 const peers=[
  {id:"3000001",type:"inmueble",price:7200*60,size:60,active:true,from:false,privateData:{zone:"Prosperidad",year:1972,floor:"2ª planta",exterior:true,condition:"buen estado",latitude:40.4502,longitude:-3.6702}},
  {id:"3000002",type:"inmueble",price:9000*60,size:60,active:true,from:false,privateData:{zone:"Prosperidad",year:2005,floor:"8ª planta",exterior:false,condition:"reformado",latitude:40.46,longitude:-3.68}},
  {id:"3000003",type:"inmueble",price:6800*60,size:60,active:true,from:false,privateData:{zone:"Prosperidad",year:1971,floor:"2ª planta",exterior:true,condition:"buen estado",latitude:40.4501,longitude:-3.6701}}
 ];
 const a=V.assess(subject,subject.privateData,registral,history,{minComparables:2,comparablesWeight:30},peers);
 assert.equal(a.compN,3);
 assert.ok(a.compDetails[0].score>a.compDetails[1].score);
 assert.ok(a.compDetails[0].distanceKm<1);
 assert.ok(a.compQuality>0.5);
 assert.equal(a.compUnit,7200);
});
test("no penaliza por atributos ausentes: cobertura parcial explícita",()=>{
 const a=V.assess(listing,{zone:"Prosperidad"},registral,history,{minComparables:1},[
  {id:"4000001",type:"inmueble",price:7000*60,size:60,active:true,from:false,privateData:{zone:"Prosperidad"}}
 ]);
 assert.equal(a.compN,1);
 assert.equal(a.compDetails[0].coverage,0.5);
});

test("interpreta correctamente plantas numéricas y niveles bajos",()=>{
 assert.equal(V.numericFloor("4ª planta"),4);
 assert.equal(V.numericFloor("12º"),12);
 assert.equal(V.numericFloor("entresuelo"),0.5);
 assert.equal(V.numericFloor("bajo"),0);
 assert.equal(V.numericFloor("planta sin confirmar"),null);
});
test("no mezcla comparables sin barrio cuando la vivienda tampoco tiene barrio",()=>{
 const unknown={...listing,title:"Piso en Madrid"};
 const peers=[{id:"5000001",type:"inmueble",price:600000,size:60,active:true,from:false,privateData:{}}];
 const a=V.assess(unknown,{},null,null,{minComparables:1},peers);
 assert.equal(a.compN,0);
 assert.equal(a.compUnit,null);
 assert.equal(a.valuation,null);
});
