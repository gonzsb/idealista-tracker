(()=>{
"use strict";
if(window.__idealistaOfferCaptureInstalled)return;window.__idealistaOfferCaptureInstalled=true;
const KEY="idealista-offer-capture-v1",RUN_KEY="idealista-offer-crawl-v1",MAX_PAGES=60;
const clean=s=>String(s||"").replace(/\s+/g," ").trim();
const num=s=>{if(!s)return null;const m=String(s).replace(/\./g,"").replace(",",".").match(/\d+(?:\.\d+)?/);return m?Number(m[0]):null};
const zones=["Nueva España","Hispanoamérica","Ciudad Lineal","Arturo Soria","Ciudad Jardín","Chamartín","Concepción","San Pascual","San Juan Bautista","Prosperidad","El Viso","Colina","Quintana"];
const pageNo=()=>Number(location.pathname.match(/pagina-(\d+)/)?.[1]||1);
const basePath=()=>location.pathname.replace(/pagina-\d+\.html?\/?$/,"").replace(/pagina-\d+\/?$/,"").replace(/\/?$/,"/");
const searchKey=()=>location.origin+basePath()+location.search.replace(/([?&])(?:ordenado-por|orden|pag|pagina)=[^&]*/g,"$1").replace(/[?&]$/,"");
function declaredTotal(){
 const text=document.body.innerText||"";
 const patterns=[/([\d.]+)\s+(?:viviendas|inmuebles|anuncios|pisos)\s+(?:en\s+)?(?:venta|obra nueva)/i,/([\d.]+)\s+resultados/i,/Mostrando\s+\d+\s*-\s*\d+\s+de\s+([\d.]+)/i];
 for(const re of patterns){const m=text.match(re);if(m)return num(m[1])}
 return null;
}
function extract(){
 const rows=[],seen=new Set(),cards=[...document.querySelectorAll("article, .item")];
 for(const card of cards){
  const a=[...card.querySelectorAll("a[href]")].find(x=>{try{return /\/(inmueble|obra-nueva)\/\d+\/?/.test(new URL(x.href).pathname)}catch{return false}});
  if(!a)continue;const u=new URL(a.href),m=u.pathname.match(/\/(inmueble|obra-nueva)\/(\d+)/);if(!m||seen.has(m[2]))continue;seen.add(m[2]);
  const txt=clean(card.innerText),title=clean(a.getAttribute("title")||a.innerText||card.querySelector("h2,h3")?.innerText);
  const priceText=card.querySelector(".item-price,[class*=price]")?.innerText||"";
  const details=[...card.querySelectorAll(".item-detail,[class*=detail]")].map(x=>clean(x.innerText));
  const size=num(details.find(x=>/m[²2]/i.test(x))?.match(/[\d.,]+/)?.[0]);
  const rooms=num(details.find(x=>/hab/i.test(x))?.match(/[\d.,]+/)?.[0]);
  const loc=clean(card.querySelector(".item-link,[class*=location],.item-info-container")?.innerText||txt.slice(0,220));
  const lower=loc.toLocaleLowerCase("es"),zone=zones.find(z=>lower.includes(z.toLocaleLowerCase("es")))||null;
  const coordNodes=[card,...card.querySelectorAll("[data-latitude],[data-lat],[data-longitude],[data-lng]")];
  let lat=null,lng=null,coordinateSource=null;
  for(const node of coordNodes){
   const ds=node.dataset||{},la=Number(ds.latitude??ds.lat??node.getAttribute("data-latitude")??node.getAttribute("data-lat")),lo=Number(ds.longitude??ds.lng??node.getAttribute("data-longitude")??node.getAttribute("data-lng"));
   if(Number.isFinite(la)&&Number.isFinite(lo)&&Math.abs(la)<=90&&Math.abs(lo)<=180){lat=la;lng=lo;coordinateSource="Idealista result-card DOM attributes";break}
  }
  rows.push({id:m[2],type:m[1],title,price:num(priceText),size,rooms,zone,locationText:loc,lat,lng,coordinateSource,url:"https://www.idealista.com/"+m[1]+"/"+m[2]+"/",capturedAt:new Date().toISOString(),locationPrecision:lat!=null?"portal_coordinate_unverified":"unavailable"});
 }
 return rows;
}
function nextPageUrl(){
 const anchors=[...document.querySelectorAll("a[href]")];
 const next=anchors.find(a=>a.rel==="next"||/siguiente|página siguiente|pagina siguiente/i.test((a.getAttribute("aria-label")||"")+" "+a.textContent));
 if(next){const u=new URL(next.href);if(u.origin===location.origin&&u.pathname.startsWith(basePath()))return u.href}
 const target=pageNo()+1;
 const numbered=anchors.find(a=>{try{const u=new URL(a.href);return u.origin===location.origin&&new RegExp("/pagina-"+target+"(?:\\.html?)?/?$").test(u.pathname)}catch{return false}});
 return numbered?.href||null;
}
function addBanner(){
 if(document.getElementById("idealista-offer-capture"))return;
 const box=document.createElement("div");box.id="idealista-offer-capture";
 box.style.cssText="position:fixed;z-index:2147483647;right:16px;bottom:18px;background:#123c3b;color:white;padding:12px 14px;border-radius:10px;box-shadow:0 4px 24px #0004;font:13px system-ui;max-width:310px";
 box.innerHTML='<b>Vivienda Radar · Captura local</b><div style="font-size:11px;margin:5px 0 9px">Captura las páginas de esta búsqueda y verifica la cobertura observada.</div><button id="idealista-offer-crawl" style="background:white;color:#123c3b;border:0;border-radius:6px;padding:8px 11px;font-weight:700;cursor:pointer">Capturar búsqueda completa</button><button id="idealista-offer-save-page" style="background:#dce9e4;color:#123c3b;border:0;border-radius:6px;padding:8px 11px;font-weight:700;cursor:pointer;margin-left:5px">Solo esta página</button><span id="idealista-offer-msg" style="display:block;font-size:11px;margin-top:6px"></span>';
 document.body.appendChild(box);
 const msg=box.querySelector("#idealista-offer-msg"),crawl=box.querySelector("#idealista-offer-crawl");
 async function saveCurrent(run){
  const rows=extract(),total=declaredTotal(),page=pageNo(),url=location.href;
  if(!rows.length)throw Error("No se detectaron anuncios en esta página; la captura se detiene sin marcarla como completa.");
  const old=(await chrome.storage.local.get(KEY))[KEY]||{items:[],captures:[],searches:[]},map=new Map((old.items||[]).map(x=>[x.id,x]));
  rows.forEach(x=>{
   const item={...x,searchKey:searchKey(),crawlId:run?.id||null},prev=map.get(x.id);
   const observation={capturedAt:x.capturedAt,price:x.price,size:x.size,rooms:x.rooms,zone:x.zone,title:x.title,url:x.url,searchKey:searchKey(),crawlId:run?.id||null};
   const history=prev?.observations||[];
   const duplicate=history.some(h=>(run?.id&&h.crawlId===run.id&&h.searchKey===searchKey())||(!run?.id&&h.capturedAt===observation.capturedAt));
   const observations=duplicate?history:[...history,observation].slice(-100);
   map.set(x.id,prev?{...prev,...item,firstCapturedAt:prev.firstCapturedAt||x.capturedAt,observations}:{...item,firstCapturedAt:x.capturedAt,observations:[observation]});
  });
  const capture={url,page,searchKey:searchKey(),declaredTotal:total,capturedCount:rows.length,capturedAt:new Date().toISOString(),crawlId:run?.id||null};
  const captures=[...(old.captures||[]).filter(x=>x.url!==url),capture];
  const searches=[...(old.searches||[])];
  if(run){
   let s=searches.find(x=>x.id===run.id);
   if(!s){s={id:run.id,searchKey:run.searchKey,startedAt:run.startedAt,pages:[],declaredTotal:total,status:"running"};searches.push(s)}
   s.pages=[...s.pages.filter(x=>x.url!==url),{url,page,capturedCount:rows.length,declaredTotal:total,capturedAt:capture.capturedAt}];
   if(total!=null)s.declaredTotal=total;
  }
  await chrome.storage.local.set({[KEY]:{schema:"idealista-offer-capture-v1",items:[...map.values()],captures,searches,updatedAt:new Date().toISOString()}});
  return {count:rows.length,unique:map.size,total};
 }
 async function finishRun(run,status,reason){
  const data=(await chrome.storage.local.get(KEY))[KEY]||{items:[],captures:[],searches:[]};
  const searches=data.searches||[],s=searches.find(x=>x.id===run.id);
  if(s){s.status=status;s.finishedAt=new Date().toISOString();s.reason=reason||null;s.pagesCaptured=s.pages.length;s.uniqueCaptured=new Set((data.items||[]).filter(x=>x.crawlId===run.id).map(x=>x.id)).size;}
  await chrome.storage.local.set({[KEY]:{...data,searches,updatedAt:new Date().toISOString()}});
  await chrome.storage.local.remove(RUN_KEY);
  msg.textContent=reason||("Captura finalizada: "+(s?.pages.length||0)+" páginas. Estado: "+status+".");
  crawl.disabled=false;
 }
 async function processRun(){
  const state=(await chrome.storage.local.get(RUN_KEY))[RUN_KEY];
  if(!state?.active||state.searchKey!==searchKey())return;
  crawl.disabled=true;msg.textContent="Capturando página "+pageNo()+"…";
  try{
   if(state.visited.includes(location.href)){await finishRun(state,"partial","Se detectó un bucle de paginación; captura detenida.");return}
   const result=await saveCurrent(state);
   state.visited.push(location.href);state.pagesDone++;
   if(result.total!=null)state.declaredTotal=result.total;
   const data=(await chrome.storage.local.get(KEY))[KEY]||{items:[],searches:[]};
   const search=(data.searches||[]).find(x=>x.id===state.id);
   const uniqueForSearch=new Set((data.items||[]).filter(x=>x.crawlId===state.id).map(x=>x.id)).size;
   const total=state.declaredTotal;
   if(total!=null&&uniqueForSearch>=total){await finishRun(state,"complete","Cobertura por recuento: "+uniqueForSearch+" anuncios únicos frente a "+total+" declarados por Idealista.");return}
   if(state.pagesDone>=MAX_PAGES){await finishRun(state,"partial","Límite de seguridad alcanzado ("+MAX_PAGES+" páginas).");return}
   const next=nextPageUrl();
   if(!next){await finishRun(state,"partial",total==null?"Fin de paginación sin total declarado verificable.":"Fin de paginación: "+uniqueForSearch+" anuncios observados frente a "+total+" declarados.");return}
   const u=new URL(next);if(u.origin!==location.origin||!u.pathname.startsWith(basePath())){await finishRun(state,"partial","La siguiente página no pertenece a la misma búsqueda; se detuvo la captura.");return}
   state.nextUrl=next;await chrome.storage.local.set({[RUN_KEY]:state});msg.textContent="Página "+pageNo()+" guardada ("+result.count+"). Pasando a la siguiente…";location.href=next;
  }catch(e){await finishRun(state,"error",e.message)}
 }
 crawl.addEventListener("click",async()=>{
  crawl.disabled=true;msg.textContent="Iniciando captura…";
  const state={id:"crawl-"+Date.now(),active:true,searchKey:searchKey(),startedAt:new Date().toISOString(),visited:[],pagesDone:0,declaredTotal:null};
  await chrome.storage.local.set({[RUN_KEY]:state});await processRun();
 });
 box.querySelector("#idealista-offer-save-page").addEventListener("click",async()=>{
  try{const r=await saveCurrent(null);msg.textContent=r.count+" anuncios guardados en esta página · "+r.unique+" únicos en inventario."}catch(e){msg.textContent=e.message}
 });
 processRun();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",addBanner,{once:true});else addBanner();
})();