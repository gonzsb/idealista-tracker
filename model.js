/* Shared by the local file and GitHub Pages. */
const Tracker = (() => {
  const SNAPSHOT = "idealista-favoritos-v1";
  const BACKUP = "idealista-tracker-copia-v1";
  const empty = () => ({format: BACKUP, at: null, items: []});
  const numeric = (v, min = 0) => v == null || v === "" ? null :
    (typeof v === "number" && Number.isFinite(v) && v >= min ? v : NaN);
  function date(value) {
    if (typeof value !== "string" || !Number.isFinite(Date.parse(value)) || Date.parse(value) > Date.now() + 300000)
      throw Error("La fecha de lectura no es válida.");
    return new Date(value).toISOString();
  }
  function listing(raw) {
    if (!raw || typeof raw.id !== "string" || !/^\d{5,12}$/.test(raw.id) ||
        !["inmueble", "obra-nueva"].includes(raw.type) || typeof raw.title !== "string" || !raw.title.trim())
      throw Error("Hay una vivienda sin referencia o título válido.");
    const row = {id: raw.id, type: raw.type, title: raw.title.trim().slice(0,350),
      price: numeric(raw.price,1), size: numeric(raw.size,0.1), rooms: numeric(raw.rooms),
      floor: typeof raw.floor === "string" ? raw.floor.slice(0,120) : null,
      exterior: typeof raw.exterior === "boolean" ? raw.exterior : null,
      elevator: typeof raw.elevator === "boolean" ? raw.elevator : null,
      terrace: typeof raw.terrace === "boolean" ? raw.terrace : null,
      garage: typeof raw.garage === "boolean" ? raw.garage : null,
      from: raw.from === true};
    if ([row.price,row.size,row.rooms].some(Number.isNaN)) throw Error("Hay un precio o una medida que no se puede interpretar.");
    return row;
  }
  const key = row => row.type + "/" + row.id;
  const link = row => "https://www.idealista.com/" + key(row) + "/";
  function distinct(rows) {
    if (new Set(rows.map(key)).size !== rows.length) throw Error("La lectura contiene referencias duplicadas.");
  }
  function apply(state, snapshot) {
    if (snapshot?.format !== SNAPSHOT || snapshot.complete !== true || !Array.isArray(snapshot.items) ||
        snapshot.total !== snapshot.items.length) throw Error("La lectura está incompleta. Vuelve a abrir todos tus favoritos.");
    const at = date(snapshot.at);
    if (state.at && at < state.at) throw Error("Ya tienes una lectura más reciente en este navegador.");
    const rows = snapshot.items.map(listing);
    distinct(rows);
    const old = new Map(state.items.map(x => [key(x), x]));
    const items = rows.map(row => {
      const prev = old.get(key(row)); old.delete(key(row));
      const history = [...(prev?.history || [])];
      if (row.price != null && (history.at(-1)?.at !== at || history.at(-1)?.price !== row.price || history.at(-1)?.from !== row.from))
        history.push({at, price:row.price, from:row.from});
      return {...row, active:true, first:prev?.first || at, membershipAt:prev?.active ? prev.membershipAt : at,
        seen:at, history};
    });
    for (const row of old.values()) items.push(row.active ? {...row,active:false,membershipAt:at} : row);
    return {format:BACKUP, at, items};
  }
  function restore(raw) {
    if (raw?.format !== BACKUP || !Array.isArray(raw.items)) throw Error("El archivo no es una copia de Idealista Tracker.");
    const at = date(raw.at);
    const items = raw.items.map(r => {
      const row = listing(r);
      if (typeof r.active !== "boolean" || !Array.isArray(r.history)) throw Error("Historial incompleto.");
      const history = r.history.map(h => {
        if (!Number.isFinite(h.price) || h.price <= 0) throw Error("Precio histórico no válido.");
        return {at:date(h.at), price:h.price, from:h.from === true};
      });
      const first=date(r.first), seen=date(r.seen), membershipAt=date(r.membershipAt);
      if (first>seen || seen>at || membershipAt>at || history.some((h,i)=>h.at>at || (i && h.at<history[i-1].at)))
        throw Error("La cronología de la copia no es válida.");
      return {...row,first,seen,membershipAt,active:r.active,history};
    });
    distinct(items);
    return {format:BACKUP,at,items};
  }
  function change(row) {
    const b=row.history.at(-1); let i=row.history.length-2;
    while(i>=0 && row.history[i].from===b.from && row.history[i].price===b.price) i--;
    const a=row.history[i];
    return row.price != null && a && b && a.from===b.from ? b.price-a.price : null;
  }
  function mergeInventory(state, raw) {
    if (!Array.isArray(raw)) throw Error("El inventario necesita una lista de referencias.");
    const rows = raw.map(listing);
    distinct(rows);
    const known = new Set(state.items.map(key));
    const at = state.at || new Date().toISOString();
    const additions = rows.filter(r => !known.has(key(r))).map(r => ({
      ...r, active:true, first:at, seen:at, membershipAt:at, history:[]
    }));
    return {...state, at, items:[...state.items,...additions]};
  }
  return {mergeInventory,SNAPSHOT,BACKUP,empty,key,link,apply,restore,change};
})();
if (typeof module !== "undefined") module.exports=Tracker;
