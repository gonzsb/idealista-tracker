"use strict";
(async()=>{
const LS="vivienda-radar/promotions/v1", $=id=>document.getElementById(id);
const fmt=n=>n==null?"Precio por consultar":new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR",maximumFractionDigits:0}).format(n);
const date=s=>s?new Date(s).toLocaleDateString("es-ES"):"Sin verificar";
const statusNames={proximo:"Próximo lanzamiento",precomercializacion:"Precomercialización",comercializacion:"En comercialización",ultimas:"Últimas viviendas",construccion:"En construcción","por-verificar":"Pendiente de verificar",agotada:"Agotada"};
const [srcData,seed,scanResponse]=await Promise.all([
 fetch("data/sources.json").then(r=>r.json()),fetch("data/promotions.json").then(r=>r.json()),
 fetch("data/scan-results.json",{cache:"no-store"}).catch(()=>null)
]);
let sources=srcData.sources,items=seed.items,scanData=null,editingId=null;
if(scanResponse?.ok){try{scanData=await scanResponse.json()}catch{}}
try{const saved=JSON.parse(localStorage.getItem(LS)||"{}");if(Array.isArray(saved.items)){const merged=new Map(seed.items.map(x=>[x.id,x]));saved.items.forEach(x=>merged.set(x.id,x));items=[...merged.values()]}}catch{}
items.forEach(x=>{if(!Array.isArray(x.history))x.history=[]});
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function historyMarkup(x){
 const h=(x.history||[]).slice().sort((a,b)=>(b.recordedAt||"").localeCompare(a.recordedAt||""));
 if(!h.length)return '<small class="history-empty">Sin revisiones históricas registradas.</small>';
 const latest=h[0],prev=h[1],delta=latest.priceFrom!=null&&prev?.priceFrom!=null?latest.priceFrom-prev.priceFrom:null;
 const trend=delta==null?"":delta<0?' · <b class="down">▼ '+fmt(Math.abs(delta))+'</b>':delta>0?' · <b class="up">▲ '+fmt(delta)+'</b>':' · Sin variación de precio';
 return '<details class="history"><summary>Histórico · '+h.length+' revisiones</summary>'+h.map((v,i)=>'<div class="history-row"><span>'+date(v.recordedAt)+'</span><span>'+esc(statusNames[v.status]||v.status||"Estado sin dato")+'</span><b>'+(v.priceFrom!=null?fmt(v.priceFrom):"Precio n/d")+'</b><span>'+(v.units!=null?v.units+" viv.":"Stock n/d")+'</span></div>').join("")+'<small>Última revisión'+trend+'</small></details>';
}
function duplicateMarkup(x){
 if(!x.possibleDuplicateOf)return "";
 const other=items.find(v=>v.id===x.possibleDuplicateOf);
 return '<div class="duplicate-alert">Posible duplicado de <b>'+esc(other?.name||x.possibleDuplicateOf)+'</b>. Revisar la identidad antes de contabilizar ambas promociones.</div>';
}

function norm(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\b(calle|c\.|avenida|avda|paseo|pza|plaza)\b/g," ").replace(/[^a-z0-9]+/g," ").trim().replace(/\s+/g," ")}
function duplicateScore(a,b){
 const an=norm(a.name),bn=norm(b.name),aa=norm(a.address),ba=norm(b.address),ad=norm(a.developer),bd=norm(b.developer);
 let score=0,reasons=[];
 const aNum=(aa.match(/\b\d+[a-z]?\b/)||[])[0],bNum=(ba.match(/\b\d+[a-z]?\b/)||[])[0];
 if(aa&&ba&&aa===ba){score+=35;reasons.push("misma dirección declarada")}
 else if(aNum&&bNum&&aNum===bNum&&aa.split(" ").some(t=>t.length>3&&ba.includes(t))){score+=28;reasons.push("número y vía coincidentes")}
 const at=an.split(" ").filter(t=>t.length>2),bt=bn.split(" ").filter(t=>t.length>2);
 const overlap=at.length&&bt.length?at.filter(t=>bt.includes(t)).length/Math.max(at.length,bt.length):0;
 if(overlap>=.8){score+=40;reasons.push("nombres muy similares")}
 else if(overlap>=.5){score+=25;reasons.push("coincidencia parcial del nombre")}
 if(ad&&bd&&ad!=="no verificado"&&ad===bd){score+=20;reasons.push("misma promotora")}
 if(a.district&&b.district&&norm(a.district)===norm(b.district)){score+=10;reasons.push("misma zona")}
 return {score:Math.min(score,100),reasons};
}
function duplicateCandidates(){
 const out=[];
 for(let i=0;i<items.length;i++)for(let k=i+1;k<items.length;k++){
  const a=items[i],b=items[k],rel=duplicateScore(a,b);
  if(rel.score>=65||a.possibleDuplicateOf===b.id||b.possibleDuplicateOf===a.id)out.push({a,b,...rel,marked:a.possibleDuplicateOf===b.id||b.possibleDuplicateOf===a.id});
 }
 return out.sort((a,b)=>b.score-a.score);
}
function renderDuplicates(){
 const el=$("duplicate-review");if(!el)return;
 const pairs=duplicateCandidates();
 el.innerHTML=pairs.length?pairs.map(p=>'<article class="dupe-row"><div class="dupe-score">'+p.score+'<small>/100</small></div><div class="dupe-info"><b>'+esc(p.a.name)+' ↔ '+esc(p.b.name)+'</b><small>'+esc([p.a.address||p.a.district,p.b.address||p.b.district].filter(Boolean).join(" · "))+'</small><small>'+esc(p.reasons.join(" · ")||"Relación ya señalada manualmente")+'</small><em>'+(p.marked?"Relación marcada · pendiente de decisión final":"Candidato automático · no fusionado")+'</em></div><div class="dupe-actions">'+(p.marked?'<button class="secondary" data-clear-dupe="'+esc(p.a.id)+'" data-other="'+esc(p.b.id)+'">Deshacer marca</button>':'<button class="secondary" data-mark-dupe="'+esc(p.a.id)+'" data-other="'+esc(p.b.id)+'">Marcar relación</button>')+'</div></article>').join(""):'<p class="muted">No hay candidatos de duplicidad con el umbral actual. El análisis no fusiona registros automáticamente.</p>';
}
$("duplicate-review")?.addEventListener("click",e=>{
 const mark=e.target.closest("[data-mark-dupe]"),clear=e.target.closest("[data-clear-dupe]");if(!mark&&!clear)return;
 const first=(mark||clear).dataset.markDupe||(mark||clear).dataset.clearDupe,second=(mark||clear).dataset.other;
 const a=items.find(x=>x.id===first),b=items.find(x=>x.id===second);if(!a||!b)return;
 if(mark){a.possibleDuplicateOf=b.id;a.duplicateReviewStatus="manual-review"}
 else if(a.possibleDuplicateOf===b.id){delete a.possibleDuplicateOf;delete a.duplicateReviewStatus}
 else if(b.possibleDuplicateOf===a.id){delete b.possibleDuplicateOf;delete b.duplicateReviewStatus}
 persist();
});


let promotionMap=null,promotionMarkers=null;
function renderMap(){
 const mapEl=$("promotion-map");if(!mapEl)return;
 const verified=items.filter(x=>x.locationConfidence==="verified"&&x.lat!==null&&x.lat!==undefined&&x.lat!==""&&x.lon!==null&&x.lon!==undefined&&x.lon!==""&&Number.isFinite(Number(x.lat))&&Number.isFinite(Number(x.lon))&&Math.abs(Number(x.lat))<=90&&Math.abs(Number(x.lon))<=180&&x.locationSource);
 $("geo-count").textContent=verified.length+" ubicaciones verificadas";
 if(!window.L){mapEl.innerHTML='<div class="empty">No se ha podido cargar el motor cartográfico. Comprueba la conexión e inténtalo de nuevo.</div>';return}
 if(!promotionMap){promotionMap=L.map(mapEl).setView([40.445,-3.66],12);L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"&copy; OpenStreetMap"}).addTo(promotionMap);promotionMarkers=L.featureGroup().addTo(promotionMap)}
 promotionMarkers.clearLayers();
 verified.forEach(x=>{const marker=L.marker([Number(x.lat),Number(x.lon)]).bindPopup('<b>'+esc(x.name)+'</b><br>'+esc(x.address||x.district||"Madrid")+'<br>'+esc(x.developer||"Promotora sin verificar")+'<br><a href="'+esc(x.sourceUrl)+'" target="_blank" rel="noopener">Ficha de promoción ↗</a><br><small>Coordenadas: '+Number(x.lat).toFixed(5)+', '+Number(x.lon).toFixed(5)+'</small>');promotionMarkers.addLayer(marker)});
 if(verified.length){promotionMap.fitBounds(promotionMarkers.getBounds().pad(.18),{maxZoom:15})}else promotionMap.setView([40.445,-3.66],12);
 setTimeout(()=>promotionMap.invalidateSize(),100);
}

function renderUnifiedInventory(){
 const root=$("unified-inventory");if(!root)return;
 const money=n=>n==null?"—":fmt(n), number=v=>v!==null&&v!==""&&Number.isFinite(Number(v))&&Number(v)>0?Number(v):null;
 let saved=[];try{const raw=JSON.parse(localStorage.getItem("idealista-tracker/favoritos/v1")||"null");if(raw?.format==="idealista-tracker-copia-v1"&&Array.isArray(raw.items))saved=raw.items.filter(x=>x.active===true)}catch{}
 const homes=saved.map(x=>({kind:"Vivienda",name:x.title,zone:"—",status:x.type==="obra-nueva"?"Obra nueva":"Segunda mano",price:number(x.price),size:number(x.size),from:x.from===true,history:Array.isArray(x.history)?x.history.length:0,source:"Idealista · favoritos",url:"https://www.idealista.com/"+x.type+"/"+x.id+"/",id:x.id}));
 const promos=items.filter(x=>x.status!=="agotada").map(x=>({kind:"Promoción",name:x.name,zone:x.district||x.area||"—",status:statusNames[x.status]||x.status,price:number(x.priceFrom),size:number(x.sizeFrom),from:true,history:Array.isArray(x.history)?x.history.length:0,source:x.statusConfidence==="confirmed"?"Fuente oficial · confirmar stock":"Indicio · validar",url:x.sourceUrl,id:x.id}));
 const rows=[...homes,...promos].map(x=>({...x,unit:x.price&&x.size&&!x.from?x.price/x.size:null,completeness:[x.price!=null,x.size!=null,x.zone!=="—",x.status!=="—",x.history>0,Boolean(x.url)].filter(Boolean).length/6*100}));
 const sorted=rows.slice().sort((a,b)=>b.completeness-a.completeness);
 const unitFmt=n=>n==null?"—":new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR",maximumFractionDigits:0}).format(n)+"/m²";
 const line=x=>'<tr><td><b>'+esc(x.name)+'</b><small>'+esc(x.kind)+' · '+esc(x.zone)+'</small></td><td>'+esc(x.status)+'</td><td>'+money(x.price)+(x.from&&x.price!=null?' <small>desde</small>':'')+'</td><td>'+(x.size?x.size+' m²':'—')+'</td><td>'+unitFmt(x.unit)+'</td><td><span class="data-quality"><i style="width:'+x.completeness+'%"></i></span><small>'+Math.round(x.completeness)+'% datos</small></td><td><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">Abrir ↗</a></td></tr>';
 root.innerHTML='<div class="unified-summary"><div><small>Viviendas favoritas activas</small><strong>'+homes.length+'</strong></div><div><small>Promociones no agotadas</small><strong>'+promos.length+'</strong></div><div><small>Registros con precio + superficie</small><strong>'+rows.filter(x=>x.price&&x.size).length+'</strong></div><div><small>Con histórico</small><strong>'+rows.filter(x=>x.history>0).length+'</strong></div></div>'+(rows.length?'<div class="unified-table-wrap"><table class="unified-table"><thead><tr><th>Activo</th><th>Estado</th><th>Precio</th><th>Superficie</th><th>€/m² comparable</th><th>Completitud</th><th>Fuente</th></tr></thead><tbody>'+sorted.map(line).join("")+'</tbody></table></div>':'<p class="muted">Aún no hay registros locales disponibles. Actualiza favoritos desde el Tracker o añade promociones al Radar.</p>');
}
function renderMarketInsights(){
 const el=$("market-insights");if(!el)return;
 const observations=items.map(x=>{
  const h=(x.history||[]).filter(v=>v.priceFrom!=null&&Number.isFinite(Number(v.priceFrom))).slice().sort((a,b)=>(a.recordedAt||"").localeCompare(b.recordedAt||""));
  if(h.length<2)return null;
  const first=h[h.length-2],last=h[h.length-1],delta=Number(last.priceFrom)-Number(first.priceFrom);
  return {x,first,last,delta,pct:first.priceFrom?delta/Number(first.priceFrom):null};
 }).filter(Boolean);
 const drops=observations.filter(o=>o.delta<0),rises=observations.filter(o=>o.delta>0);
 const recent=items.filter(x=>x.lastVerified&&Date.now()-Date.parse(x.lastVerified)<30*86400000).length;
 const medianPct=(()=>{const a=observations.map(o=>o.pct).filter(Number.isFinite).sort((a,b)=>a-b);return a.length?(a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2):null})();
 const pct=v=>v==null?"—":(v>0?"+":"")+new Intl.NumberFormat("es-ES",{style:"percent",maximumFractionDigits:1}).format(v);
 const metric=(label,value)=>'<div class="market-metric"><small>'+label+'</small><strong>'+value+'</strong></div>';
 const ranked=[...observations].sort((a,b)=>a.pct-b.pct).slice(0,6);
 el.innerHTML='<div class="market-metrics">'+metric("Promociones con ≥2 precios",observations.length)+metric("Bajadas observadas",drops.length)+metric("Subidas observadas",rises.length)+metric("Mediana del cambio",pct(medianPct))+metric("Revisadas últimos 30 días",recent)+'</div>'+
 (ranked.length?'<div class="market-table"><div class="market-row market-head"><span>Promoción</span><span>Precio anterior</span><span>Último precio</span><span>Variación</span></div>'+ranked.map(o=>'<div class="market-row"><span><b>'+esc(o.x.name)+'</b><small>'+esc(o.x.district||"Zona sin confirmar")+'</small></span><span>'+fmt(Number(o.first.priceFrom))+'</span><span>'+fmt(Number(o.last.priceFrom))+'</span><strong class="'+(o.delta<0?"down":o.delta>0?"up":"")+'">'+(o.delta>0?"+":"")+fmt(o.delta)+' · '+pct(o.pct)+'</strong></div>').join("")+'</div>':'<p class="muted">Aún no hay dos observaciones de precio fechadas para una misma promoción. Registra revisiones sucesivas para activar el análisis.</p>');
}

const OFFER_KEY="idealista-offer-capture-v1";
let offerInventory={schema:"idealista-offer-inventory-v1",items:[],captures:[],searches:[],updatedAt:null};
let offerGeoMap=null;
async function readOfferInventory(){try{const saved=localStorage.getItem(OFFER_KEY);if(saved)offerInventory=JSON.parse(saved)}catch{}renderOfferInventory()}
function renderOfferInventory(){
 const root=$("offer-list");if(!root)return;
 const zone=$("offer-area").value,kind=$("offer-kind").value,max=Number($("offer-max-price").value)||Infinity,min=Number($("offer-min-size").value)||0;
 const rows=offerInventory.items.filter(x=>(!zone||x.zone===zone)&&(!kind||x.type===kind)&&(max===Infinity||(x.price!=null&&x.price<=max))&&(min===0||(x.size!=null&&x.size>=min))).sort((a,b)=>(a.price??Infinity)-(b.price??Infinity));
 const priced=rows.filter(x=>x.price!=null).map(x=>x.price).sort((a,b)=>a-b),sizes=rows.filter(x=>x.size!=null).map(x=>x.size).sort((a,b)=>a-b);
 const median=a=>!a.length?null:a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2;
 const euro=n=>n==null?"—":fmt(n);
 $("offer-capture-status").textContent=offerInventory.items.length+" anuncios únicos · "+offerInventory.captures.length+" páginas capturadas";
 const declared=[...new Set(offerInventory.captures.map(x=>x.declaredTotal).filter(Number.isFinite))];
 const completed=(offerInventory.searches||[]).filter(x=>x.status==="complete").length,partial=(offerInventory.searches||[]).filter(x=>x.status==="partial").length,errors=(offerInventory.searches||[]).filter(x=>x.status==="error").length;
 $("offer-coverage").innerHTML="<b>Cobertura observada:</b> "+offerInventory.captures.length+" páginas guardadas · "+offerInventory.items.length+" anuncios únicos · "+completed+" búsquedas completas por recuento · "+partial+" parciales · "+errors+" con error. "+(declared.length?"Totales declarados detectados: "+declared.join(", ")+".":"Idealista no ha expuesto un total legible en todas las capturas.")+" <span>«Completa» significa que el recuento de IDs capturados alcanza el total declarado en esa búsqueda concreta; no demuestra que Idealista haya mostrado todo el mercado de la zona.</span>";
 const searches=(offerInventory.searches||[]).slice().sort((a,b)=>(b.startedAt||"").localeCompare(a.startedAt||""));
 $("offer-searches").innerHTML=searches.length?'<h3>Historial de cobertura por búsqueda</h3><div class="offer-table-wrap"><table class="offer-table"><thead><tr><th>Búsqueda</th><th>Páginas</th><th>Anuncios únicos</th><th>Total declarado</th><th>Cobertura</th><th>Estado</th></tr></thead><tbody>'+searches.map(s=>{const pct=s.declaredTotal>0?Math.min(100,Math.round((s.uniqueCaptured||0)/s.declaredTotal*100)):null;return '<tr><td>'+esc(s.searchKey||"Búsqueda")+'</td><td>'+(s.pagesCaptured??(s.pages||[]).length)+'</td><td>'+(s.uniqueCaptured??"—")+'</td><td>'+(s.declaredTotal??"No detectado")+'</td><td>'+(pct==null?"No calculable":pct+"%")+'</td><td>'+esc(s.status||"En curso")+'</td></tr>'}).join("")+'</tbody></table></div>':'<p class="muted">Todavía no hay búsquedas paginadas registradas. Usa «Capturar búsqueda completa» en Idealista.</p>';
 $("offer-summary").innerHTML=[["Anuncios únicos",rows.length],["Precio mediano",euro(median(priced))],["Superficie mediana",median(sizes)==null?"—":Math.round(median(sizes))+" m²"],["Con ≥2 observaciones",rows.filter(x=>(x.observations||[]).filter(o=>o.price!=null).length>=2).length],["Última importación",offerInventory.updatedAt?date(offerInventory.updatedAt):"Sin fecha"]].map(([a,b])=>'<div><small>'+a+'</small><strong>'+b+'</strong></div>').join("");
 const zoneStats=new Map();
 rows.forEach(x=>{const z=x.zone||"Zona sin clasificar";if(!zoneStats.has(z))zoneStats.set(z,[]);zoneStats.get(z).push(x)});
 const statRows=[...zoneStats].map(([z,a])=>{const p=a.filter(x=>x.price!=null).map(x=>x.price),u=a.filter(x=>x.price!=null&&x.size!=null&&x.size>0).map(x=>x.price/x.size),s=a.filter(x=>x.size!=null).map(x=>x.size),second=a.filter(x=>x.type==="inmueble"&&x.price!=null&&x.size!=null&&x.size>0).map(x=>x.price/x.size),fresh=a.filter(x=>x.type==="obra-nueva"&&x.price!=null&&x.size!=null&&x.size>0).map(x=>x.price/x.size);return {z,n:a.length,medianPrice:median(p),medianUnit:median(u),medianUnitSecond:median(second),medianUnitNew:median(fresh),medianSize:median(s),newBuild:a.filter(x=>x.type==="obra-nueva").length,secondHand:a.filter(x=>x.type==="inmueble").length,unitN:u.length,secondN:second.length,newN:fresh.length}}).sort((a,b)=>b.n-a.n);
 const mix=[{label:"Segunda mano",n:rows.filter(x=>x.type==="inmueble").length},{label:"Obra nueva",n:rows.filter(x=>x.type==="obra-nueva").length}];
 $("offer-breakdown").innerHTML=statRows.length?'<h3>Indicadores comparables por zona</h3><div class="offer-mix">'+mix.map(x=>'<span>'+x.label+': <b>'+x.n+'</b></span>').join("")+'</div><div class="offer-table-wrap"><table class="offer-table offer-zone-table"><thead><tr><th>Zona detectada</th><th>Anuncios</th><th>Precio mediano</th><th>€/m² segunda mano</th><th>€/m² obra nueva</th><th>Superficie mediana</th><th>Muestra €/m² (2ª / nueva)</th></tr></thead><tbody>'+statRows.map(x=>'<tr><td>'+esc(x.z)+'</td><td>'+x.n+'</td><td>'+euro(x.medianPrice)+'</td><td>'+(x.medianUnitSecond==null?"—":euro(x.medianUnitSecond)+"/m²")+'</td><td>'+(x.medianUnitNew==null?"—":euro(x.medianUnitNew)+"/m²")+'</td><td>'+(x.medianSize==null?"—":Math.round(x.medianSize)+" m²")+'</td><td>'+x.secondN+" / "+x.newN+'</td></tr>').join("")+'</tbody></table></div><small class="muted">Medianas calculadas sobre anuncios capturados y filtrados. €/m² se separa entre segunda mano y obra nueva y solo usa registros con precio y superficie; la muestra se indica por tipología. Precios de oferta, no de cierre ni tasación. «Zona sin clasificar» se mantiene separada; muestras pequeñas no son representativas.</small>':'<p class="muted">Se necesitan anuncios capturados para calcular indicadores por zona.</p>';


 // Distribuciones de precio/superficie y matriz zona × tipología.
 const distRoot=$("offer-distribution");
 if(distRoot){
  const bands=edges=>[{label:"< "+edges[0].toLocaleString("es-ES"),min:-Infinity,max:edges[0]},...edges.slice(1).map((edge,i)=>({label:edges[i].toLocaleString("es-ES")+"–"+edge.toLocaleString("es-ES"),min:edges[i],max:edge})),{label:"> "+edges[edges.length-1].toLocaleString("es-ES"),min:edges[edges.length-1],max:Infinity}];
  const priceBands=bands([250000,300000,350000,400000,450000,500000,600000,700000,800000]);
  const sizeBands=bands([60,80,100,120,150]);
  const countBand=(arr,field,b)=>arr.filter(x=>x[field]!=null&&Number.isFinite(Number(x[field]))&&Number(x[field])>=b.min&&Number(x[field])<b.max).length;
  const pct=n=>rows.length?Math.round(n/rows.length*100):0;
  const renderBands=(title,field,bs)=>{const denominator=rows.filter(x=>x[field]!=null&&Number.isFinite(Number(x[field]))&&Number(x[field])>0).length;return '<div class="offer-table-wrap"><h3>'+title+'</h3><table class="offer-table"><thead><tr><th>Tramo</th><th>Anuncios</th><th>% con dato</th></tr></thead><tbody>'+bs.map(b=>{const n=countBand(rows,field,b);return '<tr><td>'+b.label+(field==="price"?" €":" m²")+'</td><td>'+n+'</td><td>'+pct(n,denominator)+'%</td></tr>'}).join("")+'</tbody></table><small class="muted">Base: '+denominator+' anuncios con dato válido de '+(field==="price"?"precio":"superficie")+'.</small></div>'};
  const zonesForMatrix=[...new Set(rows.map(x=>x.zone||"Zona sin clasificar"))].sort((a,b)=>a.localeCompare(b,"es"));
  const matrix=zonesForMatrix.map(z=>{const a=rows.filter(x=>(x.zone||"Zona sin clasificar")===z),s=a.filter(x=>x.type==="inmueble"),n=a.filter(x=>x.type==="obra-nueva");return {z,s:s.length,n:n.length,total:a.length}});
  distRoot.innerHTML='<h3>Distribución de precios y superficies</h3><div class="offer-distribution-grid">'+renderBands("Precio de oferta","price",priceBands)+renderBands("Superficie anunciada","size",sizeBands)+'</div><h3>Matriz de oferta · zona × tipología</h3><div class="offer-table-wrap"><table class="offer-table"><thead><tr><th>Zona detectada</th><th>Segunda mano</th><th>Obra nueva</th><th>Total</th><th>Mix obra nueva</th></tr></thead><tbody>'+matrix.map(x=>'<tr><td>'+esc(x.z)+'</td><td>'+x.s+'</td><td>'+x.n+'</td><td>'+x.total+'</td><td>'+ (x.total?Math.round(x.n/x.total*100):0)+'%</td></tr>').join("")+'</tbody></table></div><small class="muted">Los porcentajes se calculan sobre los anuncios filtrados con dato válido para cada variable, no sobre el mercado total. Los anuncios sin precio o superficie no se asignan a esos tramos; la matriz conserva todos los anuncios con zona y tipología.</small>';
 }


 // Señales exploratorias de precio frente a anuncios capturados equivalentes.
 const opportunityRoot=$("offer-opportunities");
 if(opportunityRoot){
  const medianOf=a=>{const v=a.slice().sort((x,y)=>x-y),n=v.length;return n?(n%2?v[(n-1)/2]:(v[n/2-1]+v[n/2])/2):null};
  const groups=new Map();
  rows.forEach(x=>{
   const price=Number(x.price),size=Number(x.size),zone=x.zone||"Zona sin clasificar";
   if(zone==="Zona sin clasificar"||!(price>0&&size>0&&Number.isFinite(price)&&Number.isFinite(size)))return;
   const type=x.type||"desconocido",key=zone+"::"+type;
   if(!groups.has(key))groups.set(key,{zone,type,items:[]});
   groups.get(key).items.push({...x,unit:price/size});
  });
  const signals=[];
  groups.forEach(g=>{
   if(g.items.length<6)return;
   g.items.forEach(candidate=>{
    const peers=g.items.filter(x=>x.id!==candidate.id),vals=peers.map(x=>x.unit),n=vals.length;
    if(n<5)return;
    const med=medianOf(vals),mad=medianOf(vals.map(v=>Math.abs(v-med)));
    if(!(med>0&&mad>0))return;
    const discount=candidate.unit/med-1,z=(candidate.unit-med)/(1.4826*mad);
    if(discount<=-.08&&z<=-1.5)signals.push({...candidate,medianUnit:med,discount,z,sample:n,groupType:g.type});
   });
  });
  signals.sort((a,b)=>a.discount-b.discount);
  const pct=v=>new Intl.NumberFormat("es-ES",{style:"percent",signDisplay:"always",maximumFractionDigits:1}).format(v);
  opportunityRoot.innerHTML=signals.length?
   '<h3>Indicios de precio inferior a comparables capturados</h3><p class="muted">Solo aparecen grupos homogéneos de zona y tipología con al menos 5 anuncios y dispersión suficiente (MAD positivo). Umbral exploratorio: ≥8% por debajo de la mediana y z robusta ≤−1,5.</p><div class="offer-table-wrap"><table class="offer-table"><thead><tr><th>Anuncio</th><th>Zona / tipología</th><th>Precio</th><th>€/m² anuncio</th><th>Mediana grupo</th><th>Diferencia</th><th>Muestra</th></tr></thead><tbody>'+
   signals.slice(0,12).map(x=>'<tr><td><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.title||("Anuncio "+x.id))+'</a><small>ID '+esc(x.id)+'</small></td><td>'+esc(x.zone||"Zona sin clasificar")+'<small>'+(x.type==="obra-nueva"?"Obra nueva":"Segunda mano")+'</small></td><td>'+fmt(x.price)+'</td><td>'+fmt(x.unit)+'</td><td>'+fmt(x.medianUnit)+'</td><td><b class="down">'+pct(x.discount)+'</b></td><td>n='+x.sample+'</td></tr>').join("")+
   '</tbody></table></div><small class="muted">Cribado estadístico de precios de oferta de la muestra local, no tasación ni recomendación automática. No controla planta, estado, orientación, superficie útil, altura, anexos ni microzona. Verificar cada ficha y comparar características antes de considerar una visita u oferta.</small>':
   '<h3>Indicios de precio inferior a comparables capturados</h3><p class="muted">Todavía no hay señales suficientemente robustas. Se necesitan al menos 5 anuncios con precio y superficie válidos por zona y tipología, y variación suficiente para calcular la desviación robusta. La ausencia de señales no significa que no existan oportunidades.</p>';
 }

 const zones=new Map();rows.forEach(x=>{const z=x.zone||"Zona sin clasificar";zones.set(z,(zones.get(z)||0)+1)});
 const maxZone=Math.max(1,...zones.values());
 $("offer-map").innerHTML='<div id="offer-geo-map" class="offer-geo-map"></div>'+(zones.size?'<div class="zone-distribution">'+[...zones].sort((a,b)=>b[1]-a[1]).map(([z,n])=>'<div class="zone-row"><span>'+esc(z)+'</span><span class="zone-bar"><i style="width:'+Math.max(3,n/maxZone*100)+'%"></i></span><b>'+n+'</b></div>').join("")+'</div><small class="muted">Distribución por barrio detectado en el texto de la ficha; sin geocodificación ni precisión de portal.</small>':'<p class="muted">Aún no hay anuncios capturados.</p>') ;
 renderOfferGeoMap(rows);
 $("offer-list").innerHTML=rows.length?'<div class="offer-table-wrap"><table class="offer-table"><thead><tr><th>Anuncio</th><th>Precio</th><th>m²</th><th>€/m²</th><th>Zona detectada</th><th>Histórico reciente</th></tr></thead><tbody>'+rows.map(x=>{const h=(x.observations||[]).filter(o=>o.price!=null&&Number.isFinite(Number(o.price))).sort((a,b)=>(a.capturedAt||"").localeCompare(b.capturedAt||"")),a=h.length>1?h[h.length-2]:null,b=h.length?h[h.length-1]:null,delta=a?Number(b.price)-Number(a.price):null,pct=a&&Number(a.price)>0?delta/Number(a.price):null;const historyText=h.length>1?(h.length+" obs. · "+(delta>0?"+":"")+euro(delta)+" ("+(pct>0?"+":"")+new Intl.NumberFormat("es-ES",{style:"percent",maximumFractionDigits:1}).format(pct)+")"):h.length===1?"1 observación":"Sin histórico";return '<tr><td><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.title||("Anuncio "+x.id))+'</a><small>'+(x.type==="obra-nueva"?"Obra nueva":"Segunda mano")+' · ID '+esc(x.id)+'</small></td><td>'+euro(x.price)+'</td><td>'+(x.size??"—")+'</td><td>'+(x.price&&x.size?euro(x.price/x.size):"—")+'</td><td>'+esc(x.zone||"Sin clasificar")+'</td><td>'+historyText+'</td></tr>'}).join("")+'</tbody></table></div>':'<p class="muted">No hay anuncios que cumplan los filtros.</p>';
}

function renderOfferGeoMap(rows){
 const el=$("offer-geo-map");if(!el)return;
 if(offerGeoMap){offerGeoMap.remove();offerGeoMap=null}
 const points=rows.filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lng)&&x.locationPrecision==="portal_coordinate_unverified");
 if(!window.L){el.innerHTML='<p class="muted">No se ha podido cargar el motor cartográfico.</p>';return}
 offerGeoMap=L.map(el,{scrollWheelZoom:false}).setView([40.43,-3.68],11);
 L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(offerGeoMap);
 if(points.length){
  const layer=L.layerGroup().addTo(offerGeoMap);
  points.forEach(x=>{
   const marker=L.circleMarker([x.lat,x.lng],{radius:6,weight:1,fillOpacity:.65}).addTo(layer);
   const title=esc(x.title||("Anuncio "+x.id)),price=x.price==null?"Precio no detectado":fmt(x.price);
   marker.bindPopup('<b>'+title+'</b><br>'+price+'<br>'+esc(x.zone||"Zona sin clasificar")+'<br><small>Coordenada expuesta por Idealista; precisión no verificada.</small><br><a href="'+esc(x.url)+'" target="_blank" rel="noopener">Abrir anuncio</a>');
  });
  const bounds=layer.getBounds();if(bounds.isValid())offerGeoMap.fitBounds(bounds.pad(.12));
  el.insertAdjacentHTML("beforeend",'<div class="geo-map-note">'+points.length+' anuncios con coordenadas expuestas por Idealista. Precisión no verificada; no equivale necesariamente al portal o edificio exacto.</div>');
 }else{
  el.insertAdjacentHTML("beforeend",'<div class="geo-map-note">No hay coordenadas explícitas en las tarjetas capturadas. Se muestra la distribución por barrio detectado, sin asignar puntos artificiales.</div>');
 }
 setTimeout(()=>offerGeoMap?.invalidateSize(),80);
}

async function importOfferCapture(){
 const data=await new Promise(resolve=>{
  let done=false;const finish=value=>{if(done)return;done=true;clearTimeout(timer);document.removeEventListener("tracker-offer-data",handler);resolve(value)};
  const handler=e=>{try{finish(JSON.parse(e.detail||"null"))}catch{finish(null)}};
  const timer=setTimeout(()=>finish(null),2500);
  document.addEventListener("tracker-offer-data",handler,{once:true});
  document.dispatchEvent(new CustomEvent("tracker-offer-read"));
 });
 if(data?.error){alert("No se pudo leer el almacenamiento de la extensión: "+data.error);return}if(!data||!Array.isArray(data.items)){alert("No hay capturas guardadas en Chrome. Abre una búsqueda de Idealista y pulsa «Capturar búsqueda completa» en la banda del conector.");return}
 const merged=new Map(offerInventory.items.map(x=>[x.id,x]));
 data.items.forEach(x=>{
  const old=merged.get(x.id),incoming=Array.isArray(x.observations)?x.observations:(x.capturedAt?[{capturedAt:x.capturedAt,price:x.price,size:x.size,rooms:x.rooms,zone:x.zone,title:x.title,url:x.url,searchKey:x.searchKey||null,crawlId:x.crawlId||null}]:[]);
  const history=[...(old?.observations||[])];
  incoming.forEach(o=>{const key=[o.capturedAt,o.crawlId||"",o.price??"",o.size??""].join("|");if(!history.some(h=>[h.capturedAt,h.crawlId||"",h.price??"",h.size??""].join("|")===key))history.push(o)});
  history.sort((a,b)=>(a.capturedAt||"").localeCompare(b.capturedAt||""));
  merged.set(x.id,old?{...old,...x,firstCapturedAt:old.firstCapturedAt||x.firstCapturedAt,observations:history.slice(-100)}:{...x,observations:history.slice(-100)});
 });
 offerInventory={schema:"idealista-offer-inventory-v1",items:[...merged.values()],captures:data.captures||[],searches:data.searches||[],updatedAt:data.updatedAt||new Date().toISOString()};
 localStorage.setItem(OFFER_KEY,JSON.stringify(offerInventory));renderOfferInventory();
}
$("offer-import")?.addEventListener("click",importOfferCapture);
$("offer-export")?.addEventListener("click",()=>{const blob=new Blob([JSON.stringify(offerInventory,null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="idealista-oferta-capturada.json";a.click();URL.revokeObjectURL(a.href)});
$("offer-clear")?.addEventListener("click",()=>{if(!confirm("¿Borrar el inventario de oferta guardado en este navegador? No afecta a tus favoritos ni a promociones."))return;offerInventory={schema:"idealista-offer-inventory-v1",items:[],captures:[],searches:[],updatedAt:null};localStorage.removeItem(OFFER_KEY);document.dispatchEvent(new CustomEvent("tracker-offer-clear"));renderOfferInventory()});
["offer-area","offer-kind","offer-max-price","offer-min-size"].forEach(id=>$(id)?.addEventListener("input",renderOfferInventory));

function render(){
 const q=$("q").value.toLocaleLowerCase("es"),area=$("area").value,status=$("status").value,conf=$("confidence").value;
 const rows=items.filter(x=>(!q||[x.name,x.developer,x.commercializer,x.district,x.address,x.notes].join(" ").toLocaleLowerCase("es").includes(q))&&(!area||x.district===area||x.area===area)&&(!status||x.status===status)&&(!conf||x.statusConfidence===conf)).sort((a,b)=>(b.lastVerified||"").localeCompare(a.lastVerified||""));
 $("count").textContent=rows.length+" resultados";
 renderDuplicates();
 renderMarketInsights();
 renderUnifiedInventory();
 renderOfferInventory();
 renderMap();
 $("cards").innerHTML=rows.length?rows.map(x=>'<article class="card"><div class="card-top"><span class="badge '+(x.statusConfidence==="lead"?"lead":"")+'">'+esc(statusNames[x.status]||x.status)+'</span><span class="priority">'+(x.statusConfidence==="confirmed"?"● Fuente oficial":"◌ Por validar")+'</span></div><h3>'+esc(x.name)+'</h3><div class="developer">'+esc(x.developer||"Promotora por identificar")+(x.commercializer?" · "+esc(x.commercializer):"")+'</div><div class="meta">'+[x.district,x.area,x.units?x.units+" viviendas":null,x.idealistaStatus==="publicada"?"En Idealista":"Presencia en Idealista por comprobar"].filter(Boolean).map(v=>"<span>"+esc(v)+"</span>").join("")+'</div><div class="price">'+(x.priceFrom!=null?fmt(x.priceFrom)+" desde":"Consultar precio")+'</div><div class="card-foot"><small>Revisado: '+date(x.lastVerified)+'</small><a href="'+esc(x.sourceUrl)+'" target="_blank" rel="noopener">FUENTE ↗</a></div>'+historyMarkup(x)+'<button class="secondary update-card" data-update="'+esc(x.id)+'">Registrar revisión / actualizar</button></article>').join(""):'<div class="empty">No hay promociones con estos filtros.</div>';
 const n=items.length,leads=items.filter(x=>x.statusConfidence==="lead").length,active=items.filter(x=>x.status!=="agotada").length,external=items.filter(x=>x.idealistaStatus!=="publicada").length;
 $("stats").innerHTML=[["Promociones registradas",n],["En seguimiento",active],["Indicios por verificar",leads],["Presencia en Idealista por validar",external]].map(([a,b])=>'<div class="stat"><span>'+a+'</span><strong>'+b+'</strong></div>').join("");
 $("sources").innerHTML=[...sources].sort((a,b)=>a.priority-b.priority).map(s=>'<div class="source"><div><a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.name)+' ↗</a><small>'+esc(s.kind)+" · "+esc(s.method)+'</small></div><span class="priority">P'+s.priority+'</span></div>').join("");
 const results=scanData?.results||[];
 const okCount=results.filter(x=>x.status==="ok").length;
 const manualCount=results.filter(x=>x.status==="manual-review"||/403|captcha|robot|bloquead/i.test(x.error||"")).length;
 const errorCount=results.filter(x=>x.status!=="ok"&&x.status!=="manual-review"&&!(/403|captcha|robot|bloquead/i.test(x.error||""))).length;
 const candidateCount=results.reduce((n,x)=>n+(x.candidateLinks||[]).length,0);
 const ageHours=scanData?.scannedAt?Math.max(0,(Date.now()-Date.parse(scanData.scannedAt))/36e5):null;
 const freshness=ageHours==null?"":ageHours<24?" · Actualizado hace "+Math.round(ageHours)+" h":ageHours<48?" · Actualizado ayer":" · Rastreo de hace "+Math.floor(ageHours/24)+" días";
 $("scan-summary").innerHTML=scanData?'<strong>Último rastreo: '+date(scanData.scannedAt)+freshness+'</strong><span>'+okCount+'/'+results.length+' fuentes consultadas · '+candidateCount+' enlaces candidatos · '+manualCount+' revisiones manuales · '+errorCount+' errores técnicos</span>':'<strong>Primer rastreo automático pendiente</strong><span>El workflow diario generará el primer informe cuando se ejecute.</span>';
 $("scan-results").innerHTML=results.length?results.map(x=>'<div class="source"><div><a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.name||x.sourceId)+'</a><small>'+esc(x.status==="ok"?"Consulta correcta":x.error||x.status)+" · "+date(x.checkedAt)+'</small>'+((x.candidateLinks||[]).slice().sort((a,b)=>(b.relevanceScore||0)-(a.relevanceScore||0)).slice(0,5).map(a=>'<small>↳ <a href="'+esc(a.url)+'" target="_blank" rel="noopener">'+esc(a.title)+'</a> · '+(a.relevanceScore||0)+'/95 · '+esc([...(a.matchedAreas||[]),...(a.signals||[])].join(" · ")||"Indicio genérico")+' · Por validar</small>').join(""))+((x.jsonLdEvidence||[]).slice(0,3).map(a=>'<small>JSON-LD · '+esc(a.type||"Dato estructurado")+': '+esc(a.name||a.description||"")+(a.priceEvidence?" · Precio observado: "+esc(a.priceEvidence):"")+'</small>').join(""))+((x.keywordEvidence||[]).slice(0,2).map(a=>'<small>Texto detectado · '+esc(a)+'</small>').join(""))+'</div><span class="priority">'+((x.candidateLinks||[]).length)+' enlaces<br>'+(x.jsonLdEvidence||[]).length+' datos LD</span></div>').join(""):'<p class="muted">Todavía no hay resultados automáticos.</p>';
}
function persist(){localStorage.setItem(LS,JSON.stringify({updatedAt:new Date().toISOString(),items}));render()}
["q","area","status","confidence"].forEach(id=>$(id).addEventListener("input",render));
function openForm(data={},id=null){editingId=id;const f=$("promotion-form");f.reset();for(const [k,v] of Object.entries(data))if(f.elements[k])f.elements[k].value=v??"";$("form-title").textContent=id?"Registrar revisión de promoción":"Añadir promoción";$("form").showModal()}
$("add").onclick=()=>openForm();$("cancel").onclick=()=>$("form").close();
$("cards").addEventListener("click",e=>{const b=e.target.closest("[data-update]");if(!b)return;const x=items.find(v=>v.id===b.dataset.update);if(x)openForm(x,x.id)});
$("promotion-form").onsubmit=e=>{
 e.preventDefault();const d=Object.fromEntries(new FormData(e.target)),today=new Date().toISOString().slice(0,10);
 const current=editingId?items.find(x=>x.id===editingId):null;
 if(d.lat!==""&&(!Number.isFinite(Number(d.lat))||Math.abs(Number(d.lat))>90)){alert("La latitud debe estar entre -90 y 90.");return}
 if(d.lon!==""&&(!Number.isFinite(Number(d.lon))||Math.abs(Number(d.lon))>180)){alert("La longitud debe estar entre -180 y 180.");return}
 if(d.locationConfidence==="verified"&&(!d.lat||!d.lon||!d.locationSource)){alert("Para marcar una ubicación como verificada debes introducir latitud, longitud y fuente.");return}
 const next={...(current||{}),id:current?.id||"manual-"+Date.now(),name:d.name.trim(),developer:d.developer.trim(),commercializer:d.commercializer.trim(),district:d.district.trim(),area:d.area.trim(),address:d.address.trim(),lat:d.lat!==""?Number(d.lat):null,lon:d.lon!==""?Number(d.lon):null,locationConfidence:d.locationConfidence||"",locationSource:d.locationSource.trim(),status:d.status,priceFrom:d.priceFrom?Number(d.priceFrom):null,sizeFrom:d.sizeFrom?Number(d.sizeFrom):null,units:d.units?Number(d.units):null,sourceUrl:d.sourceUrl,sourceId:current?.sourceId||"manual",statusConfidence:d.statusConfidence||current?.statusConfidence||"lead",idealistaStatus:current?.idealistaStatus||"por comprobar",lastVerified:today,notes:d.notes};
 const snapshot={recordedAt:new Date().toISOString(),status:next.status,priceFrom:next.priceFrom,units:next.units,sourceUrl:next.sourceUrl,confidence:next.statusConfidence,notes:"Revisión registrada manualmente"};
 next.history=[...(current?.history||[]),snapshot];
 if(current)items=items.map(x=>x.id===current.id?next:x);else items.unshift(next);
 editingId=null;persist();$("form").close();
};
$("capture").onclick=()=>{const sourceUrl=prompt("Pega la URL de la ficha o promoción que quieres registrar");if(!sourceUrl)return;try{const parsed=new URL(sourceUrl);if(!["http:","https:"].includes(parsed.protocol))throw Error("La URL debe comenzar por http:// o https://");const title=prompt("Nombre de la promoción","");if(title)openForm({name:title,sourceUrl:parsed.href,notes:"URL añadida manualmente. Verificar promotora, zona, estado, precio y disponibilidad."})}catch(err){alert("URL no válida: "+err.message)}};
$("bookmark").href="javascript:(()=>{const u=location.href,t=document.querySelector('meta[property=\\\"og:title\\\"]')?.content||document.title,d=document.querySelector('meta[name=\\\"description\\\"]')?.content||'';const base='https://gonzsb.github.io/idealista-tracker/promotions.html';window.open(base+'?capture='+encodeURIComponent(JSON.stringify({title:t,url:u,description:d})),'_blank')})()";
const params=new URLSearchParams(location.search);if(params.has("capture")){try{const c=JSON.parse(params.get("capture"));openForm({name:c.title,sourceUrl:c.url,notes:(c.description||"")+"\\nCapturada desde marcador. Verificar datos."});history.replaceState(null,"",location.pathname)}catch{}}
$("export").onclick=()=>{const blob=new Blob([JSON.stringify({schema:"vivienda-promotion-register-v1",items},null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="vivienda-promotions-backup.json";a.click();URL.revokeObjectURL(a.href)};
$("import").onclick=()=>$("file").click();$("file").onchange=async e=>{try{const data=JSON.parse(await e.target.files[0].text());if(!Array.isArray(data.items))throw Error("Formato no válido");const map=new Map(items.map(x=>[x.id,x]));data.items.forEach(x=>map.set(x.id,x));items=[...map.values()];items.forEach(x=>{if(!Array.isArray(x.history))x.history=[]});persist()}catch(err){alert("No se pudo importar: "+err.message)}e.target.value=""};
window.addEventListener("storage",e=>{if(e.key==="idealista-tracker/favoritos/v1")renderUnifiedInventory()});
render();
readOfferInventory();
})();