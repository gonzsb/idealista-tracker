"use strict";
const $ = id => document.getElementById(id);
const storageKey = "idealista-tracker/favoritos/v1";
const currency = new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR",maximumFractionDigits:0});
const humanDate = at => new Date(at).toLocaleString("es-ES",{dateStyle:"medium",timeStyle:"short"});
const money = v => v == null ? "—" : currency.format(v);
const price = r => (r.from && r.price != null ? "Desde " : "") + money(r.price);
const unit = r => r.size && r.price && !r.from ? Math.round(r.price/r.size) : null;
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
  document.documentElement.dataset.theme=localStorage.getItem("idealista-tracker/theme") || "light";
} catch { $("notice").textContent="No se ha podido leer el almacenamiento de este navegador. Puedes recuperar una copia privada."; }

// Imported conversation inventory: provisional, not a verified Idealista snapshot.
// Merge once per browser, retaining existing listings and history.
const importedFavorites = [{"id":"111114410","type":"inmueble","title":"Ático Hispanoamérica","price":949000,"size":85,"rooms":2,"floor":"8ª","from":false},{"id":"112779619","type":"inmueble","title":"Hispanoamérica","price":995000,"size":118,"rooms":3,"floor":"5ª","from":false},{"id":"112709013","type":"inmueble","title":"Hispanoamérica","price":900000,"size":108,"rooms":4,"floor":"2ª","from":false},{"id":"111381396","type":"inmueble","title":"Ramón de Santillán 15B","price":965000,"size":115,"rooms":3,"floor":"3ª","from":false},{"id":"112880817","type":"inmueble","title":"Hispanoamérica","price":860000,"size":126,"rooms":3,"floor":"1ª","from":false},{"id":"113257780","type":"inmueble","title":"Bolivia 24","price":895000,"size":106,"rooms":2,"floor":"2ª","from":false},{"id":"113233088","type":"inmueble","title":"Francisco Silvela 9","price":1145000,"size":117,"rooms":3,"floor":"3ª","from":false},{"id":"113200762","type":"inmueble","title":"Puerto Rico","price":1250000,"size":146,"rooms":4,"floor":"4ª","from":false},{"id":"112816276","type":"inmueble","title":"Rodríguez Marín","price":1199000,"size":110,"rooms":3,"floor":"3ª","from":false},{"id":"112833371","type":"inmueble","title":"Paseo de la Habana","price":1125000,"size":114,"rooms":3,"floor":"2ª","from":false},{"id":"112995214","type":"obra-nueva","title":"Arturo Soria Hills II","price":815000,"size":null,"rooms":null,"floor":null,"from":true},{"id":"106788846","type":"obra-nueva","title":"HT10","price":810000,"size":null,"rooms":null,"floor":null,"from":true},{"id":"106969395","type":"obra-nueva","title":"MOSAIK","price":650000,"size":null,"rooms":null,"floor":null,"from":true},{"id":"113206894","type":"inmueble","title":"Hispanoamérica","price":920000,"size":93,"rooms":3,"floor":"2ª","from":false},{"id":"112728456","type":"inmueble","title":"Luis de Salazar","price":889000,"size":138,"rooms":4,"floor":"7ª","from":false},{"id":"112789539","type":"inmueble","title":"Costa Rica, Nueva España","price":659000,"size":88,"rooms":3,"floor":"5ª","from":false},{"id":"111717572","type":"inmueble","title":"Nueva España","price":560000,"size":63,"rooms":1,"floor":"2ª","from":false},{"id":"112944694","type":"inmueble","title":"Nueva España, interior","price":590000,"size":92,"rooms":3,"floor":"2ª","from":false},{"id":"111511871","type":"inmueble","title":"Drácena 28","price":795000,"size":100,"rooms":3,"floor":"2ª","from":false},{"id":"113006519","type":"inmueble","title":"Hispanoamérica","price":1100000,"size":113,"rooms":2,"floor":"3ª","from":false},{"id":"112855377","type":"inmueble","title":"Costa Rica, Nueva España","price":1280000,"size":144,"rooms":2,"floor":"3ª","from":false},{"id":"112524552","type":"inmueble","title":"Pueblo Nuevo","price":559900,"size":106,"rooms":3,"floor":"2ª","from":false},{"id":"112990526","type":"inmueble","title":"Costa Rica, Hispanoamérica","price":560000,"size":82,"rooms":2,"floor":"2ª","from":false},{"id":"112647351","type":"inmueble","title":"Ático Pueblo Nuevo","price":563000,"size":78,"rooms":2,"floor":"6ª","from":false},{"id":"112595588","type":"inmueble","title":"Narváez 30","price":1199000,"size":103,"rooms":2,"floor":"6ª","from":false},{"id":"111631019","type":"inmueble","title":"Chalet Prosperidad","price":995000,"size":180,"rooms":2,"floor":null,"from":false},{"id":"112475565","type":"obra-nueva","title":"VAE Arturo Soria","price":575000,"size":null,"rooms":null,"floor":null,"from":true},{"id":"107491747","type":"inmueble","title":"Fuente del Berro","price":995000,"size":118,"rooms":1,"floor":"Bajo","from":false},{"id":"111961916","type":"inmueble","title":"Dúplex Juan Bautista de Toledo","price":995000,"size":325,"rooms":5,"floor":"Bajo","from":false},{"id":"111388716","type":"inmueble","title":"Dúplex Prosperidad","price":995000,"size":325,"rooms":4,"floor":"Bajo","from":false},{"id":"111781032","type":"inmueble","title":"Uruguay","price":1300000,"size":125,"rooms":3,"floor":"5ª","from":false},{"id":"111782560","type":"inmueble","title":"Ático San Telesforo","price":490000,"size":65,"rooms":2,"floor":null,"from":false},{"id":"111563697","type":"inmueble","title":"Ático San Pascual","price":1290000,"size":140,"rooms":4,"floor":"5ª","from":false},{"id":"111524583","type":"inmueble","title":"Hispanoamérica","price":850000,"size":98,"rooms":2,"floor":"3ª","from":false},{"id":"108759398","type":"obra-nueva","title":"Arturo Soria Hills","price":835000,"size":null,"rooms":null,"floor":null,"from":true},{"id":"108915587","type":"inmueble","title":"Marqués de Portugalete 16","price":795000,"size":107,"rooms":2,"floor":"2ª","from":false},{"id":"104549924","type":"obra-nueva","title":"San Blas","price":395000,"size":null,"rooms":null,"floor":null,"from":true},{"id":"110322633","type":"inmueble","title":"Fernández Caro 7","price":1145000,"size":135,"rooms":3,"floor":"5ª","from":false},{"id":"110322721","type":"inmueble","title":"Ático Fernández Caro 7","price":650000,"size":81,"rooms":1,"floor":"6ª","from":false},{"id":"109313221","type":"inmueble","title":"Edgar Neville","price":998000,"size":159,"rooms":4,"floor":"3ª","from":false}];
const importMarker = storageKey + "/batch-2026-12-07";
try {
  if (!localStorage.getItem(importMarker)) {
    const at = new Date().toISOString();
    const keys = new Set(state.items.map(Tracker.key));
    const additions = importedFavorites.filter(r=>!keys.has(Tracker.key(r))).map(r=>({...r,active:true,first:at,seen:at,membershipAt:at,history:[]}));
    if (additions.length) {
      state={...state,at:state.at&&state.at>at?state.at:at,items:[...state.items,...additions]};
      localStorage.setItem(storageKey,JSON.stringify(state));
    }
    localStorage.setItem(importMarker,"1");
  }
} catch { $("notice").textContent="No se ha podido guardar el lote inicial."; }

function persist(data) {
  localStorage.setItem(storageKey,JSON.stringify(data));
  state=data; render();
}
async function ingest(data) {
  async function write() {
    const latest=readState();
    if (data.format===Tracker.BACKUP) {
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
  const content=$("detail-body");content.replaceChildren(el("h2",row.title),el("p",meta(row)));
  content.append(el("strong",price(row)),el("p","Referencia "+row.id+" · "+(row.history.length?"Vista el "+humanDate(row.seen):"Datos iniciales sin verificar; confirmar en Idealista")));
  content.append(external("Ver anuncio en Idealista",Tracker.link(row)));
  content.append(el("h3","Historial de precios"));
  if (!row.history.length) content.append(el("p","Precio inicial provisional, no confirmado. El historial comenzará con una lectura real de Idealista."));
  for (const point of [...row.history].reverse()) {
    const line=el("div",null,"activity-line");line.append(el("span",humanDate(point.at)),el("b",price(point)));content.append(line);
  }
  $("detail").showModal();
}
function showComparison() {
  const content=$("detail-body"), rows=picked.size>=2?state.items.filter(r=>picked.has(Tracker.key(r))):visible;
  const wrapper=el("div",null,"scroll"), table=el("table"), head=el("tr");
  head.append(el("th","Criterio"),...rows.map(r=>el("th",r.title)));table.append(head);
  for (const [label,format] of [
    ["Precio",price],["Superficie",r=>r.size?r.size+" m²":"—"],["Precio por m²",r=>money(unit(r))],
    ["Habitaciones",r=>r.rooms??"—"],["Planta",r=>r.floor||"—"],["Última variación",r=>money(Tracker.change(r))],["Validación",r=>r.history.length?"Con lectura registrada":"Pendiente"],
    ["Anuncio",r=>external("Ver ficha",Tracker.link(r))]]) {
    const tr=el("tr");tr.append(el("th",label));
    for (const row of rows) {const td=el("td");td.append(format(row));tr.append(td);}
    table.append(tr);
  }
  wrapper.append(table);content.replaceChildren(el("h2","Comparar viviendas"),el("p","Los datos sin lectura registrada son provisionales y deben verificarse en Idealista."),wrapper);$("detail").showModal();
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
  $("compare").disabled=visible.length<2&&picked.size<2;$("compare").textContent=picked.size>=2?"Comparar ("+picked.size+")":"Comparar todos ("+visible.length+")";$("csv").disabled=!visible.length;
  if (!visible.length) {
    list.append(blank(state.at?"Ninguna vivienda coincide con esta vista.":"Pulsa «Actualizar favoritos» para traer tu selección de Idealista."));return;
  }
  for (const r of visible) {
    const k=Tracker.key(r), row=el("div",null,"row"), check=el("input");
    check.type="checkbox";check.checked=picked.has(k);check.disabled=false;
    check.setAttribute("aria-label","Comparar "+r.title);check.onchange=()=>{check.checked?picked.add(k):picked.delete(k);drawList();};
    const house=el("div",null,"house"), amount=el("div",null,"amount");
    house.append(button(r.title,()=>showDetail(r),""),el("small",meta(r)||"Ref. "+r.id));
    amount.append(el("b",price(r)));const delta=Tracker.change(r);
    if (delta) amount.append(el("small",(delta>0?"+":"")+money(delta),delta<0?"down":""));
    else if(unit(r)) amount.append(el("small",money(unit(r))+"/m²"));
    row.append(check,house,amount);list.append(row);
  }
}
function render() {
  const active=state.items.filter(r=>r.active);
  const priced=active.filter(r=>r.price!=null&&!r.from).map(r=>r.price).sort((a,b)=>a-b);
  $("total").textContent=state.at?active.length:"—";const mid=Math.floor(priced.length/2);
  $("median").textContent=priced.length?money((priced[mid]+priced[(priced.length-1)>>1])/2):"—";
  $("median").parentElement.title="Solo viviendas con precio cerrado. Se excluyen los precios «desde».";
  $("drops").textContent=state.at?active.filter(r=>Tracker.change(r)<0).length:"—";
  $("fresh").textContent=state.at?(active.some(r=>!r.history.length)?"Incluye datos iniciales pendientes de verificar · "+humanDate(state.at):"Lectura de Idealista del "+humanDate(state.at)):"Pendiente de la primera lectura de Idealista";
  $("backup").disabled=!state.at;$("theme").textContent=document.documentElement.dataset.theme==="dark"?"Tema claro":"Tema oscuro";
  picked=new Set([...picked].filter(k=>state.items.some(r=>Tracker.key(r)===k)));drawList();
  const activity=$("activity");activity.replaceChildren();
  const events=[];
  for (const r of state.items) {
    for (let i=1;i<r.history.length;i++) {
      const prev=r.history[i-1], curr=r.history[i];if (prev.from!==curr.from) continue;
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
$("backup").onclick=()=>download("idealista-tracker-copia.json",JSON.stringify(state),"application/json");$("csv").onclick=exportCsv;
$("compare").onclick=showComparison;$("search").oninput=drawList;$("filter").onchange=$("sort").onchange=drawList;
$("theme").onclick=()=>{const theme=document.documentElement.dataset.theme==="dark"?"light":"dark";document.documentElement.dataset.theme=theme;try{localStorage.setItem("idealista-tracker/theme",theme);}catch{}render();};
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
