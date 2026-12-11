"use strict";
const $ = id => document.getElementById(id);
const storageKey = "idealista-tracker/favoritos/v1";
const currency = new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR",maximumFractionDigits:0});
const humanDate = at => new Date(at).toLocaleString("es-ES",{dateStyle:"medium",timeStyle:"short"});
const money = v => v == null ? "—" : currency.format(v);
const price = r => (r.from && r.price != null ? "Desde " : "") + money(r.price);
const unit = r => r.type==='inmueble' && r.size && r.price && !r.from ? Math.round(r.price/r.size) : null;
const meta = r => [r.type==="obra-nueva" ? "Obra nueva" : "", r.size ? r.size+" m²" : "", r.rooms!=null ? r.rooms+" hab." : "",r.floor].filter(Boolean).join(" · ");
const norm = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const el = (tag,text,cls) => {const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node;};
let state=Tracker.empty(), picked=new Set(), visible=[], received=false;
function readState() {
  const raw=localStorage.getItem(storageKey);
  return raw ? Tracker.restore(JSON.parse(raw)) : Tracker.empty();
}
try {
  state=readState();
  document.documentElement.dataset.theme="light";
} catch { $("notice").textContent="No se ha podido leer el almacenamiento de este navegador. Puedes recuperar una copia privada."; }

function persist(data) {
  localStorage.setItem(storageKey,JSON.stringify(data));
  state=data; render();
}
async function ingest(data) {
  async function write() {
    const latest=readState();
    if (data.format === "idealista-inventario-privado-v1" || data.format === "idealista-tracker-completo-v2") {
      const inventory = data.format === "idealista-inventario-privado-v1";
      const restored = inventory ? Tracker.mergeInventory(latest, data.items) : Tracker.restore(data.selection);
      const oldConfig = readPreferences();
      const config = inventory ? {...oldConfig, rows: {...data.rows, ...oldConfig.rows}} : data.preferences;
      const clean = validatePreferences(config);
      if (!inventory && latest.at && !confirm("¿Restaurar selección, historial y preferencias desde esta copia?")) return false;
      const prior = localStorage.getItem(preferenceKey);
      localStorage.setItem(preferenceKey, JSON.stringify(clean));
      try { localStorage.setItem(storageKey, JSON.stringify(restored)); }
      catch (error) {
        if (prior === null) localStorage.removeItem(preferenceKey);
        else localStorage.setItem(preferenceKey, prior);
        throw error;
      }
      state = restored;
      window.dispatchEvent(new Event("preferences-loaded"));
      render();
    } else if (data.format===Tracker.BACKUP) {
      const restored=Tracker.restore(data);
      if (latest.at && !confirm("¿Sustituir la selección y el historial de este navegador por los de la copia?")) return false;
      persist(restored);
    } else {persist(Tracker.apply(latest,data));}
    return true;
  }
  const ok = navigator.locks ? await navigator.locks.request(storageKey,write) : await write();
  if (!ok) return false;
  $("notice").textContent=(data.format===Tracker.BACKUP?"Copia recuperada. ":"Lectura guardada. ")+state.items.filter(x=>x.active).length+" favoritos en este navegador.";
  if ($("sync-dialog").open) $("sync-dialog").close();
  return true;
}
function button(text,onClick,cls="quiet") {
  const b=el("button",text,cls);b.type="button";b.onclick=onClick;return b;
}
function blank(text) {const box=el("div",null,"empty");box.append(el("p",text));return box;}
function external(label,url) {const a=el("a",label);a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a;}
function showDetail(row) {
  const content=$("detail-body");content.replaceChildren();
  const head=el("div",null,"detail-head");head.append(el("small",(row.type==="obra-nueva"?"Promoción":"Vivienda")+" · Ref. "+row.id),el("h2",row.title),el("p",meta(row)));content.append(head);
  const figures=el("div",null,"detail-metrics");
  for(const [label,value] of [["Precio anunciado",price(row)],["Precio por m²",unit(row)?money(unit(row)):"—"],["Superficie",row.size?row.size+" m²":"—"]]){const k=el("div");k.append(el("small",label),el("strong",value));figures.append(k)}
  content.append(figures,el("p",row.history.length?"Última lectura · "+humanDate(row.seen):"Datos iniciales pendientes de verificar","sub"),external("Ver anuncio en Idealista ↗",Tracker.link(row)));
  content.append(el("h3","Historial de precios"));
  if (!row.history.length) content.append(el("p","Precio inicial provisional, no confirmado. El historial comenzará con una lectura real de Idealista."));
  for (const point of [...row.history].reverse()) {
    const line=el("div",null,"activity-line");line.append(el("span",humanDate(point.at)),el("b",price(point)));content.append(line);
  }
  $("detail").showModal();
}
function showComparison() {
  const content=$("detail-body"), selected=state.items.filter(r=>picked.has(Tracker.key(r))&&r.active), rows=(selected.length>=2?selected:visible).slice(0,4);
  const wrapper=el("div",null,"scroll"), table=el("table"), head=el("tr");
  head.append(el("th","Criterio"),...rows.map(r=>el("th",r.title)));table.append(head);
  for (const [label,format] of [
    ["Precio",price],["Superficie",r=>r.size?r.size+" m²":"—"],["Precio por m²",r=>money(unit(r))],
    ...[
      ["Efectivo necesario para comprar","cash"],["Ahorro restante","remaining"],
      ["Vivienda al mes, con gastos","housing"],["Margen mensual disponible","headroom"],
      ["Vivienda al mes con TIN +2 puntos","stressed"]
    ].map(([label,key])=>[label,r=>money(window.purchaseFigures?.(r)?.[key])]),
    ["Escenario de compra",r=>window.purchaseDisplay&&r.type==="inmueble"?window.purchaseDisplay(r):"—"],["Habitaciones",r=>r.rooms??"—"],["Planta",r=>r.floor||"—"],["Última variación",r=>money(Tracker.change(r))],["Validación",r=>r.history.length?"Con lectura registrada":"Pendiente"],
    ["Anuncio",r=>external("Ver ficha",Tracker.link(r))]]) {
    const tr=el("tr");tr.append(el("th",label));
    for (const row of rows) {const td=el("td");td.append(format(row));tr.append(td);}
    table.append(tr);
  }
  wrapper.append(table);content.replaceChildren(el("h2","Comparar viviendas"),el("p","Comparativa de hasta cuatro viviendas. Los datos sin lectura registrada son provisionales y deben verificarse en Idealista."),wrapper);$("detail").showModal();
}
function drawList() {
  const filter=$("filter").value, needle=norm($("search").value.trim()), sort=$("sort").value;
  visible=state.items.filter(r=>(filter==="archived"?!r.active:r.active) &&
    (filter!=="drops" || Tracker.change(r)<0) && (filter!=="obra-nueva" || r.type===filter) &&
    norm(r.title+" "+r.id).includes(needle));
  if(sort!=="list") visible.sort((a,b)=>{
    const va=sort==="unit"?unit(a):a.price, vb=sort==="unit"?unit(b):b.price;
    if(va==null || vb==null) return (va==null)-(vb==null);
    return sort==="high"?vb-va:va-vb;
  });
  const list=$("list");list.replaceChildren();$("results").textContent=visible.length+" "+(visible.length===1?"resultado":"resultados");
  const chosen=state.items.filter(r=>r.active&&picked.has(Tracker.key(r))).length;
  $("compare").disabled=chosen<2&&visible.length<2;
  $("compare").textContent=chosen>=2?"Comparar ("+chosen+"/4)":"Comparar "+Math.min(visible.length,4)+(visible.length>4?" primeros":"")+" (máx. 4)";$("csv").disabled=!visible.length;
  if (!visible.length) {
    list.append(blank(state.at?"Ninguna vivienda coincide con esta vista.":"Pulsa «Actualizar favoritos» para traer tu selección de Idealista."));return;
  }
  for (const r of visible) {
    const k=Tracker.key(r), row=el("div",null,"row"), check=el("input");
    check.type="checkbox";check.checked=picked.has(k);check.disabled=!check.checked&&chosen>=4;
    check.setAttribute("aria-label","Comparar "+r.title);check.onchange=()=>{if(check.checked&&chosen<4)picked.add(k);else if(!check.checked)picked.delete(k);drawList();};
    const house=el("div",null,"house"), amount=el("div",null,"amount");
    house.append(button(r.title,()=>showDetail(r),""),el("small",meta(r)||"Ref. "+r.id));
    amount.append(el("b",price(r)));const delta=Tracker.change(r);
    if (delta) amount.append(el("small",(delta>0?"+":"")+money(delta),delta<0?"down":""));
    else if(unit(r)) amount.append(el("small",money(unit(r))+"/m²"));
    if(window.purchaseDisplay&&r.type==="inmueble")amount.append(el("small",window.purchaseDisplay(r)));row.append(check,house,amount);list.append(row);
  }
}
function render() {
  const active=state.items.filter(r=>r.active);
  const priced=active.filter(r=>r.type==='inmueble'&&r.price!=null&&!r.from).map(r=>r.price).sort((a,b)=>a-b);
  $("total").textContent=state.at?active.length:"—";const mid=Math.floor(priced.length/2);
  $("median").textContent=priced.length?money((priced[mid]+priced[(priced.length-1)>>1])/2):"—";
  $("median").parentElement.title="Solo viviendas con precio cerrado. Se excluyen los precios «desde».";
  $("drops").textContent=state.at?active.filter(r=>Tracker.change(r)<0).length:"—";
  $("fresh").textContent=state.at?(active.some(r=>!r.history.length)?"Incluye datos iniciales pendientes de verificar · "+humanDate(state.at):"Lectura de Idealista del "+humanDate(state.at)):"Pendiente de la primera lectura de Idealista";
  $("backup").disabled=!state.at;
  picked=new Set([...picked].filter(k=>state.items.some(r=>Tracker.key(r)===k)));drawList();
  const activity=$("activity");activity.replaceChildren();
  const events=[];
  for (const r of state.items) {
    for (let i=1;i<r.history.length;i++) {
      const prev=r.history[i-1], curr=r.history[i];if (prev.from!==curr.from || curr.price===prev.price) continue;
      const delta=curr.price-prev.price;events.push({r,at:curr.at,text:(delta<0?"Bajada de ":"Subida de ")+money(Math.abs(delta))});
    }
    if (!r.active || r.membershipAt!==r.first) events.push({r,at:r.membershipAt,text:r.active?"De nuevo en favoritos":"Fuera de favoritos"});
  }
  if (!events.length) activity.append(el("p",state.at?"Las próximas variaciones de precio y salidas de tu lista aparecerán aquí.":"El historial empieza con tu primera lectura.","sub"));
  for (const event of events.sort((a,b)=>b.at.localeCompare(a.at)).slice(0,8)) {
    const item=button("",()=>showDetail(event.r),"move");
    item.append(el("strong",event.text),el("small",event.r.title),el("small",humanDate(event.at)));activity.append(item);
  }
}
function download(name,data,type) {
  const url=URL.createObjectURL(new Blob([data],{type})),a=el("a");
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function exportCsv() {
  const data=[["Referencia","Vivienda","Precio EUR","Desde","m²","Habitaciones","Planta","URL"],
    ...visible.map(r=>[r.id,r.title,r.price,r.from?"Sí":"No",r.size,r.rooms,r.floor,Tracker.link(r)])];
  const escape=v=>{let s=String(v??"");if (/^[\s]*[=+\-@]/.test(s)) s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  download("idealista-tracker.csv","\uFEFF"+data.map(r=>r.map(escape).join(";")).join("\r\n"),"text/csv;charset=utf-8");
}
function openSync() {$("sync-error").textContent="";$("sync-dialog").showModal();}
async function importText(s) {
  try {await ingest(JSON.parse(s));$("paste").value="";}
  catch(e) {if (!$("sync-dialog").open) openSync();$("sync-error").textContent="No se ha importado el archivo. "+e.message;}
}
const destination=new URL(location.href);destination.hash="";destination.search="";
$("bookmark").href="javascript:"+encodeURIComponent("void ("+captureFavorites.toString()+")("+JSON.stringify(destination.href)+")");
$("bookmark").onclick=e=>{e.preventDefault();$("sync-error").textContent="Arrastra «Leer mis favoritos» a tu barra de marcadores y púlsalo desde Idealista.";};
$("sync").onclick=openSync;$("apply").onclick=()=>importText($("paste").value);
$("upload").onclick=$("restore").onclick=()=>$("file").click();
$("file").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(f)await importText(await f.text());};
$("backup").onclick=()=>download("idealista-tracker-copia.json",JSON.stringify({format:"idealista-tracker-completo-v2",selection:state,preferences:readPreferences()}),"application/json");$("csv").onclick=exportCsv;
$("compare").onclick=showComparison;$("search").oninput=drawList;$("filter").onchange=$("sort").onchange=drawList;
window.addEventListener("storage",e=>{if(e.key===storageKey){try{state=readState();render();}catch{$("notice").textContent="No se ha podido leer la última actualización.";}}});
if(location.hash==="#recibir") {
  $("notice").textContent="Esperando la lectura de tu sesión de Idealista…";
  window.addEventListener("message",async e=>{
    if(e.origin!=="https://www.idealista.com" || !window.opener || e.source!==window.opener) return;
    if(e.data?.kind==="idealista-tracker-error") {$("notice").textContent=e.data.message;return;}
    if(e.data?.kind!=="idealista-tracker-lectura" || e.data.payload?.format!==Tracker.SNAPSHOT) return;
    try {if(!received){received=true;await ingest(e.data.payload);}e.source.postMessage("idealista-tracker-guardado",e.origin);}
    catch(err){received=false;$("notice").textContent=err.message;}
  });
}
render();

window.addEventListener("tracker-import",async event=>{
 let result="error";
 try{
  const snapshot=JSON.parse(event.detail);
  if(snapshot?.format!==Tracker.SNAPSHOT)throw Error("La lectura no tiene el formato esperado.");
  const old=readState(),known=new Set(old.items.map(Tracker.key));
  const ok=await ingest(snapshot);
  if(ok){const added=snapshot.items.filter(r=>!known.has(Tracker.key(r))).length;
   $("notice").textContent="Actualización completada · "+snapshot.total+" favoritos de «2026» · "+added+" nuevos.";result="ok";}
 }catch(error){$("notice").textContent="No se ha actualizado la selección. "+error.message}
 window.dispatchEvent(new CustomEvent("tracker-import-result",{detail:result}));
});
