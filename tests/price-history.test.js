"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const H=require("../price-history-engine");
const now=Date.parse("2026-12-27T12:00:00Z");
test("detecta rebajas, subidas, variación neta y señal de negociación",()=>{
 const r=H.analyze({price:280000,from:false,first:"2026-10-01T00:00:00Z",membershipAt:"2026-10-01T00:00:00Z",history:[
  {at:"2026-10-01T00:00:00Z",price:300000,from:false},{at:"2026-11-01T00:00:00Z",price:290000,from:false},{at:"2026-12-01T00:00:00Z",price:285000,from:false},{at:"2026-12-20T00:00:00Z",price:280000,from:false}
 ]},now);
 assert.equal(r.drops,3);assert.equal(r.raises,0);assert.equal(r.netDelta,-20000);
 assert.ok(Math.abs(r.netDeltaPct+6.6666666667)<1e-8);assert.equal(r.negotiationSignal,"Varias rebajas registradas");
 assert.equal(r.daysSinceLastDrop,7);assert.equal(r.events.length,4);
});
test("no mezcla precios desde con precios cerrados ni registra cambio artificial",()=>{
 const r=H.analyze({price:250000,from:false,membershipAt:"2026-12-01T00:00:00Z",history:[
  {at:"2026-12-01T00:00:00Z",price:250000,from:true},{at:"2026-12-10T00:00:00Z",price:250000,from:false}
 ]},now);
 assert.equal(r.drops,0);assert.equal(r.raises,0);assert.equal(r.priceChanges,0);
 assert.equal(r.events[1].kind,"type-change");assert.equal(r.netDelta,null);
});
test("separa el ciclo actual al volver a favoritos",()=>{
 const r=H.analyze({price:190000,from:false,first:"2026-01-01T00:00:00Z",membershipAt:"2026-12-01T00:00:00Z",history:[
  {at:"2026-01-01T00:00:00Z",price:220000,from:false},{at:"2026-02-01T00:00:00Z",price:200000,from:false},
  {at:"2026-12-01T00:00:00Z",price:195000,from:false},{at:"2026-12-20T00:00:00Z",price:190000,from:false}
 ]},now);
 assert.equal(r.observations,2);assert.equal(r.initialPrice,195000);assert.equal(r.netDelta,-5000);assert.equal(r.daysInFavorites,26);
});
test("no inventa días anunciada ni historial verificado para inventario manual",()=>{
 const r=H.analyze({price:350000,from:false,first:"2026-12-01T00:00:00Z",membershipAt:"2026-12-01T00:00:00Z",history:[]},now);
 assert.equal(r.hasVerifiedHistory,false);assert.equal(r.observations,0);assert.equal(r.initialPrice,350000);assert.equal(r.daysInFavorites,26);
 assert.equal(r.negotiationSignal,"Historial insuficiente");
});
test("ignora eventos malformados y protege métricas cuando no hay precio",()=>{
 const r=H.analyze({price:null,history:[{at:"bad",price:200000},{at:"2026-12-01",price:-1}]},now);
 assert.equal(r.events.length,0);assert.equal(r.currentPrice,null);assert.equal(r.netDelta,null);
});
