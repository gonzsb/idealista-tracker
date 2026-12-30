"use strict";
(function(root){
 const DAY=86400000;
 const validDate=value=>{const n=Date.parse(value);return Number.isFinite(n)?n:null;};
 const moneyValue=value=>Number.isFinite(Number(value))&&value!==null&&value!==""&&Number(value)>0?Number(value):null;
 const roundDays=(from,to)=>Math.max(0,Math.floor((to-from)/DAY));
 function analyze(row,now=Date.now()){
  const source=Array.isArray(row?.history)?row.history:[];
  const history=source.map((p,index)=>({at:validDate(p.at),price:moneyValue(p.price),from:p.from===true,index}))
   .filter(p=>p.at!==null&&p.price!==null).sort((a,b)=>a.at-b.at||a.index-b.index);
  const membershipAt=validDate(row?.membershipAt)||validDate(row?.first)||history[0]?.at||null;
  const firstObservedAt=validDate(row?.first)||history[0]?.at||null;
  const cycle=history.filter(p=>membershipAt===null||p.at>=membershipAt);
  const events=[];
  let previous=null,drops=0,raises=0,lastDrop=null,lastChange=null;
  for(const point of cycle){
   if(!previous) events.push({...point,kind:"initial",delta:null,deltaPct:null,label:point.from?"Precio inicial «desde»":"Precio inicial observado"});
   else if(point.from!==previous.from){
    events.push({...point,kind:"type-change",delta:null,deltaPct:null,label:point.from?"Pasa a precio «desde»":"Deja de ser precio «desde»"});
    lastChange=point;
   }else if(point.price!==previous.price){
    const delta=point.price-previous.price,deltaPct=delta/previous.price*100,kind=delta<0?"drop":"raise";
    if(delta<0){drops++;lastDrop={...point,delta,deltaPct};}else raises++;
    lastChange={...point,delta,deltaPct};
    events.push({...point,kind,delta,deltaPct,label:delta<0?"Bajada de precio":"Subida de precio"});
   }
   previous=point;
  }
  const currentPrice=moneyValue(row?.price),currentFrom=row?.from===true;
  const lastRecorded=cycle.at(-1)||null;
  const latestPrice=currentPrice??lastRecorded?.price??null;
  let initial=cycle[0]||null;
  if(!initial&&currentPrice!==null)initial={price:currentPrice,from:currentFrom,at:validDate(row?.seen)||membershipAt};
  let netDelta=null,netDeltaPct=null;
  if(initial&&latestPrice!==null&&initial.from===currentFrom){
   netDelta=latestPrice-initial.price;netDeltaPct=initial.price?netDelta/initial.price*100:null;
  }
  const currentCycleDays=membershipAt===null?null:roundDays(membershipAt,now);
  const daysSinceLastChange=lastChange?roundDays(lastChange.at,now):null;
  const daysSinceLastDrop=lastDrop?roundDays(lastDrop.at,now):null;
  const hasVerifiedHistory=cycle.length>0;
  const negotiationSignal=!hasVerifiedHistory?"Historial insuficiente":drops>=2?"Varias rebajas registradas":lastDrop&&daysSinceLastDrop<=30?"Bajada reciente":drops===1?"Una rebaja registrada":"Sin rebajas registradas";
  return {hasVerifiedHistory,events,observations:cycle.length,priceChanges:drops+raises,drops,raises,initialPrice:initial?.price??null,currentPrice:latestPrice,netDelta,netDeltaPct,lastDrop,lastChange,daysSinceLastDrop,daysSinceLastChange,daysInFavorites:currentCycleDays,firstObservedAt,membershipAt,negotiationSignal,from:currentFrom};
 }
 const api={analyze};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 root.PropertyPriceHistory=api;
})(typeof globalThis!=="undefined"?globalThis:this);
