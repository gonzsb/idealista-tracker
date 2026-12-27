"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const M=require("../market-comparables-engine");
test("valida datos mínimos y rechaza enlaces inseguros",()=>{
 assert.deepEqual(M.validate({zone:"Prosperidad",price:400000,area:60,status:"asking",url:"javascript:alert(1)"}),["El enlace debe ser HTTP o HTTPS."]);
 assert.equal(M.validate({zone:"Prosperidad",price:400000,area:60,status:"asking",url:"https://example.com"}).length,0);
 assert.ok(M.validate({zone:"Prosperidad",price:400000,area:60,status:"closed_verified"}).some(x=>x.includes("fecha y fuente")));
 assert.equal(M.validate({zone:"Prosperidad",price:400000,area:60,status:"closed_verified",date:"2026-12-27",notes:"Escritura revisada"}).length,0);
});
test("resume anuncios y cierres verificados por separado",()=>{
 const rows=[
  {zone:"Prosperidad",price:400000,area:60,status:"asking"},
  {zone:"Prosperidad",price:420000,area:60,status:"asking"},
  {zone:"Prosperidad",price:390000,area:60,status:"closed_verified"},
  {zone:"Prosperidad",price:500000,area:60,status:"closed_unverified"},
  {zone:"Hispanoamérica",price:300000,area:60,status:"closed_verified"}
 ];
 const s=M.summarize(rows,"Prosperidad");
 assert.equal(s.asking.count,2);assert.ok(Math.abs(s.asking.median-6833.333333333333)<1e-8);
 assert.equal(s.closedVerified.count,1);assert.equal(s.closedVerified.median,6500);
 assert.equal(s.closedUnverified.count,1);assert.equal(s.verifiedTransactions,1);
});
test("normaliza acentos del barrio al agrupar",()=>{
 const s=M.summarize([{zone:"Concepcion",price:300000,area:50,status:"asking"}],"Concepción");
 assert.equal(s.asking.count,1);
});
