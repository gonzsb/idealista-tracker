"use strict";
(async()=>{
const LS="vivienda-radar/promotions/v1",$=id=>document.getElementById(id);
const fmt=n=>n==null?"Precio por consultar":new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR",maximumFractionDigits:0}).format(n)+" desde";
const date=s=>s?new Date(s).toLocaleDateString("es-ES"):"Sin verificar";
const statusNames={proximo:"Próximo lanzamiento",precomercializacion:"Precomercialización",comercializacion:"En comercialización",ultimas:"Últimas viviendas",construccion:"En construcción","por-verificar":"Pendiente de verificar",agotada:"Agotada"};
const [srcData,seed,scanResponse]=await Promise.all([
 fetch("data/sources.json").then(r=>r.json()),
 fetch("data/promotions.json").then(r=>r.json()),
 fetch("data/scan-results.json",{cache:"no-store"}).catch(()=>null)
]);
let sources=srcData.sources,items=seed.items,scanData=null;
if(scanResponse?.ok){try{scanData=await scanResponse.json()}catch{}}
try{const saved=JSON.parse(localStorage.getItem(LS)||"{}");if(Array.isArray(saved.items)){const merged=new Map(seed.items.map(x=>[x.id,x]));saved.items.forEach(x=>merged.set(x.id,x));items=[...merged.values()]}}catch{}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function render(){
 const q=$("q").value.toLocaleLowerCase("es"),area=$("area").value,status=$("status").value,conf=$("confidence").value;
 const rows=items.filter(x=>(!q||[x.name,x.developer,x.commercializer,x.district,x.address,x.notes].join(" ").toLocaleLowerCase("es").includes(q))&&(!area||x.district===area||x.area===area)&&(!status||x.status===status)&&(!conf||x.statusConfidence===conf)).sort((a,b)=>(b.lastVerified||"").localeCompare(a.lastVerified||""));
 $("count").textContent=rows.length+" resultados";
 $("cards").innerHTML=rows.length?rows.map(x=>'<article class="card"><div class="card-top"><span class="badge '+(x.statusConfidence==="lead"?"lead":"")+'">'+esc(statusNames[x.status]||x.status)+'</span><span class="priority">'+(x.statusConfidence==="confirmed"?"● Fuente oficial":"◌ Por validar")+'</span></div><h3>'+esc(x.name)+'</h3><div class="developer">'+esc(x.developer||"Promotora por identificar")+(x.commercializer?" · "+esc(x.commercializer):"")+'</div><div class="meta">'+[x.district,x.area,x.units?x.units+" viviendas":null,x.idealistaStatus==="publicada"?"En Idealista":"Presencia en Idealista por comprobar"].filter(Boolean).map(v=>"<span>"+esc(v)+"</span>").join("")+'</div><div class="price">'+(x.priceFrom?fmt(x.priceFrom):"Consultar precio")+'</div><div class="card-foot"><small>Revisado: '+date(x.lastVerified)+'</small><a href="'+esc(x.sourceUrl)+'" target="_blank" rel="noopener">FUENTE ORIGINAL ↗</a></div></article>').join(""):'<div class="empty">No hay promociones con estos filtros.</div>';
 const n=items.length,leads=items.filter(x=>x.statusConfidence==="lead").length,active=items.filter(x=>x.status!=="agotada").length,external=items.filter(x=>x.idealistaStatus!=="publicada").length;
 $("stats").innerHTML=[["Promociones registradas",n],["En seguimiento",active],["Indicios por verificar",leads],["Presencia en Idealista por validar",external]].map(([a,b])=>'<div class="stat"><span>'+a+'</span><strong>'+b+'</strong></div>').join("");
 $("sources").innerHTML=[...sources].sort((a,b)=>a.priority-b.priority).map(s=>'<div class="source"><div><a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.name)+' ↗</a><small>'+esc(s.kind)+" · "+esc(s.method)+'</small></div><span class="priority">P'+s.priority+'</span></div>').join("");
 const results=scanData?.results||[];
 $("scan-summary").innerHTML=scanData?'<strong>Último rastreo: '+date(scanData.scannedAt)+'</strong><span>'+results.filter(x=>x.status==="ok").length+' fuentes correctas · '+results.filter(x=>x.status==="error").length+' errores</span>':'<strong>Primer rastreo automático pendiente</strong><span>El workflow diario generará el primer informe cuando se ejecute.</span>';
 $("scan-results").innerHTML=results.length?results.map(x=>'<div class="source"><div><a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.name||x.sourceId)+'</a><small>'+esc(x.status==="ok"?"Consulta correcta":x.error||x.status)+' · '+date(x.checkedAt)+'</small>'+((x.candidateLinks||[]).slice(0,5).map(a=>'<small>↳ <a href="'+esc(a.url)+'" target="_blank" rel="noopener">'+esc(a.title)+'</a></small>').join(""))+'</div><span class="priority">'+((x.candidateLinks||[]).length)+' enlaces</span></div>').join(""):'<p class="muted">Todavía no hay resultados automáticos.</p>';
}
function persist(){localStorage.setItem(LS,JSON.stringify({updatedAt:new Date().toISOString(),items}));render()}
["q","area","status","confidence"].forEach(id=>$(id).addEventListener("input",render));
function openForm(data={}){const f=$("promotion-form");f.reset();for(const [k,v] of Object.entries(data))if(f.elements[k])f.elements[k].value=v;$("form").showModal()}
$("add").onclick=()=>openForm();$("cancel").onclick=()=>$("form").close();
$("promotion-form").onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));items.unshift({id:"manual-"+Date.now(),name:d.name.trim(),developer:d.developer.trim(),commercializer:d.commercializer.trim(),district:d.district.trim(),area:d.area.trim(),address:d.address.trim(),status:d.status,priceFrom:d.priceFrom?Number(d.priceFrom):null,units:d.units?Number(d.units):null,sourceUrl:d.sourceUrl,sourceId:"manual",statusConfidence:"lead",idealistaStatus:"por comprobar",lastVerified:new Date().toISOString().slice(0,10),notes:d.notes});persist();$("form").close()};
$("capture").onclick=()=>{const sourceUrl=prompt("Pega la URL de la ficha o promoción que quieres registrar");if(!sourceUrl)return;try{const parsed=new URL(sourceUrl);if(!["http:","https:"].includes(parsed.protocol))throw Error("La URL debe comenzar por http:// o https://");const title=prompt("Nombre de la promoción","");if(title)openForm({name:title,sourceUrl:parsed.href,notes:"URL añadida manualmente. Verificar promotora, zona, estado, precio y disponibilidad."})}catch(err){alert("URL no válida: "+err.message)}};
$("bookmark").href="javascript:(()=>{const u=location.href,t=document.querySelector('meta[property=\\\"og:title\\\"]')?.content||document.title,d=document.querySelector('meta[name=\\\"description\\\"]')?.content||'';const base='https://gonzsb.github.io/idealista-tracker/promotions.html';window.open(base+'?capture='+encodeURIComponent(JSON.stringify({title:t,url:u,description:d})),'_blank')})()";
const params=new URLSearchParams(location.search);if(params.has("capture")){try{const c=JSON.parse(params.get("capture"));openForm({name:c.title,sourceUrl:c.url,notes:c.description+"\nCapturada desde marcador. Verificar datos."});history.replaceState(null,"",location.pathname)}catch{}}
$("export").onclick=()=>{const blob=new Blob([JSON.stringify({schema:"vivienda-promotion-register-v1",items},null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="vivienda-promotions-backup.json";a.click();URL.revokeObjectURL(a.href)};
$("import").onclick=()=>$("file").click();$("file").onchange=async e=>{try{const data=JSON.parse(await e.target.files[0].text());if(!Array.isArray(data.items))throw Error("Formato no válido");const map=new Map(items.map(x=>[x.id,x]));data.items.forEach(x=>map.set(x.id,x));items=[...map.values()];persist()}catch(err){alert("No se pudo importar: "+err.message)}e.target.value=""};
render();
})();