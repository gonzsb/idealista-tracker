"use strict";
(() => {
  const storageKey="idealista-tracker/favoritos/v1", preferenceKey="idealista-tracker/intelligence/v1";
  const $=s=>document.querySelector(s), money=v=>v==null?"—":new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR",maximumFractionDigits:0}).format(v);
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const key=r=>r.type+"/"+r.id, norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  let selected=null, view="valuation", registral=null, districtHistory=null, settings={registralWeight:70,comparablesWeight:30,thresholdPct:5,minComparables:3};
  let state=null, prefs=null;
  const root=document.createElement("section");root.id="property-valuation";root.className="valuation-shell";
  const host=$(".intel"); if(!host)return;
  host.after(root);
  const launch=document.createElement("button");launch.type="button";launch.className="quiet valuation-launch";launch.textContent="Valoración de pisos";launch.onclick=()=>root.scrollIntoView({behavior:"smooth",block:"start"});
  const actionBar=document.querySelector(".intro div:last-child");if(actionBar)actionBar.insertBefore(launch,actionBar.querySelector("#sync"));
  function loadLocal(){
    const raw=localStorage.getItem(storageKey),pr=localStorage.getItem(preferenceKey);
    state=raw?JSON.parse(raw):{items:[]};prefs=pr?JSON.parse(pr):{rows:{}};
    prefs.rows=prefs.rows||{};settings={...settings,...(prefs.valuationSettings||{})};
  }
  function rowData(r){return prefs.rows[key(r)]||{};}
  function allRows(){return (state?.items||[]).filter(r=>r.type==="inmueble"&&r.active).map(r=>({...r,privateData:rowData(r)}));}
  function assess(r){return PropertyValuation.assess(r,rowData(r),registral,districtHistory,settings,allRows());}
  function saveData(r,patch){
    const k=key(r);prefs.rows[k]={...(prefs.rows[k]||{}),...patch};
    localStorage.setItem(preferenceKey,JSON.stringify(prefs));render();
  }
  function options(value,items){return items.map(([v,t])=>'<option value="'+esc(v)+'" '+(String(value??"")===String(v)?"selected":"")+'>'+esc(t)+'</option>').join("");}
  function input(label,name,value,type="text",step=""){
    return '<label class="valuation-field"><span>'+esc(label)+'</span><input data-field="'+esc(name)+'" type="'+type+'" value="'+esc(value??"")+'" '+(step?'step="'+step+'"':"")+'></label>';
  }
  function select(label,name,value,items){
    return '<label class="valuation-field"><span>'+esc(label)+'</span><select data-field="'+esc(name)+'">'+options(value,[["","Sin confirmar"],...items])+'</select></label>';
  }
  function nav(){
    return '<div class="valuation-nav"><div><small>PROPERTY INTELLIGENCE</small><h2>Valoración inmobiliaria</h2><p>Estimación explicable · datos privados en este navegador</p></div><div class="valuation-actions"><button data-view="valuation" class="'+(view==="valuation"?"active":"")+'">Valoración</button><button data-view="improvements" class="'+(view==="improvements"?"active":"")+'">Mejoras</button></div></div>';
  }
  function renderTable(rows){
    const sorted=[...rows].sort((a,b)=>(a.a.deviation??Infinity)-(b.a.deviation??Infinity));
    return '<div class="valuation-table-wrap"><table class="valuation-table"><thead><tr><th>Vivienda</th><th>Barrio</th><th>Precio</th><th>Valor razonable</th><th>Desviación</th><th>Confianza</th><th>Veredicto</th></tr></thead><tbody>'+
      sorted.map(({r,a})=>'<tr data-select="'+esc(key(r))+'" class="'+(selected===key(r)?"chosen":"")+'"><td><button class="valuation-link" data-open="'+esc(key(r))+'">'+esc(r.title)+'</button><small>Ref. '+esc(r.id)+'</small></td><td>'+esc(a.zone||"Sin identificar")+'</td><td>'+money(a.price)+'</td><td>'+money(a.valuation)+'</td><td class="'+(a.deviation<0?"positive":a.deviation>0?"negative":"")+'">'+(a.deviation==null?"—":(a.deviation>0?"+":"")+a.deviation.toFixed(1)+"%")+'</td><td>'+a.confidence+' · '+a.confidenceScore+'/100</td><td><span class="verdict '+norm(a.verdict).replace(/ /g,"-")+'">'+esc(a.verdict)+'</span></td></tr>').join("")+
      '</tbody></table></div>';
  }
  function priceHistoryPanel(r){
    const h=PropertyPriceHistory.analyze(r);
    const pct=h.netDeltaPct==null?"—":(h.netDeltaPct>0?"+":"")+h.netDeltaPct.toFixed(1)+"%";
    const delta=h.netDelta==null?"—":(h.netDelta>0?"+":"")+money(h.netDelta);
    const fmtDate=at=>at?new Date(at).toLocaleDateString("es-ES"):"—";
    const events=h.events.slice(-8).reverse();
    const points=h.events.filter(x=>x.kind!=="type-change"),values=points.map(x=>x.price);
    const min=values.length?Math.min(...values):0,max=values.length?Math.max(...values):0,span=max-min||1;
    const coords=points.map((x,i)=>({x:points.length<2?300:24+i*552/(points.length-1),y:94-(x.price-min)/span*70}));
    const path=coords.map((p,i)=>(i?"L":"M")+p.x.toFixed(1)+","+p.y.toFixed(1)).join(" ");
    const chart=coords.length>1?'<svg class="price-history-chart" viewBox="0 0 600 112" role="img" aria-label="Evolución de precios observados"><path d="'+path+'" fill="none" stroke="#176b68" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+coords.map(p=>'<circle cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="4" fill="#176b68"/>').join("")+'</svg>':'<p class="price-history-empty">Necesitamos al menos dos precios distintos observados para representar una evolución.</p>';
    return '<section class="price-history-panel"><div class="price-history-head"><div><h4>Histórico de precios</h4><p>Lecturas guardadas en este navegador; no es el histórico completo del anuncio en Idealista.</p></div><span class="price-history-signal">'+esc(h.negotiationSignal)+'</span></div>'+
     '<div class="price-history-metrics"><div><small>Variación acumulada</small><strong>'+delta+'</strong><span>'+pct+' desde la primera lectura del ciclo actual</span></div><div><small>Rebajas registradas</small><strong>'+h.drops+'</strong><span>'+h.raises+' subidas</span></div><div><small>En favoritos</small><strong>'+(h.daysInFavorites==null?"—":h.daysInFavorites+" días")+'</strong><span>No equivale a días anunciado</span></div><div><small>Último cambio</small><strong>'+fmtDate(h.lastChange?.at)+'</strong><span>'+(h.daysSinceLastChange==null?"Sin cambios observados":"Hace "+h.daysSinceLastChange+" días")+'</span></div></div>'+
     chart+(events.length?'<div class="price-history-table"><table><thead><tr><th>Fecha</th><th>Movimiento</th><th>Precio</th><th>Variación</th></tr></thead><tbody>'+events.map(x=>'<tr><td>'+fmtDate(x.at)+'</td><td>'+esc(x.label)+'</td><td>'+money(x.price)+'</td><td>'+(x.delta==null?"—":(x.delta>0?"+":"")+money(x.delta)+" · "+(x.deltaPct>0?"+":"")+x.deltaPct.toFixed(1)+"%")+'</td></tr>').join("")+'</tbody></table></div>':'<p class="price-history-empty">Todavía no hay cambios de precio verificados mediante lecturas sucesivas.</p>')+
     '<p class="price-history-footnote">La duración indica tiempo desde que esta vivienda está en tus favoritos en el ciclo actual. No permite conocer la fecha real de publicación. Las rebajas son señales para investigar, no prueba de urgencia del vendedor ni garantía de margen negociador.</p></section>';
  }
  function reformPanel(r,d){
    const area=d.reformArea??r.size??"";
    const scope=d.reformScope||PropertyReform.recommendedScope(d.condition);
    const quality=d.reformQuality||"standard";
    const result=PropertyReform.estimate({area,scope,quality,contingencyPct:d.reformContingencyPct??10,softCostsPct:d.reformSoftCostsPct??12,taxPct:d.reformTaxPct??0,condition:d.condition});
    const fmt=n=>money(n);
    const caseProjection=PropertyReform.projectCaseStudy(d.useful);
    const casePanel='<div class="reform-case-study"><b>Referencia real calibrada · Edgar Neville</b><p>100.000 € ejecutados · 100 m² útiles · <strong>1.000 €/m² útil</strong></p><p>Reforma integral con redistribución intensiva: 4 habitaciones, 2 baños y reorganización interior.'+(caseProjection.valid?' Para esta vivienda ('+caseProjection.usefulArea+' m² útiles), la extrapolación lineal sería <strong>'+fmt(caseProjection.projectedCost)+'</strong>.':' Introduce los m² útiles en la ficha para calcular una referencia proporcional.')+'</p><small>Un único caso real; calidades, IVA, honorarios y licencias no desglosados. No equivale a presupuesto ni permite fijar una banda estadística.</small></div>';
    const rates=PropertyReform.rates;
    const breakdown=result.valid?result.breakdown.map(x=>'<div class="reform-breakdown-row"><span>'+esc(x.label)+'</span><b>'+fmt(x.cost)+'</b><small>'+Math.round(x.share*100)+'%</small></div>').join(""):"";
    return '<section class="reform-panel"><div class="reform-heading"><div><h4>Motor de estimación de reformas</h4><p>Presupuesto orientativo por superficie, alcance y nivel de calidades.</p></div><span class="reform-tag">Hipótesis editables</span></div>'+casePanel+
     '<div class="reform-inputs">'+input("Superficie a reformar (m²)","reformArea",area,"number","0.1")+
     select("Alcance de intervención","reformScope",scope,[["cosmetic",rates.cosmetic.label],["partial",rates.partial.label],["integral",rates.integral.label],["premium",rates.premium.label]])+
     select("Nivel de calidades","reformQuality",quality,[["economical","Económica"],["standard","Estándar"],["high","Alta"]])+
     input("Contingencia (%)","reformContingencyPct",d.reformContingencyPct??10,"number","0.5")+
     input("Gastos indirectos (%)","reformSoftCostsPct",d.reformSoftCostsPct??12,"number","0.5")+
     input("Impuestos aplicables (%)","reformTaxPct",d.reformTaxPct??0,"number","0.5")+'</div>'+
     (result.valid?'<div class="reform-result"><div><small>ESTIMACIÓN CENTRAL</small><strong>'+fmt(result.totals.base)+'</strong><span>'+fmt(result.ratePerM2.base)+'/m² · '+result.area+' m²</span></div><div><small>RANGO ORIENTATIVO</small><b>'+fmt(result.totals.low)+' – '+fmt(result.totals.high)+'</b><span>'+fmt(result.ratePerM2.low)+' – '+fmt(result.ratePerM2.high)+'/m²</span></div></div>'+
     '<div class="reform-breakdown"><b>Desglose orientativo del coste directo central</b>'+breakdown+'</div><button type="button" class="reform-apply" data-reform-use="'+esc(result.totals.base)+'">Usar estimación central en el coste de reforma</button>':
     '<p class="reform-invalid">'+esc(result.error)+'</p>')+
     '<p class="reform-note"><b>Base de contraste:</b> Tarifas integrales contrastadas con referencias públicas de proveedores madrileños; parciales y cosméticas mantienen menor nivel de evidencia. </p><p class="reform-note">'+esc(result.assumptions||"El presupuesto requiere una superficie válida.")+' Las partidas son una distribución orientativa, no mediciones ni ofertas vinculantes. No incluye patologías ocultas, cambios estructurales, amianto, mobiliario suelto ni costes no declarados.</p></section>';
  }
  function detail(r,a){
    const d=rowData(r),detected=PropertyValuation.parseListingAttributes([r.title,r.floor].filter(Boolean).join(" "));
    const yesNo=[["true","Sí"],["false","No"]];
    const booleanItems=[["true","Sí"],["false","No"]];
    const attrs=[["floor","Planta",d.floor??r.floor??detected.floorText],["exterior","Exterior/interior",d.exterior??r.exterior],["elevator","Ascensor",d.elevator??r.elevator],["terrace","Terraza",d.terrace??r.terrace],["garage","Garaje",d.garage??r.garage]];
    return '<section class="valuation-detail"><div class="valuation-detail-head"><div><small>FICHA DE VALORACIÓN · '+esc(r.id)+'</small><h3>'+esc(r.title)+'</h3><p>'+esc(a.zone||"Barrio pendiente de identificar")+' · '+esc(a.district||"Distrito pendiente")+'</p></div><span class="verdict '+norm(a.verdict).replace(/ /g,"-")+'">'+esc(a.verdict)+'</span></div>'+
      '<div class="valuation-metrics"><div><small>Valor razonable</small><strong>'+money(a.valuation)+'</strong><span>'+money(a.low)+' – '+money(a.high)+'</span></div><div><small>Precio anunciado</small><strong>'+money(a.price)+'</strong><span>'+(a.deviation==null?"Desviación no disponible":(a.deviation>0?"+":"")+a.deviation.toFixed(1)+"%")+'</span></div><div><small>Confianza</small><strong>'+a.confidence+'</strong><span>'+a.confidenceScore+'/100 puntos</span></div><div><small>Coste con gastos y reforma</small><strong>'+money(a.totalCost)+'</strong><span>Hipótesis editable</span></div></div>'+
      priceHistoryPanel(r)+reformPanel(r,d)+'<div class="valuation-grid"><div><h4>Identificación y características</h4><div class="valuation-form">'+input("Barrio","zone",d.zone??a.zone)+input("Año de construcción","year",d.year,"number","1")+input("Superficie útil (m²)","useful",d.useful,"number","0.1")+input("Comunidad mensual (€)","community",d.community,"number","0.01")+input("Derramas pendientes (€)","assessments",d.assessments,"number","0.01")+input("Coste estimado de reforma (€)","reformCost",d.reformCost,"number","0.01")+input("Gastos de compra (%)","purchaseCostsPct",d.purchaseCostsPct??0,"number","0.1")+
      select("Estado de conservación","condition",d.condition,[["a reformar","A reformar"],["para actualizar","Para actualizar"],["buen estado","Buen estado"],["reformado","Reformado"],["obra nueva","Obra nueva"]])+
      input("Planta","floor",d.floor??r.floor??detected.floorText)+
      select("Exterior / interior","exterior",d.exterior,booleanItems)+select("Ascensor","elevator",d.elevator,booleanItems)+select("Terraza","terrace",d.terrace,booleanItems)+select("Garaje","garage",d.garage,booleanItems)+'</div><button class="valuation-save" data-save="'+esc(key(r))+'">Guardar ficha privada</button></div>'+
      '<div><h4>Referencia y ajustes</h4><div class="valuation-reference"><p><b>Modelo:</b> '+esc(a.method)+'</p><p><b>Referencia registral:</b> '+money(a.registralUnit)+'/m² · '+esc(a.registralYear||"—")+'</p><p><b>Comparables propios:</b> '+a.compN+' · '+money(a.compUnit)+'/m²</p><p><b>Similitud media:</b> '+(a.compQuality==null?"—":(a.compQuality*100).toFixed(0)+"%")+' · ponderación por ubicación, superficie, antigüedad, planta, exterioridad y estado cuando hay datos.</p><p><b>Fuente:</b> '+esc(a.registralSource)+'</p><p><b>Actualización:</b> '+(a.registralFetchedAt?new Date(a.registralFetchedAt).toLocaleDateString("es-ES"):"Sin fecha")+'</p><p><b>Serie oficial de contraste:</b> '+(a.officialSeriesUrl?'<a href="'+esc(a.officialSeriesUrl)+'" target="_blank" rel="noopener noreferrer">Consultar fuente municipal ↗</a>':"No disponible")+'</p><p class="valuation-warning">'+esc(a.registralWarning)+'</p>'+(a.trend?'<p><b>Distrito '+esc(a.trend.district)+':</b> '+(a.trend.priceYoYPct==null?"—":a.trend.priceYoYPct.toFixed(1)+"% interanual")+' · '+(a.trend.price5yPct==null?"—":a.trend.price5yPct.toFixed(1)+"% a cinco años")+'</p>':"")+'</div>'+
      '<p class="valuation-hypothesis">Ajustes porcentuales: hipótesis editables, inicialmente a cero. No son coeficientes de mercado verificados.</p><div class="valuation-form adjustment-form">'+["floor","exterior","elevator","condition","year","terrace","garage"].map(k=>input(({floor:"Planta",exterior:"Exterior",elevator:"Ascensor",condition:"Estado",year:"Antigüedad",terrace:"Terraza",garage:"Garaje"}[k])+" · ajuste %", "adjustment."+k,d.adjustments?.[k]??0,"number","0.1")).join("")+'</div></div></div>'+
      '<div class="valuation-bottom"><div><h4>Motivos y datos pendientes</h4><p>El veredicto compara el precio anunciado con la estimación central. Umbral actual: ±'+a.thresholdPct+'%.</p><ul>'+a.missing.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul></div><div><h4>Preguntas para la visita</h4><ul><li>¿La superficie anunciada es construida con comunes o construida sin comunes?</li><li>¿Qué instalaciones se han renovado y en qué año?</li><li>¿Hay derramas aprobadas, litigios o inspecciones pendientes?</li><li>¿Qué incluye exactamente la cuota de comunidad?</li><li>¿Se han realizado reformas con licencia y factura?</li></ul></div></div></section>';
  }
  function renderImprovements(rows){
    const entries=rows.flatMap(({r,a})=>a.missing.map((m,i)=>({r,a,m,priority:/barrio|superficie|precio/.test(m)?"Crítica":/comparables|estado|ascensor/.test(m)?"Alta":"Media"})));
    return '<div class="valuation-intro"><h3>Mejoras de confianza</h3><p>Información que falta para cada vivienda. La prioridad es orientativa y favorece los datos que permiten construir una referencia válida.</p></div>'+
      (entries.length?'<div class="valuation-table-wrap"><table class="valuation-table"><thead><tr><th>Vivienda</th><th>Dato pendiente</th><th>Prioridad</th><th>Confianza actual</th></tr></thead><tbody>'+entries.map(x=>'<tr><td><button class="valuation-link" data-open="'+esc(key(x.r))+'">'+esc(x.r.title)+'</button></td><td>'+esc(x.m)+'</td><td>'+x.priority+'</td><td>'+x.a.confidence+' · '+x.a.confidenceScore+'/100</td></tr>').join("")+'</tbody></table></div>':'<p>No hay datos pendientes identificados.</p>');
  }
  function render(){
    loadLocal(); const rows=allRows().map(r=>({r,a:assess(r)}));
    if(!rows.some(x=>key(x.r)===selected))selected=rows[0]?key(rows[0].r):null;
    const chosen=rows.find(x=>key(x.r)===selected);
    root.innerHTML=nav()+(view==="improvements"?renderImprovements(rows):'<p class="valuation-intro">La referencia registral es una estadística de compraventas, no un precio de anuncio. Los ajustes individuales y el intervalo de incertidumbre son hipótesis hasta calibrarlos con evidencia. Los datos se guardan en este navegador.</p>'+renderTable(rows)+(chosen?detail(chosen.r,chosen.a):'<p>No hay favoritos activos de segunda mano para valorar.</p>')+
      '<div class="valuation-settings"><b>Parámetros del modelo (hipótesis)</b>'+input("Peso de comparables cuando hay muestra suficiente (máx. 50%)","setting.comparablesWeight",settings.comparablesWeight,"number","1")+input("Umbral caro/barato (%)","setting.thresholdPct",settings.thresholdPct,"number","0.5")+input("Mínimo de comparables","setting.minComparables",settings.minComparables,"number","1")+'<button data-settings-save>Aplicar parámetros</button></div>');
    root.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>{view=b.dataset.view;render()});
    root.querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>{selected=b.dataset.open;view="valuation";render()});
    root.querySelectorAll("tr[data-select]").forEach(tr=>tr.onclick=e=>{if(!e.target.closest("button")){selected=tr.dataset.select;render()}});
    root.querySelector("[data-save]")?.addEventListener("click",()=>{
      const patch={...(rowData(chosen.r)),adjustments:{...(rowData(chosen.r).adjustments||{})}};
      root.querySelectorAll("[data-field]").forEach(el=>{
        const k=el.dataset.field,v=el.value;
        if(k.startsWith("adjustment.")){patch.adjustments[k.split(".")[1]]=v===""?0:Number(v);}
        else if(["year","useful","community","assessments","reformCost","purchaseCostsPct","reformArea","reformContingencyPct","reformSoftCostsPct","reformTaxPct"].includes(k)){patch[k]=v===""?null:Number(v);}
        else if(["reformScope","reformQuality"].includes(k)){patch[k]=v||null;}
        else if(["exterior","elevator","terrace","garage"].includes(k)){patch[k]=v===""?null:v==="true";}
        else patch[k]=v||null;
      });
      saveData(chosen.r,patch);
    });
    root.querySelectorAll("[data-reform-use]").forEach(b=>b.onclick=()=>{
      const cost=root.querySelector('[data-field="reformCost"]');
      if(cost)cost.value=String(Number(b.dataset.reformUse).toFixed(0));
      root.querySelector("[data-save]")?.click();
    });
    root.querySelector("[data-settings-save]")?.addEventListener("click",()=>{
      root.querySelectorAll('[data-field^="setting."]').forEach(el=>{const k=el.dataset.field.split(".")[1],v=Number(el.value);if(Number.isFinite(v))settings[k]=v;});
      settings.comparablesWeight=Math.max(0,Math.min(50,settings.comparablesWeight));settings.thresholdPct=Math.max(0,settings.thresholdPct);settings.minComparables=Math.max(1,Math.floor(settings.minComparables));prefs.valuationSettings={...settings};localStorage.setItem(preferenceKey,JSON.stringify(prefs));render();
    });
  }
  Promise.all([fetch("data/registral-madrid-secondary.json").then(r=>r.ok?r.json():null),fetch("data/registral-district-history-secondary.json").then(r=>r.ok?r.json():null)])
    .then(([a,b])=>{registral=a;districtHistory=b;render()}).catch(()=>{render()});
})();
