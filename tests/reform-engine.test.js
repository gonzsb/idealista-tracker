"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const R=require("../reform-engine");
test("estima bandas de coste para una reforma integral y suma indirectos",()=>{
 const x=R.estimate({area:90,scope:"integral",quality:"standard",contingencyPct:10,softCostsPct:12,taxPct:0});
 assert.equal(x.valid,true);assert.equal(x.ratePerM2.base,900);
 assert.ok(x.totals.low<x.totals.base&&x.totals.base<x.totals.high);
 assert.ok(Math.abs(x.totals.base-90*900*1.1*1.12)<1e-8);
 assert.equal(x.breakdown.length,7);
});
test("calidad y contingencia afectan el coste de forma monotónica",()=>{
 const a=R.estimate({area:75,scope:"partial",quality:"economical",contingencyPct:0,softCostsPct:0});
 const b=R.estimate({area:75,scope:"partial",quality:"standard",contingencyPct:10,softCostsPct:12});
 const c=R.estimate({area:75,scope:"partial",quality:"high",contingencyPct:20,softCostsPct:15});
 assert.ok(a.totals.base<b.totals.base&&b.totals.base<c.totals.base);
});
test("recomienda alcance según estado sin forzar la selección del usuario",()=>{
 assert.equal(R.recommendedScope("a reformar"),"integral");
 assert.equal(R.recommendedScope("para actualizar"),"partial");
 assert.equal(R.recommendedScope("buen estado"),"cosmetic");
 assert.equal(R.recommendedScope("sin confirmar"),"partial");
});
test("rechaza superficies inválidas y limita porcentajes",()=>{
 assert.equal(R.estimate({area:0}).valid,false);
 assert.equal(R.estimate({area:1200}).valid,false);
 const x=R.estimate({area:50,scope:"premium",contingencyPct:90,softCostsPct:90,taxPct:90});
 assert.equal(x.contingencyPct,30);assert.equal(x.softCostsPct,35);assert.equal(x.taxPct,30);
});
test("devuelve desglose indicativo cuya suma es el coste directo base",()=>{
 const x=R.estimate({area:80,scope:"integral",quality:"standard",contingencyPct:0,softCostsPct:0,taxPct:0});
 const sum=x.breakdown.reduce((a,b)=>a+b.cost,0);
 assert.ok(Math.abs(sum-x.direct.base)<1e-8);
});

test("publica fuentes y declara el nivel de evidencia de cada alcance",()=>{
 const x=R.estimate({area:80,scope:"integral"});
 assert.ok(x.sources.length>=5);
 assert.match(x.rateConfidence,/referencias públicas/);
 const p=R.estimate({area:40,scope:"partial"});
 assert.match(p.rateConfidence,/baja/);
});
test("las bandas integrales revisadas quedan dentro de las referencias madrileñas consultadas",()=>{
 assert.deepEqual([R.rates.integral.low,R.rates.integral.base,R.rates.integral.high],[650,900,1300]);
 assert.deepEqual([R.rates.premium.low,R.rates.premium.base,R.rates.premium.high],[1100,1450,1900]);
});

test("registra el caso real de Edgar Neville como referencia por m² útil sin mezclarlo con tarifas construidas",()=>{ const c=R.caseStudy; assert.equal(c.usefulArea,100); assert.equal(c.totalCost,100000); assert.equal(c.observedCostPerUsefulM2,1000); const p=R.projectCaseStudy(120); assert.equal(p.valid,true); assert.equal(p.projectedCost,120000); assert.match(p.warning,/un único caso/); assert.equal(R.projectCaseStudy(0).valid,false); });
