"use strict";
const decisionDefaults={budget:850000,peers:5,drop:"3%",layer:"Anuncios",metric:"Coste total",areas:"Hispanoamérica, Nueva España, Ciudad Lineal"};
function purchaseScenario(r,d) {
  const x=d.scenario||{}, p=x.purchase??r.price, size=x.size??r.size, newer=x.newer??(r.type==="obra-nueva"||d.newBuild===true);
  if(!(p>0))return {};
  const base=Math.max(p,x.base||0),rate=x.rate??3,years=x.years??25,loan=p*(1-(x.down??20)/100);
  const taxes=x.tax!=null?base*x.tax/100:newer?p*.10+base*(base<=120000?.004:base<=180000?.005:.0075):base*.06;
  const renovation=(x.ren??0)>0&&!size?null:(x.ren||0)*(size||0);
  const total=renovation==null?null:p+taxes+p*(x.fees??1.5)/100+renovation;
  const n=12*years;
  function payment(annualRate) {
    const m=annualRate/1200;
    return m ? loan*m/-Math.expm1(-n*Math.log1p(m)) : loan/n;
  }
  const monthly=payment(rate), cash=total==null?null:total-loan;
  const running=x.running, housing=running==null?null:monthly+running;
  const stressed=running==null?null:payment(rate+2)+running;
  const remaining=x.savings==null||cash==null?null:x.savings-cash;
  const headroom=x.limit==null||housing==null?null:x.limit-housing;
  return {taxes,renovation,total,cash,monthly,loan,newer,housing,stressed,remaining,headroom};
}
function sessionChanges(items,after,budget,threshold){
 const events=[];
 for(const r of items){
  const put=(at,label)=>{if(at&&at>after)events.push({at,r,label})};
  if(r.history.length&&r.first===r.seen&&r.first===r.history[0].at)put(r.first,"Incorporado a favoritos");
  else if(r.first===r.history[0]?.at)put(r.first,"Primera lectura");
  if(r.membershipAt!==r.first)put(r.membershipAt,r.active?"Vuelve a favoritos":"Sale de favoritos");
  for(let i=1;i<r.history.length;i++){
   const prev=r.history[i-1],next=r.history[i];if(prev.from!==next.from)continue;
   const reduction=prev.price-next.price;if(reduction<=0)continue;
   const crossed=!next.from&&prev.price>budget&&next.price<=budget;
   const important=threshold==="Todas"||(threshold==="20.000 €"?reduction>=20000:reduction/prev.price>=.03);
   if(crossed||important)put(next.at,(crossed?"Entra en presupuesto · ":"")+money(prev.price)+" → "+money(next.price)+" (−"+(100*reduction/prev.price).toFixed(1)+" %)");
  }
 }
 return events.sort((a,b)=>b.at.localeCompare(a.at));
}
function drawDecisionView(c){
 const {body,add,button,rows,data,score,zone,median,table,field,openRow,options,set}=c;
 const choice=(parent,label,key,values)=>{const s=add(add(parent,"label",label),"select");for(const v of values)add(s,"option",v);s.value=options[key];s.onchange=()=>set(key,s.value)};
 const heading=(t)=>add(body,"h3",t);
 const settings=add(body,"section",null,"surface");add(settings,"h3","Preferencias de compra");const grid=add(settings,"div",null,"intel-grid");
 field(grid,"Presupuesto de compra (€)",options.budget,v=>{if(v>0)set("budget",v)});
 choice(grid,"Cifra junto al anuncio","metric",["Coste total","Efectivo inicial","Cuota mensual"]);
 choice(grid,"Rebaja destacada","drop",["Todas","3%","20.000 €"]);
 field(grid,"Mínimo de comparables (3–20)",options.peers,v=>{if(Number.isInteger(v)&&v>=3&&v<=20)set("peers",v)});
 field(grid,"Barrios o distritos (separados por comas)",options.areas,v=>{if(v.trim())set("areas",v.trim())},"text");
 heading("Cambios desde tu revisión");const events=sessionChanges(rows,options.reviewed||"",options.budget,options.drop);
 if(events.length)table(["Fecha","Anuncio","Movimiento"],events.map(e=>[humanDate(e.at),button(e.r.title,()=>openRow(e.r,"Analista")),e.label]));
 else add(body,"p","Sin movimientos que cumplan el umbral en las lecturas guardadas.","caption");
 if(events.length)body.append(button("Marcar como revisados",()=>set("reviewed",events[0].at)));
 const homes=rows.filter(r=>r.active&&r.type==="inmueble"&&!r.from);
 heading("Qué puedes comprar por "+money(options.budget));
 const inBudget=homes.filter(r=>r.price>0&&r.price<=options.budget);
 const districts={"ciudad lineal":["concepcion","pueblo nuevo","san pascual","san juan bautista","quintana","ventas","atalaya","costillares","colina"],"chamartin":["nueva espana","hispanoamerica","prosperidad","ciudad jardin","el viso","castilla"]};
 table(["Zona","Viviendas","Mediana m²","Mediana €/m²","Habitaciones · mediana"],[...new Set(options.areas.split(",").map(x=>x.trim()).filter(Boolean))].map(area=>{
  const names=[norm(area),...(districts[norm(area)]||[])],matches=inBudget.filter(r=>names.some(n=>norm((zone(r)||"")+" "+r.title).includes(n)));
  const mid=k=>median(matches.map(r=>r[k]).filter(x=>x!=null));return [area,matches.length,mid("size")??"—",money(median(matches.map(unit).filter(Boolean))),mid("rooms")??"—"];
 }));
 heading("Preparar visitas");const pending=inBudget.filter(r=>!["Descartado","Comprado","Reservado","Visitado","Segunda visita","En negociación","Oferta realizada"].includes(data(r).stage)).map(r=>({r,s:score(r)})).sort((a,b)=>(b.s.score||0)-(a.s.score||0)||a.r.price-b.r.price);
 const ready=pending.filter(o=>o.s.coverage>=60&&o.r.history.length),unknown=pending.filter(o=>!ready.includes(o));
 if(ready.length)table(["Prioridad de visita","Score conservador","Cobertura"],ready.slice(0,3).map(({r,s})=>[button(r.title,()=>openRow(r,"Pipeline")),s.score.toFixed(0),s.coverage.toFixed(0)+"%"]));
 else add(body,"p","Todavía no hay viviendas dentro de presupuesto con lectura de precio y cobertura del scoring de al menos el 60 %.","caption");
 if(unknown.length)table(["Consultar antes de visitar","Pregunta pendiente"],unknown.slice(0,3).map(({r})=>[button(r.title,()=>openRow(r,"Analista")),!r.history.length?"¿Sigue vigente el precio anunciado?":!data(r).useful?"¿Qué superficie útil figura en el plano?":"¿Puedes confirmar orientación, estado y gastos de comunidad?"]));
}

