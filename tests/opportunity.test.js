"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const O=require("../opportunity-engine");
test("calcula oferta objetivo y brecha frente al anuncio",()=>{
 const r=O.calculate({valuation:400000,asking:430000,negotiationPct:5,feesPct:10,reform:20000,assessments:5000,downsidePct:8,upsidePct:8});
 assert.equal(r.valid,true);assert.equal(r.targetOffer,380000);assert.ok(Math.abs(r.discountToAskingPct-11.6279069767)<1e-8);
});
test("calcula coste total de adquisición por escenario",()=>{
 const r=O.calculate({valuation:400000,asking:430000,negotiationPct:5,feesPct:10,reform:20000,assessments:5000,downsidePct:10,upsidePct:10});
 assert.equal(r.scenarios[1].offerPrice,380000);assert.equal(r.scenarios[1].purchaseCosts,38000);assert.equal(r.scenarios[1].totalCost,443000);
 assert.ok(r.scenarios[0].totalCost<r.scenarios[1].totalCost);assert.ok(r.scenarios[2].totalCost>r.scenarios[1].totalCost);
});
test("limita hipótesis extremas y rechaza precios ausentes",()=>{
 const r=O.calculate({valuation:100000,asking:120000,negotiationPct:99,feesPct:80,reform:0,assessments:0});
 assert.equal(r.assumptions.negotiationPct,30);assert.equal(r.assumptions.feesPct,30);
 assert.equal(O.calculate({valuation:null,asking:100000}).valid,false);
});
