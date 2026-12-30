"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const Tracker=require("../model.js");
const at=new Date().toISOString();
function backup(item){return {format:Tracker.BACKUP,at,items:[{id:"1234567",type:"inmueble",title:"Piso de prueba",price:300000,size:70,rooms:3,floor:"2ª",from:false,active:true,first:at,seen:at,membershipAt:at,history:[] ,...item}]};}
test("restaura copias antiguas sin exigir los campos nuevos",()=>{
 const restored=Tracker.restore(backup({}));
 assert.equal(restored.items[0].id,"1234567");
 assert.equal(restored.items[0].exterior,null);
 assert.equal(restored.items[0].elevator,null);
});
test("preserva atributos extraídos en la restauración",()=>{
 const restored=Tracker.restore(backup({exterior:true,elevator:false,terrace:true,garage:false}));
 const row=restored.items[0];
 assert.equal(row.exterior,true);assert.equal(row.elevator,false);
 assert.equal(row.terrace,true);assert.equal(row.garage,false);
});
test("aplica lecturas nuevas sin eliminar los atributos capturados",()=>{
 const snapshot={format:Tracker.SNAPSHOT,at,complete:true,total:1,items:[{id:"1234567",type:"inmueble",title:"Piso de prueba",price:300000,size:70,rooms:3,floor:"2ª",exterior:true,elevator:false,terrace:true,garage:false}]};
 const restored=Tracker.apply(Tracker.empty(),snapshot);
 assert.equal(restored.items[0].exterior,true);assert.equal(restored.items[0].elevator,false);
});
