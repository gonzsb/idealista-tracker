(()=>{
"use strict";
if(window.__idealistaOfferCaptureInstalled)return;window.__idealistaOfferCaptureInstalled=true;
const KEY="idealista-offer-capture-v1";
const clean=s=>String(s||"").replace(/\s+/g," ").trim();
const num=s=>{if(!s)return null;const m=String(s).replace(/\./g,"").replace(",",".").match(/\d+(?:\.\d+)?/);return m?Number(m[0]):null};
const zones=["Nueva España","Hispanoamérica","Ciudad Lineal","Arturo Soria","Ciudad Jardín","Chamartín","Concepción","San Pascual","San Juan Bautista","Prosperidad","El Viso","Colina","Quintana"];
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
  const loc=clean(card.querySelector(".item-link,[class*=location],.item-info-container")?.innerText||txt.slice(0,180));
  const lower=loc.toLocaleLowerCase("es"),zone=zones.find(z=>lower.includes(z.toLocaleLowerCase("es")))||null;
  rows.push({id:m[2],type:m[1],title,price:num(priceText),size,rooms,zone,locationText:loc,url:"https://www.idealista.com/"+m[1]+"/"+m[2]+"/",capturedAt:new Date().toISOString(),locationPrecision:"unverified"});
 }
 const pm=location.pathname.match(/pagina-(\d+)/),page=pm?Number(pm[1]):1;
 const totalMatch=(document.body.innerText||"").match(/([\d.]+)\s*(?:viviendas|inmuebles|anuncios)\s+(?:en\s+)?(?:venta|alquiler)/i);
 return {items:rows,page,url:location.href,declaredTotal:totalMatch?num(totalMatch[1]):null,capturedAt:new Date().toISOString()};
}
function addBanner(){
 if(document.getElementById("idealista-offer-capture"))return;
 const box=document.createElement("div");box.id="idealista-offer-capture";
 box.style.cssText="position:fixed;z-index:2147483647;right:16px;bottom:18px;background:#123c3b;color:white;padding:12px 14px;border-radius:10px;box-shadow:0 4px 24px #0004;font:13px system-ui;max-width:290px";
 box.innerHTML='<b>Vivienda Radar · Captura local</b><div style="font-size:11px;margin:5px 0 9px">Guarda los anuncios visibles de esta página. Repite en las páginas siguientes.</div><button id="idealista-offer-save" style="background:white;color:#123c3b;border:0;border-radius:6px;padding:8px 11px;font-weight:700;cursor:pointer">Guardar esta página</button><span style="display:block;font-size:11px;margin-top:6px"></span>';
 document.body.appendChild(box);
 box.querySelector("button").addEventListener("click",async()=>{
  const b=box.querySelector("button"),msg=box.querySelector("span");b.disabled=true;msg.textContent="Leyendo anuncios…";
  try{
   const page=extract();if(!page.items.length)throw Error("No se detectaron tarjetas de anuncios en esta página.");
   const old=(await chrome.storage.local.get(KEY))[KEY]||{items:[],captures:[]},map=new Map((old.items||[]).map(x=>[x.id,x]));
   page.items.forEach(x=>{const prev=map.get(x.id);map.set(x.id,prev?{...prev,...x,firstCapturedAt:prev.firstCapturedAt||x.capturedAt}:{...x,firstCapturedAt:x.capturedAt})});
   const captures=[...(old.captures||[]).filter(x=>x.url!==page.url),{url:page.url,page:page.page,declaredTotal:page.declaredTotal,capturedCount:page.items.length,capturedAt:page.capturedAt}];
   await chrome.storage.local.set({[KEY]:{schema:"idealista-offer-capture-v1",items:[...map.values()],captures,updatedAt:new Date().toISOString()}});
   msg.textContent=page.items.length+" anuncios guardados · "+map.size+" únicos en "+captures.length+" páginas";
  }catch(e){msg.textContent=e.message}finally{b.disabled=false}
 });
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",addBanner,{once:true});else addBanner();
})();