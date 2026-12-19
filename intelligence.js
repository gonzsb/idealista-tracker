"use strict";
(() => {
let cfg=readPreferences();
const opts=()=>({...decisionDefaults,...cfg.decisions});
const save=()=>localStorage.setItem(preferenceKey,JSON.stringify(cfg));
window.addEventListener("preferences-loaded",()=>{cfg=readPreferences()});
const labels={value:"Valor relativo",location:"Proximidad a casa",size:"Superficie",light:"Planta y luz",condition:"Estado",amenities:"Terraza y servicios",growth:"Potencial"};
const clip=n=>Math.max(0,Math.min(100,n)), num=v=>v===""||v==null?null:Number(v), fmt=n=>n==null?"—":money(n);
const coord=(a,b)=>a!==null&&b!==null&&Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180;
const distance=(a,b)=>{if(!a||!b||!coord(a.lat,a.lon)||!coord(b.lat,b.lon))return null;const t=Math.PI/180,d=Math.sin((b.lat-a.lat)*t/2)**2+Math.cos(a.lat*t)*Math.cos(b.lat*t)*Math.sin((b.lon-a.lon)*t/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,d)))};
const data=r=>(cfg.rows[Tracker.key(r)]||{});
const zone=r=>data(r).zone||(/hispanoam[eé]rica/i.test(r.title)?"Hispanoamérica":/nueva españa/i.test(r.title)?"Nueva España":/pueblo nuevo/i.test(r.title)?"Pueblo Nuevo":null);
const median=a=>{const s=[...a].sort((a,b)=>a-b);return s.length?(s[(s.length-1)>>1]+s[s.length>>1])/2:null};
const quantile=(a,q)=>{const s=[...a].sort((x,y)=>x-y);if(!s.length)return null;const p=(s.length-1)*q,lo=Math.floor(p),hi=Math.ceil(p);return s[lo]+(s[hi]-s[lo])*(p-lo)};
function floorClass(v){
 const s=norm(String(v||""));
 if(!s)return null;
 if(/bajo|entresuelo|semisotano/.test(s))return "bajo";
 if(/atico|ultima/.test(s))return "atico";
 if(/exterior/.test(s))return "exterior";
 if(/interior/.test(s))return "interior";
 const n=Number((s.match(/\d+/)||[])[0]);
 return Number.isFinite(n)?(n<=2?"bajo":n<=5?"medio":"alto"):s;
}
function weightedMedian(rows){
 const sorted=[...rows].sort((a,b)=>a.value-b.value),total=sorted.reduce((sum,x)=>sum+x.weight,0);
 let cumulative=0;for(const x of sorted){cumulative+=x.weight;if(cumulative>=total/2)return x.value}
 return sorted.at(-1)?.value??null;
}
function valuationSize(r){
 const d=data(r),useful=Number(d.useful);
 return useful>0&&r.size>0&&useful<=r.size*1.1&&useful>=r.size*.5?useful:r.size;
}
function valuationUnit(r){
 const size=valuationSize(r);
 return r.type==="inmueble"&&!r.from&&r.price>0&&size>0?r.price/size:null;
}
function conditionClass(value){
 const s=norm(String(value||""));
 if(!s)return null;
 if(/a reformar|para reformar|reforma integral|necesita reforma/.test(s))return "reformar";
 if(/reformado|reformada|renovado|renovada|actualizado|actualizada/.test(s))return "reformado";
 if(/obra nueva|nuevo|nueva construccion/.test(s))return "nuevo";
 if(/buen estado|conservado|habitable|buenas condiciones/.test(s))return "bueno";
 return null;
}
function benchmark(r){
 const d=data(r),targetSize=valuationSize(r),u=valuationUnit(r);if(!u||!(targetSize>0))return null;
 if(d.market>0)return {ref:d.market,n:null,source:d.source||"Referencia manual",delta:u/d.market-1,verified:false,comparables:[]};
 const z=zone(r);if(!z||!r.history.length||d.equivalentGroup)return null;
 const peers=state.items.filter(x=>{
  const xd=data(x),size=valuationSize(x);
  if(!x.active||Tracker.key(x)===Tracker.key(r)||x.from||!valuationUnit(x)||!x.history.length||!(size>0))return false;
  if(x.type!=="inmueble"||xd.equivalentGroup||norm(zone(x)||"")!==norm(z)||Boolean(xd.newBuild)!==Boolean(d.newBuild))return false;
  return size>=targetSize*.7&&size<=targetSize*1.3;
 }).map(x=>{
  const xd=data(x),peerSize=valuationSize(x),ratio=Math.min(peerSize,targetSize)/Math.max(peerSize,targetSize),sizeScore=clip(100-(1-ratio)*250);
  const rf=floorClass(r.floor),xf=floorClass(x.floor),rc=conditionClass(d.conditionText),xc=conditionClass(xd.conditionText);
  const yearScore=d.year>1800&&xd.year>1800?clip(100-Math.abs(d.year-xd.year)*3):null;
  const attributes=[
   {weight:25,score:sizeScore},
   {weight:10,score:r.rooms==null||x.rooms==null?null:(r.rooms===x.rooms?100:Math.max(0,100-Math.abs(r.rooms-x.rooms)*30))},
   {weight:5,score:rf==null||xf==null?null:(rf===xf?100:rf==="bajo"&&xf==="atico"?10:45)},
   {weight:5,score:yearScore},
   {weight:5,score:rc==null||xc==null?null:(rc===xc?100:rc==="reformar"&&xc==="reformado"?0:35)},
   {weight:2.5,score:d.elevator==null||xd.elevator==null?null:(d.elevator===xd.elevator?100:0)},
   {weight:2.5,score:d.terrace==null||xd.terrace==null?null:(d.terrace===xd.terrace?100:0)}
  ];
  const observed=attributes.filter(a=>a.score!=null),availableWeight=observed.reduce((sum,a)=>sum+a.weight,0);
  const attributeCoverage=availableWeight/55*100;
  const similarity=50+(availableWeight?observed.reduce((sum,a)=>sum+a.score*a.weight,0)/availableWeight*.5:0);
  const weight=Math.max(.025,(similarity/100)*(.5+.5*attributeCoverage/100));
  return {row:x,value:valuationUnit(x),similarity,attributeCoverage,weight,sizeBasis:peerSize};
 });
 if(peers.length<opts().peers)return null;
 const rawN=peers.length,rawValues=peers.map(x=>x.value),rawMedian=median(rawValues),rawMad=median(rawValues.map(v=>Math.abs(v-rawMedian))),rawQ1=quantile(rawValues,.25),rawQ3=quantile(rawValues,.75);
 const isOutlier=v=>rawMad>0?Math.abs(.6745*(v-rawMedian)/rawMad)>3.5:(rawQ3>rawQ1&&(v<rawQ1-1.5*(rawQ3-rawQ1)||v>rawQ3+1.5*(rawQ3-rawQ1)));
 const outliers=peers.filter(x=>isOutlier(x.value)),clean=peers.filter(x=>!isOutlier(x.value));
 if(clean.length<opts().peers)return null;
 const values=clean.map(x=>x.value),ref=weightedMedian(clean.map(x=>({value:x.value,weight:x.weight}))),quality=clean.reduce((sum,x)=>sum+x.similarity,0)/clean.length,attributeCoverage=clean.reduce((sum,x)=>sum+x.attributeCoverage,0)/clean.length,plainMedian=median(values),q1=quantile(values,.25),q3=quantile(values,.75),mad=median(values.map(v=>Math.abs(v-plainMedian))),dispersion=plainMedian>0?(q3-q1)/plainMedian*100:null;
 const confidence=clean.length>=5&&quality>=85&&attributeCoverage>=65&&dispersion<=15?"Alta":clean.length>=3&&quality>=75&&attributeCoverage>=45&&dispersion<=30?"Media":"Baja";
 return {ref,n:clean.length,rawN,outlierCount:outliers.length,quality,attributeCoverage,plainMedian,q1,q3,mad,min:Math.min(...values),max:Math.max(...values),dispersion,confidence,source:quality<70?"Favoritos · comparabilidad limitada":quality<85?"Favoritos · comparabilidad media":"Favoritos · comparabilidad alta",delta:u/ref-1,verified:false,comparables:clean.sort((a,b)=>b.similarity-a.similarity)};
}
function valuationSizeForAssessment(r){return valuationSize(r)}
function priceAssessment(r){
 const b=benchmark(r);
 if(!b||!(b.n>=opts().peers)||!(r.size>0)||!(b.ref>0))return null;
 const valuationSize=valuationSizeForAssessment(r);
 const comparableAsking=b.ref*valuationSize;
 const ageDays=r.first?Math.max(0,(Date.now()-Date.parse(r.first))/86400000):null;
 const reductions=r.history.slice(1).filter((h,i)=>h.from===r.history[i].from&&h.price<r.history[i].price).length;
 const discount=2+(reductions>=2?1:0);
 const canSuggestOffer=b.confidence!=="Baja";
 return {comparableAsking,valuationSize,quality:b.quality??null,attributeCoverage:b.attributeCoverage??null,comparables:b.comparables||[],ageDays,reductions,discount,confidence:b.confidence,rawN:b.rawN,outlierCount:b.outlierCount,canSuggestOffer,offerLow:canSuggestOffer?comparableAsking*(1-(discount+2)/100):null,offerHigh:canSuggestOffer?comparableAsking*(1-discount/100):null,n:b.n,source:b.source,plainMedian:b.plainMedian,q1:b.q1,q3:b.q3,mad:b.mad,min:b.min,max:b.max,dispersion:b.dispersion};
}
function score(r){const d=data(r),b=benchmark(r),km=distance(cfg.home,d);const values={value:b&&d.market>0&&d.source?clip(50-b.delta*200):null,location:km==null?null:clip(100-km*10),size:r.size?clip(r.size/120*100):null,light:d.light??null,condition:d.condition??null,amenities:d.amenities??null,growth:d.growth??null};let sum=0,covered=0,total=0;for(const k of Object.keys(defaults)){const w=Number(cfg.weights[k])||0;total+=w;if(values[k]!=null){sum+=w*values[k];covered+=w}}return {score:covered&&total?sum/total:null,coverage:total?covered/total*100:0,km,values}}
const active=()=>state.items.filter(r=>r.active);
const root=document.createElement("section");root.className="intel";root.innerHTML='<div class="intel-head"><div><small>REAL ESTATE INTELLIGENCE</small><h2>Centro de decisiones</h2></div><span class="sub">Datos locales · sin API externa</span></div><nav class="intel-tabs" aria-label="Módulos"></nav><div id="intel-body"></div>';
document.querySelector(".stats").after(root);
const body=root.querySelector("#intel-body"),tabs=root.querySelector("nav");
const fold=button("☰ Secciones",()=>{root.classList.toggle("collapsed");fold.setAttribute("aria-expanded",String(!root.classList.contains("collapsed")))});
fold.setAttribute("aria-expanded","true");root.querySelector(".intel-head").prepend(fold);
const modules=["Resumen","Decisiones","Favoritos","Radar","Oportunidades","Ranking","Comparador","Mercado","Price Tracker","Mapa","Simulador","Analista","Pipeline","Calidad","Scoring"];
let current="Resumen", chosen=null, promotionInventory=[];
fetch("data/promotions.json",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(d=>{if(Array.isArray(d?.items)){promotionInventory=d.items; if(current==="Oportunidades")draw()}}).catch(()=>{});
const navLabels={"Price Tracker":"Evolución de precios",Pipeline:"Seguimiento",Scoring:"Modelo de scoring",Calidad:"Calidad de datos"};
const navGroups={Resumen:"Mi espacio",Mercado:"Inteligencia",Pipeline:"Gestión"};
$("sync").prepend(uiIcon("sync"));
const add=(parent,tag,text,cls)=>{const n=el(tag,text,cls);parent.append(n);return n};
function field(p,label,value,cb,type="number"){const l=add(p,"label",label),i=document.createElement("input");i.type=type;i.value=value??"";if(type==="number")i.step="any";l.append(i);i.onchange=()=>cb(type==="number"?num(i.value):i.value);return i}
function booleanField(p,label,value,cb){const l=add(p,"label",label),s=document.createElement("select");for(const [v,t] of [["","Sin confirmar"],["true","Sí"],["false","No"]]){const o=document.createElement("option");o.value=v;o.textContent=t;s.append(o)}s.value=value==null?"":String(value);l.append(s);s.onchange=()=>cb(s.value===""?null:s.value==="true");return s}
function table(headers,rows){const wrap=add(body,"div",null,"scroll"),t=add(wrap,"table"),h=add(t,"tr");headers.forEach(x=>add(h,"th",x));rows.forEach(row=>{const tr=add(t,"tr");row.forEach(x=>{const td=add(tr,"td");if(x instanceof Node)td.append(x);else td.textContent=x??"—"})})}
function selectRow(){const rows=active();if(!rows.length){add(body,"p","No hay favoritos.");return null}const s=add(body,"select");for(const r of rows){const o=add(s,"option",r.title+" · "+r.id);o.value=Tracker.key(r)}if(!rows.some(r=>Tracker.key(r)===chosen))chosen=Tracker.key(rows[0]);s.value=chosen;s.onchange=()=>{chosen=s.value;draw()};return rows.find(r=>Tracker.key(r)===chosen)}
function patch(r,k,v){cfg.rows[Tracker.key(r)]={...data(r),[k]:v};save()}
function draw(){body.replaceChildren();tabs.replaceChildren();document.querySelector(".workspace").hidden=!["Favoritos","Comparador"].includes(current);root.dataset.view=current;document.querySelector(".intro h1").textContent=current==="Resumen"?"Panorama inmobiliario":(navLabels[current]||current);
for(const m of modules){
 if(navGroups[m])add(tabs,"span",navGroups[m],"nav-section");
 const b=button(navLabels[m]||m,()=>{current=m;draw();window.scrollTo(0,0)},m===current?"primary":"quiet");
 b.prepend(uiIcon(m));if(m===current)b.setAttribute("aria-current","page");tabs.append(b);
}
if(current==="Favoritos"||current==="Comparador"){drawList();if(current==="Comparador")add(body,"p","Marca las viviendas que quieras comparar y pulsa Comparar.");}
if(current==="Pipeline"){
  const r=selectRow();if(!r)return;
  const d=data(r),grid=add(body,"div",null,"intel-grid");
  const stages=["Favorito","Pendiente de analizar","Preseleccionado","Contacto pendiente","Visita programada","Visitado","Segunda visita","En negociación","Oferta realizada","Descartado","Reservado","Comprado"];
  const status=add(add(grid,"label","Estado de compra"),"select");
  for(const name of stages)add(status,"option",name);
  status.value=d.stage||stages[0];status.onchange=()=>patch(r,"stage",status.value);
  for(const [key,label,type] of [["visit","Fecha de visita","date"],["contact","Contacto","text"],["next","Próxima acción","text"],["notes","Notas de visita","text"],["offer","Oferta (€)","number"],["counter","Contraoferta (€)","number"],["reason","Motivo de descarte","text"]])field(grid,label,d[key],v=>patch(r,key,v),type);
}
if(current==="Calidad"){
  const checks=r=>[!r.history.length&&"Sin lectura de precio",!r.price&&"Sin precio",r.type==="inmueble"&&!r.size&&"Sin superficie",!coord(data(r).lat,data(r).lon)&&"Sin coordenadas",data(r).equivalentGroup&&"Posible duplicado",r.type==="inmueble"&&!benchmark(r)&&"Sin comparables"].filter(Boolean);
  table(["Referencia","Ficha","Pendientes"],active().map(r=>[r.id,button(r.title,()=>{chosen=Tracker.key(r);current="Analista";draw()}),checks(r).join(" · ")||"Sin incidencias"]));
}

const openRow=(r,m)=>{chosen=Tracker.key(r);current=m;draw()};
const set=(key,v)=>{cfg.decisions={...cfg.decisions,[key]:v};save();draw()};
if(current==="Resumen"){drawMadridOverview({body,rows:active(),zone,median,button,add,showDetail,score,options:opts(),set,open:m=>{current=m;draw()}});}
if(current==="Decisiones")drawDecisionView({body,add,button,rows:state.items,data,score,zone,median,table,field,openRow,options:opts(),set});
if(current==="Radar")IdealistaRadar.render({body,add,button,favorites:state.items,data,zone,onZone:(r,v)=>{patch(r,"zone",v);draw()},open:openRow});

if(current==="Oportunidades"){
 const homes=active().filter(r=>r.type==="inmueble"&&!r.from).map(r=>{const s=score(r),d=data(r),missing=[!r.price&&"precio",!r.size&&"superficie",!zone(r)&&"zona",!r.history.length&&"histórico",!coord(d.lat??null,d.lon??null)&&"ubicación",!benchmark(r)&&"comparables"].filter(Boolean);return {r,s,missing,priority:Math.round((s.score??0)*.65+(s.coverage??0)*.2+(missing.length===0?15:0))}});
 homes.sort((a,b)=>b.priority-a.priority);
 const promos=promotionInventory.filter(p=>p.status!=="agotada").map(p=>{
  const age=p.lastVerified?Math.max(0,(Date.now()-Date.parse(p.lastVerified))/86400000):null;
  const missing=[!p.priceFrom&&"precio",!p.sizeFrom&&"superficie",!p.district&&!p.area&&"zona",!p.address&&"dirección",!p.sourceUrl&&"fuente",!p.lastVerified&&"fecha"].filter(Boolean);
  const area=(p.district||"")+" "+(p.area||"");
  const target=/nueva españa|hispanoamerica|ciudad lineal|arturo soria|ciudad jardin|chamartin|concepcion|san pascual|san juan bautista|prosperidad|el viso|colina|quintana/i.test(area);
  const fresh=age!=null&&age<=30, official=p.statusConfidence==="confirmed";
  const status=["proximo","precomercializacion","comercializacion"].includes(p.status);
  const points=(target?25:0)+(official?20:8)+(fresh?15:0)+(p.priceFrom?10:0)+(p.sizeFrom?10:0)+(status?10:5)+(p.sourceUrl?5:0)+(p.address?5:0);
  const priority=Math.max(0,Math.min(100,points-Math.max(0,missing.length-2)*4-(age!=null&&age>90?10:0)));
  const action=!official?"Validar promotora y estado":!fresh?"Actualizar disponibilidad y precio":!p.priceFrom||!p.sizeFrom?"Completar precio y superficie":"Contrastar costes y solicitar dossier";
  return {p,age,missing,priority,target,official,action};
 }).sort((a,b)=>b.priority-a.priority);
 add(body,"p","Prioridad de revisión, no probabilidad de compra ni tasación. Los dos inventarios se ordenan por separado porque sus datos y unidades de comparación son distintos.","sub");
 const summary=add(body,"div",null,"intel-grid");
 for(const [label,value] of [["Viviendas activas",homes.length],["Promociones en seguimiento",promos.length],["Promociones con fuente oficial",promos.filter(x=>x.official).length],["Promociones revisadas >30 días",promos.filter(x=>x.age==null||x.age>30).length]]){const box=add(summary,"div",null,"surface");add(box,"small",label);add(box,"h3",String(value))}
 add(body,"h3","Viviendas favoritas · calidad y encaje");
 table(["Activo","Prioridad","Scoring","Cobertura","Datos pendientes","Siguiente paso"],homes.slice(0,12).map(({r,s,missing,priority})=>[button(r.title,()=>{chosen=Tracker.key(r);current="Analista";draw()},"quiet"),priority+"/100",s.score==null?"Sin score":s.score.toFixed(0)+"/100",s.coverage.toFixed(0)+"%",missing.join(", ")||"Ficha completa",missing.includes("precio")||missing.includes("superficie")?"Completar ficha":!benchmark(r)?"Buscar comparables":"Revisar simulador"]));
 add(body,"h3","Obra nueva · prioridad de validación");
 table(["Promoción","Zona","Estado","Precio desde","Prioridad","Confianza / antigüedad","Siguiente paso"],promos.slice(0,15).map(({p,age,priority,official,action})=>[external(p.name,p.sourceUrl||"#"),p.district||p.area||"—",({proximo:"Próximo lanzamiento",precomercializacion:"Precomercialización",comercializacion:"Comercialización",construccion:"En construcción",ultimas:"Últimas viviendas"}[p.status]||p.status||"Sin confirmar"),p.priceFrom?fmt(p.priceFrom):"Consultar",priority+"/100",(official?"Oficial":"Indicio")+" · "+(age==null?"fecha n/d":Math.floor(age)+" días"),action]));
 add(body,"p","Regla de prioridad de promociones: zona objetivo (25), confirmación oficial (20), revisión reciente (15), precio y superficie (10 cada uno), fase comercial (10), fuente y dirección (5 cada uno). Se penalizan fichas incompletas y revisiones antiguas. Los puntos sirven para ordenar trabajo de verificación, no para afirmar que una promoción sea mejor inversión.","caption");
 const comparison=add(body,"section",null,"surface");
 add(comparison,"h3","Comparador de coste de adquisición");
 add(comparison,"p","Selecciona viviendas y promociones con precio y superficie disponibles. Se aplican hipótesis homogéneas de financiación y gastos para comparar el desembolso; no se estima el valor de mercado.","caption");
 const candidates=[
  ...active().filter(r=>r.price>0&&r.size>0).map(r=>({key:"fav:"+Tracker.key(r),name:r.title,kind:r.type==="obra-nueva"?"Obra nueva favorita":"Segunda mano",price:r.price,size:r.size,from:r.from===true,newer:r.type==="obra-nueva"||data(r).newBuild===true,row:r,extra:data(r)})),
  ...promotionInventory.filter(p=>p.status!=="agotada"&&p.priceFrom>0&&p.sizeFrom>0).map(p=>({key:"promo:"+p.id,name:p.name,kind:"Promoción · precio desde",price:p.priceFrom,size:p.sizeFrom,from:true,newer:true,row:{id:p.id,type:"obra-nueva",title:p.name,price:p.priceFrom,size:p.sizeFrom},extra:{newBuild:true}}))
 ];
 const assumptions={down:20,fees:1.5,ren:0,rate:3,years:25};
 const controls=add(comparison,"div",null,"intel-grid");
 const selected=new Set(candidates.slice(0,Math.min(4,candidates.length)).map(x=>x.key));
 const excludedPromos=promotionInventory.filter(p=>p.status!=="agotada"&&!(p.priceFrom>0&&p.sizeFrom>0)).length;
 add(comparison,"p",excludedPromos+" promociones no entran aún en esta comparación porque no tienen simultáneamente precio y superficie verificables. No se estima una superficie ni un €/m² por defecto.","caption");

 const output=add(comparison,"div");
 const renderComparison=()=>{
  output.replaceChildren();
  const chosenItems=candidates.filter(x=>selected.has(x.key));
  if(!chosenItems.length){add(output,"p","Selecciona al menos una opción para comparar.","sub");return}
  const results=chosenItems.map(x=>{
   const scenario={down:assumptions.down,fees:assumptions.fees,ren:assumptions.ren,rate:assumptions.rate,years:assumptions.years,newer:x.newer,size:x.size,purchase:x.price};
   const v=purchaseScenario(x.row,{...x.extra,scenario});
   return {...x,v,costM2:v.total&&x.size?v.total/x.size:null};
  }).sort((a,b)=>(a.v.total??Infinity)-(b.v.total??Infinity));
  const wrap=add(output,"div",null,"scroll"),t=add(wrap,"table"),head=add(t,"tr");["Activo","Precio base","Impuestos","Reforma","Coste total","Efectivo inicial","Cuota/mes","Coste total/m²"].forEach(h=>add(head,"th",h));results.forEach(x=>{const tr=add(t,"tr");[x.name+(x.from?" · desde":""),money(x.price),money(x.v.taxes),money(x.v.renovation),money(x.v.total),money(x.v.cash),money(x.v.monthly),money(x.costM2)].forEach(v=>add(tr,"td",v))});
  add(output,"p","Las promociones se calculan sobre precio y superficie mínimos publicados: el resultado es un escenario orientativo desde, no el coste de una unidad concreta. La cuota excluye comunidad, IBI, seguros y suministros. AJD/ITP, gastos y financiación deben confirmarse para cada operación.","caption");
 };
 for(const [key,label,min,max] of [["down","Entrada (%)",0,100],["fees","Otros gastos (%)",0,15],["ren","Reforma (€/m²)",0,5000],["rate","TIN anual (%)",0,20],["years","Plazo hipotecario (años)",1,40]]){
  field(controls,label,assumptions[key],v=>{if(v!=null&&v>=min&&v<=max){assumptions[key]=v;renderComparison()}}, "number");
 }
 const picker=add(comparison,"div",null,"intel-grid");
 for(const x of candidates){
  const label=add(picker,"label",x.name+" · "+x.kind);
  const input=document.createElement("input");input.type="checkbox";input.checked=selected.has(x.key);
  input.onchange=()=>{if(input.checked){if(selected.size>=8){input.checked=false;return}selected.add(x.key)}else selected.delete(x.key);renderComparison()};
  label.prepend(input);
 }
 renderComparison();

}
if(current==="Ranking"){add(body,"p","Puntuación conservadora: los criterios desconocidos no aportan puntos. Cobertura separada. No equivale a tasación.","sub");table(["Vivienda","Precio","€/m²","Distancia","Conservador","Observado","Intervalo posible","Cobertura"],active().filter(r=>r.type==='inmueble'&&!r.from).map(r=>({r,s:score(r)})).sort((a,b)=>(b.s.score??-1)-(a.s.score??-1)).map(({r,s})=>[button(r.title,()=>{chosen=Tracker.key(r);current="Analista";draw()},"quiet"),price(r),fmt(unit(r)),s.km==null?"—":s.km.toFixed(2)+" km",s.score==null?"—":s.score.toFixed(1),s.coverage?(s.score*100/s.coverage).toFixed(1):"—",[(s.score||0).toFixed(0),((s.score||0)+100-s.coverage).toFixed(0)].join("–"),s.coverage.toFixed(0)+"%"]));}
if(current==="Scoring"){const models={"Equilibrado":[25,15,15,15,10,10,10],"Calidad de vida":[15,20,15,20,10,15,5],"Valor económico":[40,5,10,5,15,5,20],"Máxima proximidad":[15,40,10,15,10,5,5],"Obra nueva":[20,15,10,15,15,20,5],"Reforma y creación de valor":[30,10,15,10,15,5,15]};
const picker=add(add(body,"label","Modelo de scoring"),"select");
add(picker,"option","Personalizado");
for(const name of Object.keys(models))add(picker,"option",name);
picker.value=Object.keys(models).find(name=>models[name].every((v,n)=>v===cfg.weights[Object.keys(defaults)[n]]))||"Personalizado";
picker.onchange=()=>{const weights=models[picker.value];if(!weights)return;cfg.weights=Object.fromEntries(Object.keys(defaults).map((k,n)=>[k,weights[n]]));cfg.locked={};save();draw()};
const grid=add(body,"div",null,"intel-grid");
const sum=Object.values(cfg.weights).reduce((a,b)=>a+b,0);
add(body,"p","Total "+sum+"%. Los cambios se reparten entre criterios desbloqueados. Elegir un modelo restablece los bloqueos.");
for(const k of Object.keys(defaults)){
 const box=add(grid,"div"),label=add(box,"label",labels[k]+" · "+cfg.weights[k]+"%"),slider=add(label,"input");
 slider.type="range";slider.min=0;slider.max=100;slider.value=cfg.weights[k];slider.disabled=Boolean(cfg.locked?.[k])||sum!==100;
 slider.oninput=()=>{label.firstChild.textContent=labels[k]+" · "+slider.value+"%"};
 slider.onchange=()=>{cfg.weights=allocateWeights(cfg.weights,cfg.locked||{},k,+slider.value);save();draw()};
 const lock=add(add(box,"label","Bloquear peso"),"input");lock.type="checkbox";lock.checked=Boolean(cfg.locked?.[k]);
 lock.onchange=()=>{cfg.locked={...cfg.locked,[k]:lock.checked};save();draw()};
}
add(body,"h3","Punto de referencia privado");add(body,"p","Introduce las coordenadas de tu domicilio desde el mapa. No se publican en GitHub ni se envían a terceros.");const home=add(body,"div",null,"intel-grid");let lat=cfg.home?.lat??null,lon=cfg.home?.lon??null;field(home,"Latitud",lat,v=>lat=v);field(home,"Longitud",lon,v=>lon=v);body.append(button("Guardar referencia",()=>{if(!coord(lat,lon)){alert("Coordenadas no válidas");return}cfg.home={lat,lon};save();draw()}));}
if(current==="Mercado"){
 add(body,"p","Contrasta dos capas independientes: comparables individuales de tus favoritos y evolución oficial del mercado. Las tasas oficiales reflejan evolución de compraventas; no son precios de anuncio ni una tasación individual.");
 table(["Vivienda","€/m² anuncio","Referencia comparables","Desviación vs. comparables","Fuente"],active().filter(r=>r.type==='inmueble'&&!r.from).map(r=>{const b=benchmark(r);return [r.title,fmt(unit(r)),fmt(b?.ref),b?(b.delta*100).toFixed(1)+"%":"—",b?b.source+(b.n?" · n="+b.n:""):"Sin comparables"]}));
 const registralBox=add(body,"section",null,"surface");
 add(registralBox,"h3","Referencia registral por barrio · 2025");
 add(registralBox,"p","Cargando una reproducción secundaria de la estadística registral municipal…","caption");
 fetch("data/registral-madrid-secondary.json?v=20261218-secondary-registral1").then(response=>{if(!response.ok)throw new Error("HTTP "+response.status);return response.json()}).then(registral=>{
  registralBox.replaceChildren();
  add(registralBox,"h3","Referencia registral por barrio · "+registral.referenceYear);
  const targetAreas=new Set(["Nueva España","Hispanoamérica","Ciudad Jardín","Prosperidad","El Viso","La Concepción","San Pascual","San Juan Bautista","Colina","Quintana","Atalaya","Costillares"]);
  const rows=registral.records.filter(row=>targetAreas.has(row.neighbourhood)).map(row=>[
   row.neighbourhood+" · "+row.district,
   row.priceSecondHandEurM2?fmt(row.priceSecondHandEurM2):"—",
   row.priceAllEurM2?fmt(row.priceAllEurM2):"—",
   row.priceNewBuildEurM2?fmt(row.priceNewBuildEurM2):"—",
   row.transactions==null?"—":Number(row.transactions).toLocaleString("es-ES"),
   row.meanBuiltAreaM2==null?"—":Number(row.meanBuiltAreaM2).toLocaleString("es-ES",{maximumFractionDigits:1})+" m²",
   row.newBuildSharePct==null?"—":Number(row.newBuildSharePct).toLocaleString("es-ES",{maximumFractionDigits:1})+"%"
  ]);
  table(["Barrio","Usada €/m²","Total €/m²","Obra nueva €/m²","Compraventas","Superficie media","Cuota obra nueva"],rows);
  add(registralBox,"p",registral.recordCount+" barrios incluidos · actualización "+humanDate(registral.fetchedAt.slice(0,10))+".","caption");
  add(registralBox,"p",registral.provenance.warning,"caption");
  const pctCell=v=>v==null?"—":(Number(v)>0?"+":"")+Number(v).toLocaleString("es-ES",{maximumFractionDigits:1})+"%";
  const priceTrends=registral.records.filter(row=>targetAreas.has(row.neighbourhood)).map(row=>[
   row.neighbourhood,pctCell(row.priceYoYPct),pctCell(row.price5yPct),pctCell(row.priceVsPreviousPeakPct),
   pctCell(row.priceLongRunCagrPct),row.priceLongRunSpan==null?"—":Number(row.priceLongRunSpan)+" años"
  ]);
  const trendBox=add(registralBox,"section",null,"surface");
  add(trendBox,"h3","Trayectoria registral del barrio · indicadores derivados");
  table(["Barrio","Precio Δ 1 año","Precio Δ 5 años","Vs. máximo previo","CAGR largo plazo","Periodo CAGR"],priceTrends);
  const transactionTrends=registral.records.filter(row=>targetAreas.has(row.neighbourhood)).map(row=>[
   row.neighbourhood,pctCell(row.transactionsYoYPct),pctCell(row.transactions5yPct)
  ]);
  add(trendBox,"h3","Actividad registral · evolución de compraventas");
  table(["Barrio","Compraventas Δ 1 año","Compraventas Δ 5 años"],transactionTrends);
  add(trendBox,"p","Son indicadores calculados por el publicador a partir de series municipales registrales; no son la serie anual completa. El crecimiento a cinco años es acumulado, no anualizado. El CAGR largo plazo sí está anualizado y su periodo puede variar por barrio. «Vs. máximo previo» compara con el máximo histórico anterior. Se mantiene la procedencia secundaria sin cotejo fila a fila.","caption");
  const districtHistoryBox=add(registralBox,"section",null,"surface");
  add(districtHistoryBox,"h3","Histórico anual registral por distrito · 2007–2025");
  add(districtHistoryBox,"p","Cargando transcripción secundaria del histórico anual por distrito…","caption");
  fetch("data/registral-district-history-secondary.json?v=20261219-district-history1").then(response=>{if(!response.ok)throw new Error("HTTP "+response.status);return response.json()}).then(history=>{
   districtHistoryBox.replaceChildren();
   add(districtHistoryBox,"h3","Histórico anual registral por distrito · 2007–2025");
   const fmtPrice=v=>Number(v).toLocaleString("es-ES",{minimumFractionDigits:2,maximumFractionDigits:2})+" €/m²";
   history.records.forEach(record=>{
    const series=record.series||[],first=series[0],last=series[series.length-1];
    const change=first&&last?(last.priceUsedEurM2/first.priceUsedEurM2-1)*100:null;
    const cagr=first&&last?((last.priceUsedEurM2/first.priceUsedEurM2)**(1/(last.year-first.year))-1)*100:null;
    const details=add(districtHistoryBox,"details",null,"history-series");
    add(details,"summary",record.district+" · "+(last?fmtPrice(last.priceUsedEurM2):"—")+" en "+(last?.year||"—")+(change==null?"":" · "+(change>0?"+":"")+change.toFixed(1)+"% desde "+first.year));
    const rows=series.map((point,index)=>[
     String(point.year),fmtPrice(point.priceUsedEurM2),
     index===0?"—":((point.priceUsedEurM2/series[index-1].priceUsedEurM2-1)*100).toFixed(1)+"%"
    ]);
    const wrap=add(details,"div",null,"scroll"),tbl=add(wrap,"table"),head=add(tbl,"tr");
    ["Año","Precio usado","Variación anual"].forEach(label=>add(head,"th",label));
    rows.forEach(row=>{const tr=add(tbl,"tr");row.forEach(value=>add(tr,"td",value))});
    add(details,"p","CAGR "+(cagr==null?"—":cagr.toFixed(2)+"% anual")+" · serie secundaria transcrita; no utilizar como tasación.","caption");
   });
   add(districtHistoryBox,"p",history.provenance.warning,"caption");
   const sourceList=add(districtHistoryBox,"p",null,"caption");
   add(sourceList,"a","Serie oficial Ayuntamiento de Madrid","").href=history.provenance.officialSeriesUrl;
   add(sourceList,"span"," · Publicador: El Cerebro Inversor");
  }).catch(error=>{districtHistoryBox.replaceChildren();add(districtHistoryBox,"h3","Histórico anual registral por distrito · 2007–2025");add(districtHistoryBox,"p","No se pudo cargar el histórico secundario ("+error.message+"). Se mantiene la referencia registral de barrio independiente.","caption")});
  const positioning=add(registralBox,"section",null,"surface");
  add(positioning,"h3","Posicionamiento exploratorio de anuncios frente al barrio");
  add(positioning,"p","Compara el €/m² anunciado de tus viviendas usadas con el precio medio registral de vivienda usada del barrio seleccionado. La zona debe estar guardada en la ficha; no se asigna automáticamente por dirección ni por título salvo las reglas explícitas ya existentes. No es una tasación ni una recomendación de oferta.","caption");
  const registryByArea=new Map(registral.records.map(row=>[String(row.neighbourhood).normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase(),row]));
  const positioned=active().filter(r=>{
   const d=data(r),title=String(r.title||"");
   return r.type==="inmueble"&&!r.from&&d.newBuild!==true&&!/obra nueva|promocion|promoción/i.test(title)&&Number(r.price)>0&&Number(r.size)>0;
  }).map(r=>{
   const area=zone(r),key=String(area||"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase(),reference=registryByArea.get(key),asking=unit(r);
   if(!area||!reference||!(asking>0)||!(reference.priceSecondHandEurM2>0))return null;
   const delta=asking/reference.priceSecondHandEurM2-1;
   return [button(r.title,()=>{chosen=Tracker.key(r);current="Analista";draw()}),area,fmt(asking),fmt(reference.priceSecondHandEurM2),(delta>0?"+":"")+(delta*100).toFixed(1)+"%"];
  }).filter(Boolean);
  if(positioned.length)table(["Vivienda","Barrio","Anuncio €/m²","Registro usado €/m²","Diferencial indicativo"],positioned);
  else add(positioning,"p","Aún no hay viviendas usadas con barrio identificado y precio/superficie suficientes para este contraste. Asigna el barrio en Radar para habilitarlo.","caption");
  add(positioning,"p","El diferencial es una señal de cribado, no una comparación homogénea: enfrenta €/m² de anuncio con un promedio registral secundario de 2025. No se conoce con certeza la equivalencia entre superficies anunciadas y registrales, ni se homogeneizan antigüedad, estado, planta o microzona. Se elimina la extrapolación a diferencia total porque podría inducir a error. No representa ahorro potencial, descuento negociable ni valor de mercado.","caption");
  const links=add(registralBox,"p");
  links.append(external("Publicador y descarga de datos abiertos",registral.provenance.publisherUrl)," · ");
  links.append(external("Serie oficial Ayuntamiento de Madrid",registral.provenance.officialSeriesUrl));
  add(registralBox,"p","La tabla incluye precio medio declarado de vivienda usada, total y obra nueva, volumen de compraventas y superficie media. La cuota de obra nueva es la proporción de compraventas nuevas según la reproducción publicada. No equivale a una medida de liquidez temporal ni a tiempo de venta. Esta capa se muestra únicamente como referencia exploratoria separada. No alimenta el scoring, la valoración individual ni la estrategia de oferta hasta cotejar los valores con la exportación oficial. Arturo Soria no es un barrio administrativo; no se asigna a un barrio sin dirección verificada.","caption");
 }).catch(error=>{registralBox.replaceChildren();add(registralBox,"h3","Referencia registral por barrio pendiente");add(registralBox,"p","No se pudo cargar la reproducción secundaria: "+error.message,"caption")});
 const localBox=add(body,"section",null,"surface");
 add(localBox,"h3","Contraste con precio oficial estimado promedio por distrito");
 add(localBox,"p","Comparación orientativa para vivienda usada. Solo se asigna distrito cuando la zona guardada coincide con una agrupación territorial explícita; Arturo Soria queda sin asignación automática por atravesar más de un distrito.","caption");
 add(localBox,"p","Cargando referencias IPVCM…","caption");
 fetch("data/market-estimates.json?v=20261218-favorite-district-benchmark1").then(response=>{if(!response.ok)throw new Error("HTTP "+response.status);return response.json()}).then(estimates=>{
  localBox.replaceChildren();
  add(localBox,"h3","Contraste con precio oficial estimado por distrito · "+estimates.latestPeriod);
  const normalizeDistrict=value=>String(value||"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().trim();
  const areaToDistrict=new Map();
  const districtNames=new Set(estimates.districts.map(name=>normalizeDistrict(name)));
  for(const [district,areas] of [["Chamartín",["Nueva España","Hispanoamérica","Ciudad Jardín","Prosperidad","El Viso"]],["Ciudad Lineal",["Ciudad Lineal","Concepción","San Pascual","San Juan Bautista","Colina","Quintana"]]])for(const area of areas)areaToDistrict.set(normalizeDistrict(area),district);
  const eligible=active().filter(r=>r.type==="inmueble"&&!r.from&&!data(r).newBuild&&!/obra nueva|promocion|promoción/i.test(r.title||""));
  const rows=eligible.map(r=>{
   const d=data(r),z=zone(r),explicit=d.district&&districtNames.has(normalizeDistrict(d.district))?d.district:null;
   const district=explicit||areaToDistrict.get(normalizeDistrict(z||""));
   const official=district?estimates.records.find(x=>normalizeDistrict(x.district)===normalizeDistrict(district)&&x.period===estimates.latestPeriod):null;
   const asking=r.price>0&&r.size>0?r.price/r.size:null,delta=official&&asking>0?asking/official.value-1:null;
   return [r.title,district||"Sin asignación fiable",asking?fmt(asking):"—",official?fmt(official.value):"—",delta==null?"—":(delta>0?"+":"")+(delta*100).toFixed(1)+"%",official?"IPVCM · "+official.period:"No comparable"];
  });
  table(["Vivienda","Distrito de referencia","€/m² anuncio","€/m² oficial estimado promedio","Diferencial","Cobertura"],rows);
  add(localBox,"p","El diferencial compara precio y superficie anunciados (€/m²) con el precio estimado promedio modelizado de vivienda usada por distrito. La estadística utiliza superficie construida homogénea, por lo que la diferencia de bases de superficie puede distorsionar el resultado. Tampoco homogeneiza antigüedad, microzona ni tipología: es una señal contextual, no una tasación ni una recomendación de oferta. Se excluye obra nueva y Arturo Soria sin distrito confirmado.","caption");
  const source=add(localBox,"p");source.append(external("Fuente oficial IPVCM · precio estimado promedio por distrito",estimates.sourceUrl));
 }).catch(error=>{localBox.replaceChildren();add(localBox,"h3","Contraste distrital pendiente");add(localBox,"p","No se pudieron cargar las estimaciones oficiales: "+error.message,"caption")});
 const official=add(body,"section",null,"surface");
 add(official,"h3","Indicadores oficiales · último trimestre disponible");
 add(official,"p","Cargando datos oficiales…","caption");
 fetch("data/market-context.json?v=20261218-market-context1").then(response=>{if(!response.ok)throw new Error("HTTP "+response.status);return response.json()}).then(ctx=>{
  official.replaceChildren();add(official,"h3","Indicadores oficiales · "+ctx.referencePeriod.replace("-T"," T"));
  add(official,"p","Actualizado "+humanDate(ctx.updatedAt)+" · publicación "+humanDate(ctx.releaseDate),"caption");
  const grid=add(official,"div",null,"intel-grid");
  for(const item of ctx.indicators){const card=add(grid,"div",null,"surface");add(card,"small",item.label);add(card,"strong",(item.value>0?"+":"")+item.value.toFixed(1)+item.unit);add(card,"p",item.measure+" · "+item.source,"caption");card.append(external("Consultar fuente",item.url))}
  add(official,"h3","Cómo interpretar estos indicadores");
  for(const note of ctx.methodology)add(official,"p",note,"caption");
  add(official,"h3","Contexto territorial · distritos de Madrid");
  if(ctx.territorial){
   add(official,"p",ctx.territorial.description,"caption");
   const areas=add(official,"div",null,"intel-grid");
   for(const area of ctx.territorial.priorityAreas){const card=add(areas,"div",null,"surface");add(card,"small",area.areas.join(" · "));add(card,"strong",area.district);add(card,"p",area.note,"caption")}
   const districtBox=add(official,"div",null,"surface");
   add(districtBox,"h4","Series oficiales por distrito");
   add(districtBox,"p","Cargando observaciones territoriales validadas…","caption");
   fetch("data/market-districts.json?v=20261218-district-series1").then(response=>{if(!response.ok)throw new Error("HTTP "+response.status);return response.json()}).then(market=>{
    districtBox.replaceChildren();
    add(districtBox,"h4","Series oficiales por distrito · "+(market.latestPeriod||"último periodo"));
    const estimateLink=add(districtBox,"p");estimateLink.append(external("Consultar precio estimado oficial en €/m² · visualizador IECM","https://iestadis.edatos.io/statistical-visualizer/visualizer/data.html?agencyId=IECM&resourceId=307_000013&resourceType=dataset&version=~latest"));
    add(districtBox,"p",market.recordCount+" observaciones · "+market.districtCount+" distritos · descarga "+humanDate(market.fetchedAt.slice(0,10)),"caption");
    const normalizeText=value=>norm(String(value||"")).replace(/\\s+/g," ").trim();
    for(const area of ctx.territorial.priorityAreas){
     const key=normalizeText(area.district);
     const rows=market.records.filter(row=>{const territory=normalizeText(row.district);return territory===key||territory.endsWith(" "+key)||territory.includes(key)});
     const latest=rows.filter(row=>String(row.year)+"-"+String(row.period)===market.latestPeriod);
     const yoy=latest.find(row=>/igual período del año anterior/i.test(row.indicator));
     const qoq=latest.find(row=>/periodo anterior/i.test(row.indicator));
     const index=latest.find(row=>row.indicator==="Serie");
     const history=rows.filter(row=>row.indicator==="Serie").sort((a,b)=>a.year-b.year||Number(String(a.period).replace(/\\D/g,""))-Number(String(b.period).replace(/\\D/g,""))).slice(-4);
     const card=add(districtBox,"div",null,"surface");
     add(card,"strong",area.district);
     if(index)add(card,"p","Índice IPVCM: "+Number(index.value).toLocaleString("es-ES",{maximumFractionDigits:2}),"caption");
     if(yoy)add(card,"p","Variación interanual: "+(yoy.value>0?"+":"")+Number(yoy.value).toLocaleString("es-ES",{maximumFractionDigits:1})+"%","metric");
     if(qoq)add(card,"p","Variación trimestral: "+(qoq.value>0?"+":"")+Number(qoq.value).toLocaleString("es-ES",{maximumFractionDigits:1})+"%");
     if(history.length)add(card,"p","Índice últimos trimestres: "+history.map(row=>row.period+" "+row.year+": "+Number(row.value).toFixed(1)).join(" · "),"caption");
     if(!index&&!yoy&&!qoq)add(card,"p","No hay observación reconocible para este distrito y periodo en el recurso descargado.","caption")
    }
    add(districtBox,"p",market.methodologyNote,"caption");
    fetch("data/market-estimates.json?v=20261218-ipvcm-estimates1").then(response=>{if(!response.ok)throw new Error("HTTP "+response.status);return response.json()}).then(estimates=>{
     add(districtBox,"h4","Precio estimado oficial · vivienda de segunda mano");
     add(districtBox,"p","Estimación modelizada en €/m² · "+estimates.latestPeriod+" · "+estimates.districtCount+" distritos · "+estimates.recordCount+" observaciones históricas","caption");
     for(const area of ctx.territorial.priorityAreas){
      const key=normalizeText(area.district);
      const current=estimates.records.filter(row=>normalizeText(row.district)===key&&row.period===estimates.latestPeriod);
      if(!current.length)continue;
      const row=current[0];
      const previous=estimates.records.find(item=>normalizeText(item.district)===key&&item.period===String(row.year-1)+"-Q"+row.quarter);
      const priorQuarter=row.quarter>1?estimates.records.find(item=>normalizeText(item.district)===key&&item.period===String(row.year)+"-Q"+(row.quarter-1)):null;
      const card=add(districtBox,"div",null,"surface");
      add(card,"strong",area.district);
      add(card,"p",Number(row.value).toLocaleString("es-ES")+" €/m²","metric");
      if(previous)add(card,"p","Variación interanual: "+(row.value>=previous.value?"+":"")+((row.value/previous.value-1)*100).toFixed(1)+"%");
      if(priorQuarter)add(card,"p","Variación trimestral: "+(row.value>=priorQuarter.value?"+":"")+((row.value/priorQuarter.value-1)*100).toFixed(1)+"%");
      const history=estimates.records.filter(item=>normalizeText(item.district)===key&&item.period<=row.period).sort((a,b)=>a.year-b.year||a.quarter-b.quarter).slice(-4);
      if(history.length)add(card,"p","Últimos trimestres: "+history.map(item=>item.period+" · "+Number(item.value).toLocaleString("es-ES")+" €").join("  /  "),"caption");
      add(card,"p","Referencia de vivienda usada; no es precio de oferta ni media directa de escrituras.","caption");
     }
     const estimateSource=add(districtBox,"p");estimateSource.append(external("Dataset y API oficial IPVCM · precio estimado promedio",estimates.sourceUrl));
     add(districtBox,"p",estimates.methodologyNote,"caption");
     const segmentDetails=add(districtBox,"details",null,"surface");
     add(segmentDetails,"summary","Contexto regional · tipología y superficie (Comunidad de Madrid)");
     add(segmentDetails,"p","No es un desglose por distrito. Sirve como referencia complementaria para comparar pisos y viviendas unifamiliares de distintos tamaños.","caption");
     const segmentRows=estimates.regionalTypologySurface.filter(item=>item.period===estimates.regionalLatestPeriod);
     const segmentWrap=add(segmentDetails,"div",null,"scroll");
     const segmentTable=add(segmentWrap,"table"),segmentHead=add(segmentTable,"tr");
     add(segmentHead,"th","Tipología / tramo de superficie");add(segmentHead,"th","Precio estimado €/m²");
     segmentRows.forEach(item=>{const tr=add(segmentTable,"tr");add(tr,"td",item.category);add(tr,"td",Number(item.value).toLocaleString("es-ES")+" €")});
     const ageDetails=add(districtBox,"details",null,"surface");
     add(ageDetails,"summary","Contexto regional · antigüedad del edificio");
     add(ageDetails,"p","Estimación regional por tipo de vivienda y antigüedad del edificio; no sustituye una valoración del inmueble concreto.","caption");
     const ageRows=estimates.regionalBuildingAge.filter(item=>item.period===estimates.regionalLatestPeriod);
     const ageWrap=add(ageDetails,"div",null,"scroll");
     const ageTable=add(ageWrap,"table"),ageHead=add(ageTable,"tr");
     add(ageHead,"th","Tipología");add(ageHead,"th","Antigüedad");add(ageHead,"th","Precio estimado €/m²");
     ageRows.forEach(item=>{const tr=add(ageTable,"tr");add(tr,"td",item.typology);add(tr,"td",item.buildingAge);add(tr,"td",Number(item.value).toLocaleString("es-ES")+" €")});
     const typologySource=add(ageDetails,"p");typologySource.append(external("Fuente oficial · tipología, superficie y antigüedad",estimates.regionalTypologySourceUrl));
     const zoneDetails=add(districtBox,"details",null,"surface");
     add(zoneDetails,"summary","Contexto territorial · zonas estadísticas de la Comunidad de Madrid");
     add(zoneDetails,"p","Son 11 grandes zonas estadísticas más Madrid municipio. No corresponden a barrios ni permiten asignar directamente una vivienda de Hispanoamérica, Nueva España o Arturo Soria. Se muestran solo como contexto regional.","caption");
     const zoneRows=estimates.regionalZones.filter(item=>item.period===estimates.regionalLatestPeriod).sort((a,b)=>String(a["TERRITORIO#es"]).localeCompare(String(b["TERRITORIO#es"]),"es"));
     const zoneWrap=add(zoneDetails,"div",null,"scroll");
     const zoneTable=add(zoneWrap,"table"),zoneHead=add(zoneTable,"tr");
     add(zoneHead,"th","Zona estadística");add(zoneHead,"th","Precio estimado promedio €/m²");
     zoneRows.forEach(item=>{const tr=add(zoneTable,"tr");add(tr,"td",item["TERRITORIO#es"]);add(tr,"td",Number(item.value).toLocaleString("es-ES")+" €")});
     const zoneSource=add(zoneDetails,"p");zoneSource.append(external("Fuente oficial · precio estimado por zona estadística",estimates.regionalZoneSourceUrl));
     add(districtBox,"p","La colección oficial Base 2025 organiza sus tablas de precios estimados bajo el bloque «Precios estimados (media)»; el recurso distrital 307_000013 es expresamente promedio. La ficha general de la operación menciona media y mediana, pero esta colección publicada no ofrece un recurso de mediana en el desglose territorial utilizado aquí. No se calcula una mediana a partir del promedio.","caption");
    }).catch(error=>{add(districtBox,"p","No se pudieron cargar las estimaciones oficiales €/m²: "+error.message,"caption")});
    const source=add(districtBox,"p");source.append(external("Dataset oficial y licencia CC BY",market.sourceUrl));
   }).catch(error=>{districtBox.replaceChildren();add(districtBox,"h4","Series distritales pendientes");add(districtBox,"p","No se pudo cargar data/market-districts.json: "+error.message,"caption")});
   add(official,"p",ctx.territorial.estimateCaveat,"caption");
   const links=add(official,"div",null,"intel-actions");
   for(const source of ctx.territorial.sources){const line=add(links,"p");line.append(external(source.name,source.url))}
  }
  add(official,"h3","Fuentes y detalle territorial");
  for(const source of ctx.sources){const line=add(official,"p");line.append(external(source.name,source.url))}
 }).catch(error=>{official.replaceChildren();add(official,"h3","Indicadores oficiales no disponibles");add(official,"p","No se pudo cargar data/market-context.json: "+error.message,"caption")});
}
if(current==="Price Tracker"){const r=selectRow();if(!r)return;const h=r.history;add(body,"p",h.length?"Observaciones de precio registradas mediante lectura de favoritos.":"Sin lecturas verificadas; el precio inicial provisional no se incluye en el histórico.");if(h.length){const comparable=h.filter(p=>p.from===r.from);if(comparable.length){const a=comparable[0].price,b=comparable.at(-1).price;add(body,"h3",fmt(b)+" · "+((b/a-1)*100).toFixed(1)+"% desde primera lectura comparable");const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 640 160");svg.setAttribute("width","100%");const lo=Math.min(...comparable.map(p=>p.price)),hi=Math.max(...comparable.map(p=>p.price));const points=comparable.map((p,i)=>[20+600*(Date.parse(p.at)-Date.parse(comparable[0].at))/Math.max(1,Date.parse(comparable.at(-1).at)-Date.parse(comparable[0].at)),140-120*(p.price-lo)/Math.max(1,hi-lo)]);const line=document.createElementNS(svg.namespaceURI,"polyline");line.setAttribute("points",points.map(p=>p.join(",")).join(" "));line.setAttribute("fill","none");line.setAttribute("stroke","#81412e");line.setAttribute("stroke-width","3");svg.append(line);for(const p of points){const c=document.createElementNS(svg.namespaceURI,"circle");c.setAttribute("cx",p[0]);c.setAttribute("cy",p[1]);c.setAttribute("r","4");c.setAttribute("fill","#81412e");svg.append(c)}body.append(svg)}}table(["Fecha","Precio"],h.map(p=>[humanDate(p.at),price(p)]));}
if(current==="Mapa"){add(body,"p","Pins de coordenadas introducidas en Analista. Sin coordenadas verificadas no se dibujan ubicaciones ficticias.");const rows=active().filter(r=>coord(data(r).lat??null,data(r).lon??null));const count=rows.length;add(body,"h3",count+" de "+active().length+" ubicaciones");if(count){const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 640 360");svg.setAttribute("width","100%");svg.style.background="#efe5dc";const xs=rows.map(r=>data(r).lon),ys=rows.map(r=>data(r).lat),xmin=Math.min(...xs),ymin=Math.min(...ys),dx=Math.max(.005,Math.max(...xs)-xmin),dy=Math.max(.005,Math.max(...ys)-ymin);for(const r of rows){const d=data(r),x=30+580*(d.lon-xmin)/dx,y=330-300*(d.lat-ymin)/dy;const c=document.createElementNS(svg.namespaceURI,"circle");c.setAttribute("cx",x);c.setAttribute("cy",y);c.setAttribute("r","7");c.setAttribute("fill","#81412e");const title=document.createElementNS(svg.namespaceURI,"title");title.textContent=r.title;c.append(title);c.onclick=()=>{chosen=Tracker.key(r);current="Analista";draw()};svg.append(c)}body.append(svg);add(body,"p","Plano esquemático de coordenadas, sin cartografía de fondo.");table(["Vivienda","Mapa externo"],rows.map(r=>[r.title,external("Ver ubicación","https://www.openstreetmap.org/?mlat="+data(r).lat+"&mlon="+data(r).lon+"#map=17/"+data(r).lat+"/"+data(r).lon)]))}}
if(current==="Simulador"){
 const r=selectRow();if(!r)return;
 const d=data(r),x={...d.scenario},panel=add(body,"section",null,"surface"),g=add(panel,"div",null,"intel-grid");
 add(panel,"p","Escenario por anuncio. Los precios de promoción son importes desde. Ajusta la base fiscal y los gastos a tu operación.","caption");
 const out=add(panel,"div",null,"intel-output");
 const maxPrice=budget=>{if(!(budget>0))return null;let lo=0,hi=budget;for(let i=0;i<55;i++){const mid=(lo+hi)/2,trial=purchaseScenario(r,{...d,scenario:{...x,purchase:mid}});if(trial.total!=null&&trial.total<=budget)lo=mid;else hi=mid;}return lo>0?lo:null};
 const refresh=()=>{const v=purchaseScenario(r,{...d,scenario:x}),ceiling=maxPrice(x.totalBudget),offer=ceiling==null?null:ceiling*(1-(x.offerDiscount??3)/100);out.replaceChildren();for(const [k,n] of [["Coste total",v.total],["Efectivo inicial",v.cash],["Cuota de hipoteca",v.monthly],["Vivienda al mes",v.housing],["Vivienda al mes con TIN +2 puntos",v.stressed],["Ahorro restante tras comprar",v.remaining],["Margen mensual sobre tu límite",v.headroom],["Reforma",v.renovation],["Impuestos",v.taxes],["Coste final por m²",v.total&&((x.size??r.size)>0)?v.total/(x.size??r.size):null],["Margen sobre coste",x.target&&v.total?x.target-v.total:null],["Precio máximo de compra por presupuesto total",ceiling],["Precio objetivo de oferta",offer]]){const box=add(out,"div");add(box,"small",k);add(box,"strong",money(n))}};
 const update=(k,v)=>{if(v==null)delete x[k];else x[k]=v;patch(r,"scenario",{...x});refresh()};
 const type=add(add(g,"label","Tipo fiscal"),"select");for(const t of ["Segunda mano","Obra nueva"])add(type,"option",t);type.selectedIndex=(x.newer??(r.type==="obra-nueva"||d.newBuild===true))?1:0;type.onchange=()=>update("newer",type.selectedIndex===1);
 for(const [k,label,initial,min,max] of [["purchase","Precio negociado (€)",r.price,1],["base","Base fiscal adicional si es superior (€)",null,0],["tax","Tipo fiscal total alternativo (%)",null,0,100],["size","Superficie (m²)",r.size,0.1],["ren","Reforma (€/m²)",0,0],["fees","Otros gastos (%)",1.5,0,100],["down","Entrada (%)",20,0,100],["rate","TIN anual (%)",3,0,100],["years","Plazo (años)",25,1,50],["target","Valor objetivo (€)",null,0],["running","Comunidad, IBI, seguros y mantenimiento (€/mes en total)",null,0],["savings","Ahorro disponible para la compra (€)",null,0],["limit","Límite mensual para vivienda (€)",null,0],["totalBudget","Presupuesto máximo total de operación (€)",null,0],["offerDiscount","Descuento objetivo sobre el máximo (%)",3,0,30]]){
  const input=field(g,label,x[k]??initial,v=>{if(v==null||(v>=min&&v<=(max??Infinity)))update(k,v);else input.value=x[k]??initial??""});input.min=min;if(max!=null)input.max=max;
 }
 add(panel,"p","El precio máximo se calcula por búsqueda iterativa para que precio + impuestos + otros gastos + reforma no superen tu presupuesto total. El precio objetivo aplica después el descuento negociador elegido. No es una tasación: el presupuesto no demuestra que el inmueble valga ese importe.","caption");add(panel,"p","Divide los gastos anuales entre 12. Introduce 0 si no hay gastos recurrentes. Un margen negativo indica cuánto falta. La prueba de tipos mantiene el capital y el plazo iniciales y suma dos puntos al TIN.","caption");
 refresh();for(const [t,url] of [["ITP","https://www.comunidad.madrid/atencion-contribuyente/transmisiones-patrimoniales-onerosas"],["AJD","https://www.comunidad.madrid/atencion-contribuyente/actos-juridicos-documentados"],["IVA","https://sede.agenciatributaria.gob.es/Sede/iva/iva-operaciones-inmobiliarias/compro-vivienda-tengo-que-pagar-itp.html"]])panel.append(external(t,url)," · ");add(panel,"p","Vivienda libre, tipos generales. Gastos y financiación son hipótesis editables.","caption");
}
if(current==="Analista"){const r=selectRow();if(!r)return;const d=data(r),b=benchmark(r),s=score(r),assessment=priceAssessment(r);add(body,"h3",price(r)+" · "+fmt(unit(r))+"/m²");
const valuation=add(body,"section",null,"surface");add(valuation,"h3","Referencia de mercado y estrategia de oferta");
if(assessment){
 const headline=add(valuation,"div",null,"intel-grid");
 const reference=add(headline,"div",null,"surface");
 add(reference,"small","REFERENCIA CENTRAL · PRECIOS ANUNCIADOS");
 add(reference,"h2",money(assessment.comparableAsking));
 add(reference,"p",money(assessment.ref)+" / m² · mediana ponderada de anuncios comparables","caption");
 const confidence=add(headline,"div",null,"surface");
 add(confidence,"small","FIABILIDAD DE LA ESTIMACIÓN");
 add(confidence,"h2",assessment.confidence);
 add(confidence,"p",assessment.n+" comparables válidos de "+assessment.rawN+" · "+assessment.outlierCount+" atípicos excluidos","caption");
 const strategy=add(valuation,"section",null,"surface");
 add(strategy,"h3","Rango de negociación orientativo");
 if(assessment.canSuggestOffer){
  const scenarios=add(strategy,"div",null,"intel-grid");
  const cases=[
   ["Prudente",assessment.offerLow,assessment.discount+2,"Mayor margen de seguridad"],
   ["Central",assessment.comparableAsking*(1-(assessment.discount+1)/100),assessment.discount+1,"Punto de partida equilibrado"],
   ["Agresivo",assessment.offerHigh,assessment.discount,"Más próximo al precio anunciado"]
  ];
  for(const [name,value,pct,note] of cases){const card=add(scenarios,"div",null,"surface");add(card,"small",name.toUpperCase()+" · −"+pct+"%");add(card,"h2",money(value));add(card,"p",note,"caption")}
  add(strategy,"p","Escenarios heurísticos sobre la referencia de anuncios; no son precios de cierre ni una predicción de aceptación. Ajustar tras visitar, revisar documentación y contrastar operaciones comparables.","caption");
 }else{
  add(strategy,"h3","No se recomienda proponer una oferta automática");
  add(strategy,"p","La confianza estadística es baja. Se muestra la referencia de anuncios, pero no se calcula un rango de negociación hasta disponer de una muestra más sólida.","caption");
 }
 const metrics=add(valuation,"div",null,"intel-grid");
 for(const [label,value] of [["Descuento base aplicado",assessment.discount+"–"+(assessment.discount+2)+"%"],["Similitud media",assessment.quality==null?"—":Math.round(assessment.quality)+"/100"],["Cobertura de atributos",assessment.attributeCoverage==null?"—":Math.round(assessment.attributeCoverage)+"%"],["Dispersión intercuartílica",assessment.dispersion==null?"—":assessment.dispersion.toFixed(1)+"%"],["Rango €/m²",money(assessment.min)+" – "+money(assessment.max)],["MAD €/m²",money(assessment.mad)],["Superficie de valoración",assessment.valuationSize+" m²"+(assessment.valuationSize!==r.size?" útiles":" anunciados")],["Días en seguimiento",assessment.ageDays==null?"No disponible":Math.floor(assessment.ageDays)+" días"],["Bajadas registradas",String(assessment.reductions)]]){const box=add(metrics,"div");add(box,"small",label);add(box,"strong",value)}
 const compWrap=add(valuation,"div",null,"scroll"),compTable=add(compWrap,"table"),compHead=add(compTable,"tr");
 ["Comparables · precios de anuncio","€/m²","Similitud","Atributos disponibles"].forEach(x=>add(compHead,"th",x));
 for(const item of assessment.comparables.slice(0,8)){const row=add(compTable,"tr");add(row,"td",item.row.title);add(row,"td",money(item.value));add(row,"td",Math.round(item.similarity)+"/100");add(row,"td",Math.round(item.attributeCoverage)+"%")}
 add(valuation,"p","Método: mediana ponderada de €/m² de favoritos activos de la misma microzona, tipología y superficie similar (±30%). Son precios publicados/solicitados, no transacciones. La ponderación considera superficie, habitaciones, planta, año, estado, ascensor y terraza cuando están informados; los atributos ausentes no se presumen iguales. Los atípicos se detectan mediante MAD modificado (umbral 3,5) o regla de Tukey cuando MAD es cero; solo se excluyen si permanece la muestra mínima. Confianza alta: ≥5 comparables, similitud ≥85, cobertura ≥65% e IQR ≤15%; media: ≥3, similitud ≥75, cobertura ≥45% e IQR ≤30%; el resto baja. Los escenarios aplican descuentos heurísticos del "+assessment.discount+"–"+(assessment.discount+2)+"%, añadiendo un punto únicamente si constan al menos dos bajadas verificadas. No se incorporan fuentes externas ni precios de cierre en esta versión. La referencia no es una tasación; revisar individualmente estado, planta, orientación, eficiencia, gastos y documentación.","caption");

}else{
 add(valuation,"p","Estimación no disponible: hacen falta comparables suficientes y homogéneos (mínimo "+opts().peers+"), con histórico de precio, misma zona y tipología, y superficie dentro de ±30%. Una referencia manual €/m² no basta para generar automáticamente un precio objetivo. Completa los datos o incorpora comparables antes de utilizar un rango de oferta.","sub");
}
add(body,"p","Analista explicable por reglas locales; no usa un modelo generativo ni analiza fotos.");
if(d.sourceUrl){const box=add(body,"div",null,"intel-source");add(box,"strong","Ficha pública recuperada · copia de hace "+d.cacheAge);add(box,"p",[d.address,d.zone,d.baths?d.baths+" baños":null,d.useful?d.useful+" m² útiles":null,d.orientation,d.year,d.conditionText,d.features,d.community?money(d.community)+"/mes de comunidad":null].filter(Boolean).join(" · "));add(box,"p","Precio en copia antigua: "+money(d.cachedPrice)+". No sustituye el precio actual ni inicia un histórico.");box.append(external("Fuente: Idealista",Tracker.link(r)));}else add(body,"p","Ficha pública todavía no validada.","sub");add(body,"p",b?"Desviación frente a "+b.source+": "+(b.delta*100).toFixed(1)+"%.":"No hay referencia de mercado suficiente.");add(body,"p",s.km==null?"Distancia pendiente de coordenadas.":"Distancia en línea recta: "+s.km.toFixed(2)+" km.");add(body,"p","Comprobar superficie útil, orientación, ruido, derramas, ITE, cargas y coste de reforma. "+(r.floor==="Bajo"?"Especial atención a privacidad y humedad.":"")+(r.from?" Verificar precio de unidad, entrega y garantías.":""));add(body,"h3","Enriquecer ficha");const g=add(body,"div",null,"intel-grid");field(g,"Barrio / microzona",zone(r),v=>patch(r,"zone",v),"text");field(g,"Superficie útil verificada (m²)",d.useful,v=>patch(r,"useful",v));field(g,"Año de construcción",d.year,v=>patch(r,"year",v));field(g,"Estado / reforma (texto)",d.conditionText,v=>patch(r,"conditionText",v),"text");booleanField(g,"Ascensor",d.elevator,v=>patch(r,"elevator",v));booleanField(g,"Terraza",d.terrace,v=>patch(r,"terrace",v));field(g,"Referencia externa €/m²",d.market,v=>patch(r,"market",v>0?v:null));field(g,"Fuente y fecha de referencia",d.source,v=>patch(r,"source",v),"text");field(g,"Latitud del anuncio",d.lat,v=>patch(r,"lat",v));field(g,"Longitud del anuncio",d.lon,v=>patch(r,"lon",v));for(const k of ["light","condition","amenities","growth"])field(g,labels[k]+" (0–100)",d[k],v=>patch(r,k,v==null?null:clip(v)));body.append(button("Actualizar análisis",draw,"primary"),external("Buscar ubicación en OpenStreetMap","https://www.openstreetmap.org/search?query="+encodeURIComponent(r.title+", Madrid")));add(body,"p","Campos guardados únicamente en este navegador; incluidos al descargar una copia privada completa. Ascensor y terraza admiten sí/no; deja el campo vacío si no está confirmado. El año y el estado contribuyen ahora a la similitud cuando están informados en ambas fichas; no se aplica una prima o descuento monetario automático por antigüedad o reforma.","sub")}
}
window.purchaseFigures=r=>purchaseScenario(r,data(r));
window.purchaseDisplay=r=>{const metric=opts().metric,v=purchaseScenario(r,data(r));return metric+" · "+money(v[{"Coste total":"total","Efectivo inicial":"cash","Cuota mensual":"monthly"}[metric]])};
const original=render;render=function(){original();draw()};draw();
})();
