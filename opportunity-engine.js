"use strict";
(function(root){
 const finite=v=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v));
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 function calculate(input){
  const valuation=Number(input.valuation),asking=Number(input.asking),feesPct=clamp(Number(input.feesPct)||0,0,30),reform=Math.max(0,Number(input.reform)||0),assessments=Math.max(0,Number(input.assessments)||0),negotiationPct=clamp(Number(input.negotiationPct)||0,0,30);
  const downsidePct=clamp(Number(input.downsidePct??8),0,40),upsidePct=clamp(Number(input.upsidePct??8),0,40);
  if(!finite(valuation)||valuation<=0||!finite(asking)||asking<=0)return {valid:false,errors:["Se necesitan precio anunciado y valoración central positivos."]};
  const targetOffer=valuation*(1-negotiationPct/100);
  const askingGap=asking-targetOffer,discountToAsking=(asking-targetOffer)/asking*100;
  const make=(name,multiplier,description)=>{
   const reference=valuation*multiplier,price=targetOffer*multiplier;
   const purchaseCosts=price*feesPct/100,total=price+purchaseCosts+reform+assessments;
   return {name,description,referenceValue:reference,offerPrice:price,purchaseCosts,reform,assessments,totalCost:total,priceVsValuePct:(price/reference-1)*100};
  };
  return {valid:true,valuation,asking,feesPct,reform,assessments,negotiationPct,targetOffer,askingGap,discountToAskingPct:discountToAsking,
   scenarios:[make("Conservador",1-downsidePct/100,"Valor de referencia reducido; tensión de precio y costes.") ,make("Central",1,"Hipótesis base del modelo."),make("Optimista",1+upsidePct/100,"Valor de referencia superior; escenario favorable, no garantizado.")],
   assumptions:{downsidePct,upsidePct,feesPct,negotiationPct}};
 }
 const api={calculate};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 root.PropertyOpportunity=api;
})(typeof globalThis!=="undefined"?globalThis:this);
