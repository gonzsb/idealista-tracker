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
