"use strict";
(()=>{
 const key="idealista-tracker/intelligence/v1",root=document.getElementById("property-valuation");
 if(!root)return;
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const euro=v=>v==null?"—":new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR",maximumFractionDigits:0}).format(v);
 const read=()=>{try{return JSON.parse(localStorage.getItem(key)||"{}")}catch{return {}}};
 const save=items=>{const p=read();p.marketComparables=items;localStorage.setItem(key,JSON.stringify(p))};
 const section=document.createElement("section");section.id="market-comparables";section.className="market-comparables";
 root.after(section);
 function render(){
  const prefs=read(),items=Array.isArray(prefs.marketComparables)?prefs.marketComparables:[];
  const zones=[...new Set(items.map(x=>x.zone).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"es"));
  const selected=section.querySelector("[name=zone-filter]")?.value||zones[0]||"";
  const stats=MarketComparables.summarize(items,selected);
  section.innerHTML='<header class="mc-head"><div><small>MARKET EVIDENCE</small><h2>Comparables de mercado</h2><p>Registro manual de anuncios y operaciones. Se conserva en este navegador.</p></div><span class="mc-count">'+items.length+' registros</span></header>'+
   '<div class="mc-note"><b>Separación metodológica:</b> los precios anunciados no son precios de cierre. Solo las operaciones marcadas como “Cierre verificado” se consideran evidencia transaccional; este registro no altera automáticamente la valoración principal.</div>'+
   '<form class="mc-form" id="mc-form"><h3>Añadir comparable</h3><div class="mc-fields">'+
   '<label>Barrio<input name="zone" required placeholder="Ej. Prosperidad"></label>'+
   '<label>Precio (€)<input name="price" type="number" min="1" step="1000" required></label>'+
   '<label>Superficie construida (m²)<input name="area" type="number" min="1" step="0.1" required></label>'+
   '<label>Tipo de dato<select name="status"><option value="asking">Precio anunciado</option><option value="closed_verified">Cierre verificado</option><option value="closed_unverified">Cierre no verificado</option><option value="unknown">No confirmado</option></select></label>'+
   '<label>Fecha de consulta / operación<input name="date" type="date"></label>'+
   '<label>Estado de conservación<input name="condition" placeholder="Ej. reformado"></label>'+
   '<label>Fuente / URL<input name="url" type="url" placeholder="https://..."></label>'+
   '<label>Notas de verificación<input name="notes" placeholder="Fuente, fecha de cierre, alcance..."></label></div><button type="submit" class="mc-save">Guardar comparable</button><p class="mc-error" role="alert"></p></form>'+
   '<div class="mc-analysis"><div><h3>Resumen por barrio</h3><label class="mc-filter">Barrio<select name="zone-filter">'+zones.map(z=>'<option '+(z===selected?'selected':'')+'>'+esc(z)+'</option>').join("")+'</select></label></div>'+
   '<div class="mc-stats"><div><small>Anuncios · n='+stats.asking.count+'</small><strong>'+euro(stats.asking.median)+'/m²</strong></div><div><small>Cierres verificados · n='+stats.closedVerified.count+'</small><strong>'+euro(stats.closedVerified.median)+'/m²</strong></div><div><small>Cierres no verificados · n='+stats.closedUnverified.count+'</small><strong>'+euro(stats.closedUnverified.median)+'/m²</strong></div></div>'+
   '<p class="mc-caveat">Las medianas son descriptivas y no están ajustadas por planta, estado, antigüedad, microzona ni fecha. No mezclar anuncios con transacciones cerradas.</p></div>'+
   '<div class="mc-table-wrap"><table><thead><tr><th>Barrio</th><th>Precio</th><th>m²</th><th>€/m²</th><th>Tipo</th><th>Fecha</th><th>Fuente</th><th></th></tr></thead><tbody>'+
   [...items].sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||"")).map(x=>'<tr><td>'+esc(x.zone)+'</td><td>'+euro(Number(x.price))+'</td><td>'+Number(x.area).toLocaleString("es-ES")+'</td><td>'+euro(Number(x.price)/Number(x.area))+'</td><td>'+({asking:"Anuncio",closed_verified:"Cierre verificado",closed_unverified:"Cierre no verificado",unknown:"No confirmado"}[x.status]||"—")+'</td><td>'+esc(x.date||"—")+'</td><td>'+(x.url?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">Abrir ↗</a>':esc(x.notes||"—"))+'</td><td><button type="button" data-delete="'+esc(x.id)+'" aria-label="Eliminar comparable">×</button></td></tr>').join("")+
   '</tbody></table></div>';
  section.querySelector("[name=zone-filter]")?.addEventListener("change",render);
  section.querySelector("#mc-form").addEventListener("submit",e=>{
   e.preventDefault();const f=new FormData(e.currentTarget),record={id:"mc-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),zone:String(f.get("zone")).trim(),price:Number(f.get("price")),area:Number(f.get("area")),status:String(f.get("status")),date:String(f.get("date")||""),condition:String(f.get("condition")||"").trim(),url:String(f.get("url")||"").trim(),notes:String(f.get("notes")||"").trim(),createdAt:new Date().toISOString()};
   const errors=MarketComparables.validate(record);if(errors.length){section.querySelector(".mc-error").textContent=errors.join(" ");return;}
   save([...items,record]);render();
  });
  section.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>{save(items.filter(x=>x.id!==b.dataset.delete));render()}));
 }
 render();
})();
