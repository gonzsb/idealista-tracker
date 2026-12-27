"use strict";
(()=>{
 const storageKey="idealista-tracker/favoritos/v1",preferenceKey="idealista-tracker/intelligence/v1";
 const root=document.getElementById("property-valuation");
 if(!root||!window.PropertyValuation||!window.PropertyOpportunity)return;
 const $=s=>root.querySelector(s),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const money=v=>v==null?"—":new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR",maximumFractionDigits:0}).format(v);
 let registral=null,history=null,selected="",model={negotiationPct:5,feesPct:10,reform:0,assessments:0,downsidePct:8,upsidePct:8};
 const section=document.createElement("section");section.className="opportunity-shell";section.id="property-opportunity";root.after(section);
 function local(){let state={},prefs={};try{state=JSON.parse(localStorage.getItem(storageKey)||'{"items":[]}');prefs=JSON.parse(localStorage.getItem(preferenceKey)||"{}")}catch{}return {state,prefs};}
 function listings(){const {state,prefs}=local();return (state.items||[]).filter(r=>r.type==="inmueble"&&r.active).map(r=>({...r,privateData:prefs.rows?.[r.type+"/"+r.id]||{}}));}
 function assess(r,all){const {prefs}=local();return PropertyValuation.assess(r,r.privateData,registral,history,prefs.valuationSettings||{},all);}
 function readModel(){const {prefs}=local();return {...model,...(prefs.opportunitySettings||{})};}
 function saveModel(next){model=next;const {prefs}=local();prefs.opportunitySettings={...model};localStorage.setItem(preferenceKey,JSON.stringify(prefs));}
 function field(label,key,value,step="0.5"){return '<label>'+label+'<input type="number" min="0" step="'+step+'" data-op="'+key+'" value="'+esc(value)+'"></label>';}
 function render(){
  const all=listings();model=readModel();
  if(!all.some(x=>x.type+"/"+x.id===selected))selected=all[0]?all[0].type+"/"+all[0].id:"";
  const chosen=all.find(x=>x.type+"/"+x.id===selected),a=chosen?assess(chosen,all):null;
  const result=a?PropertyOpportunity.calculate({valuation:a.valuation,asking:a.price,feesPct:model.feesPct,negotiationPct:model.negotiationPct,reform:chosen.privateData.reformCost??model.reform,assessments:chosen.privateData.assessments??model.assessments,downsidePct:model.downsidePct,upsidePct:model.upsidePct}):null;
  section.innerHTML='<header class="op-head"><div><small>ACQUISITION INTELLIGENCE</small><h2>Analizador de oportunidades</h2><p>Precio objetivo, negociación y coste total de adquisición por escenario.</p></div><span class="op-private">Datos privados · navegador</span></header>'+
   (all.length?'<div class="op-select"><label>Vivienda<select id="op-listing">'+all.map(x=>'<option value="'+esc(x.type+"/"+x.id)+'" '+(x.type+"/"+x.id===selected?"selected":"")+'>'+esc(x.title)+'</option>').join("")+'</select></label></div>':'<p>No hay favoritos activos que puedan analizarse.</p>')+
   (a&&result?.valid?'<div class="op-context"><div><small>VALORACIÓN CENTRAL</small><strong>'+money(a.valuation)+'</strong><span>Confianza '+esc(a.confidence)+' · '+a.confidenceScore+'/100</span></div><div><small>PRECIO ANUNCIADO</small><strong>'+money(a.price)+'</strong><span>'+ (a.deviation==null?"Desviación no disponible":(a.deviation>0?"+":"")+a.deviation.toFixed(1)+"% frente al valor central")+'</span></div></div>'+
   '<div class="op-body"><div class="op-assumptions"><h3>Hipótesis editables</h3><p>Los parámetros son escenarios de trabajo, no predicciones ni ofertas automáticas.</p><div class="op-fields">'+field("Descuento objetivo sobre valoración (%)","negotiationPct",model.negotiationPct)+field("Gastos de compra (%)","feesPct",model.feesPct)+field("Reforma estimada (€)","reform",chosen.privateData.reformCost??model.reform,"100")+field("Derramas (€)","assessments",chosen.privateData.assessments??model.assessments,"100")+field("Escenario conservador: ajuste (%)","downsidePct",model.downsidePct)+field("Escenario optimista: ajuste (%)","upsidePct",model.upsidePct)+'</div><button type="button" id="op-save">Guardar hipótesis</button></div>'+
   '<div class="op-offer"><small>PRECIO OBJETIVO DE OFERTA</small><strong>'+money(result?.targetOffer)+'</strong><p>'+(result?.discountToAskingPct>=0?'Descuento objetivo sobre anuncio: ':'Prima sobre anuncio: ')+Math.abs(result?.discountToAskingPct||0).toFixed(1)+'% · '+money(Math.abs(result?.askingGap||0))+'</p><p class="op-caution">No es una tasación ni una recomendación automática. Ajusta el objetivo a la urgencia del vendedor, estado real, financiación y comparables verificables.</p></div></div>'+
   '<h3 class="op-scenarios-title">Coste total estimado por escenario</h3><div class="op-scenarios">'+result.scenarios.map((s,i)=>'<article class="op-card '+(i===1?'op-central':'')+'"><small>'+s.name.toUpperCase()+'</small><strong>'+money(s.totalCost)+'</strong><p>Oferta modelizada: <b>'+money(s.offerPrice)+'</b></p><p>Valor de referencia: '+money(s.referenceValue)+'</p><p>Gastos de compra: '+money(s.purchaseCosts)+'</p><p>Reforma + derramas: '+money(s.reform+s.assessments)+'</p><span>'+esc(s.description)+'</span></article>').join("")+'</div>'+
   '<p class="op-footnote">Cálculo: oferta objetivo × (1 + gastos %) + reforma + derramas. Los escenarios conservador y optimista modifican proporcionalmente tanto el valor de referencia como el precio de oferta. No incluyen financiación, intereses, mudanza, impuestos adicionales no incorporados al porcentaje ni costes de mantenimiento. Si la confianza de la valoración es baja, el precio objetivo debe tratarse como provisional.</p>'+
   (a?.confidence==="Baja"?'<p class="op-warning">La valoración tiene confianza baja. Completa los datos pendientes y valida comparables antes de utilizar el precio objetivo en una negociación.</p>':""):"");
  section.querySelector("#op-listing")?.addEventListener("change",e=>{selected=e.target.value;render()});
  section.querySelector("#op-save")?.addEventListener("click",()=>{const next={...model};section.querySelectorAll("[data-op]").forEach(el=>{const n=Number(el.value);if(Number.isFinite(n))next[el.dataset.op]=n;});next.negotiationPct=Math.min(30,next.negotiationPct);next.feesPct=Math.min(30,next.feesPct);next.downsidePct=Math.min(40,next.downsidePct);next.upsidePct=Math.min(40,next.upsidePct);saveModel(next);render()});
 }
 Promise.all([fetch("data/registral-madrid-secondary.json").then(r=>r.ok?r.json():null),fetch("data/registral-district-history-secondary.json").then(r=>r.ok?r.json():null)]).then(([a,b])=>{registral=a;history=b;render()}).catch(render);
})();
