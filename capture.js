// This function runs only when the owner clicks the bookmark on Idealista.
async function captureFavorites(destination) {
  const home = "https://www.idealista.com/usuario/favoritos/";
  if (location.origin !== new URL(home).origin || location.pathname !== "/usuario/favoritos/" || location.search) {
    alert("Abre Todos tus favoritos en Idealista, en la primera página y sin filtros, y pulsa otra vez el marcador.");
    return;
  }
  const tracker = new URL(destination);
  const peer = tracker.protocol === "https:" ? window.open(destination + "#recibir", "_blank") : null;
  const num = value => value ? Number(value.replace(/\./g,"").replace(",",".")) : null;
  const pageTotal = doc => {
    const headings = [...doc.querySelectorAll("h1,h2,h3,[role=heading]")];
    const match = headings.map(el => el.textContent.match(/^\s*Todos tus favoritos\s*\(\s*([\d.]+)\s*\)/i)).find(Boolean);
    if (!match) throw Error("Idealista no ha mostrado el total de Todos tus favoritos. Comprueba tu sesión.");
    return num(match[1]);
  };
  const pageRows = doc => {
    const rows = [];
    for (const card of doc.querySelectorAll("article")) {
      const links = [...card.querySelectorAll("a[href]")];
      const link = links.find(a => {
        const u = new URL(a.getAttribute("href"), home);
        return u.origin === location.origin && /^\/(inmueble|obra-nueva)\/\d+\/?$/.test(u.pathname) && a.textContent.trim();
      });
      if (!link) continue;
      const [,type,id] = new URL(link.getAttribute("href"),home).pathname.split("/");
      const title = (link.getAttribute("title") || link.textContent).trim();
      const priceEl = card.querySelector(".item-price");
      const details = [...card.querySelectorAll(".item-detail")].map(el=>el.textContent.trim());
      const value = (re) => num(details.map(x=>x.match(re)?.[1]).find(Boolean));
      const priceText = priceEl?.textContent || "";
      const from = /\bdesde\b/i.test(priceText) || /\bdesde\s*$/i.test(priceEl?.previousElementSibling?.textContent || "") ||
        /\bdesde\s*[\d.]+\s*€/i.test(card.textContent.replace(/\s+/g," "));
      rows.push({id,type,title,price:num(priceText.match(/(\d[\d.]*(?:,\d+)?)\s*€/)?.[1]),
        size:value(/^([\d.,]+)\s*m[²2]\s*$/i), rooms:value(/^(\d+)\s*hab/i),
        floor:details.find(x=>/planta|^(?:bajo|entreplanta|sótano|semisótano)\b/i.test(x)) || null,\n        exterior:/\bexterior\b/i.test(card.textContent)?true:/\binterior\b/i.test(card.textContent)?false:null,\n        elevator:/\bsin ascensor\b/i.test(card.textContent)?false:/\bascensor\b/i.test(card.textContent)?true:null,\n        terrace:/\bterraza\b/i.test(card.textContent)?true:null,\n        garage:/\bgaraje\b/i.test(card.textContent)?true:null, from});
    }
    return rows;
  };
  try {
    const total = pageTotal(document), rows = new Map(), visited = new Set();
    let doc = document, url = home;
    for (;;) {
      if (visited.has(url) || pageTotal(doc) !== total) throw Error("La lista cambió durante la lectura. Vuelve a intentarlo.");
      visited.add(url);
      const page = pageRows(doc);
      for (const row of page) rows.set(row.type + "/" + row.id, row);
      const next = [...doc.querySelectorAll("a[href]")].find(a => a.rel === "next" ||
        /siguiente/i.test(a.getAttribute("aria-label") || a.textContent));
      if (!next) break;
      const dest = new URL(next.getAttribute("href"),url);
      if (dest.origin !== location.origin || !/^\/usuario\/favoritos\/pagina-\d+\/?$/.test(dest.pathname) || !page.length)
        throw Error("No se pudo verificar la página siguiente.");
      url=dest.href;
      const response=await fetch(url,{credentials:"same-origin",redirect:"error",cache:"no-store"});
      if (!response.ok) throw Error("Idealista no ha entregado todas las páginas.");
      doc=new DOMParser().parseFromString(await response.text(),"text/html");
    }
    if (rows.size !== total) throw Error("Se han podido leer " + rows.size + " de " + total + " favoritos.");
    const payload={format:"idealista-favoritos-v1",at:new Date().toISOString(),complete:true,total,items:[...rows.values()]};
    function download() {
      const blob=new Blob([JSON.stringify(payload)],{type:"application/json"});
      const objectURL=URL.createObjectURL(blob), a=document.createElement("a");
      a.href=objectURL; a.download="idealista-favoritos.json"; a.click(); setTimeout(()=>URL.revokeObjectURL(objectURL),10000);
      alert("Lectura completa. Importa idealista-favoritos.json en Idealista Tracker.");
    }
    if (!peer || peer.closed) {download();return;}
    let attempts=0;
    function stop() {clearInterval(timer);window.removeEventListener("message",receive);}
    function receive(event) {
      if (event.origin===tracker.origin && event.source===peer && event.data==="idealista-tracker-guardado") stop();
    }
    const timer=setInterval(()=>{
      if (peer.closed || ++attempts>14) {stop();download();return;}
      peer.postMessage({kind:"idealista-tracker-lectura",payload},tracker.origin);
    },500);
    window.addEventListener("message",receive);
  } catch (error) {
    const message="No se ha actualizado la selección. " + error.message;
    if (peer && !peer.closed) peer.postMessage({kind:"idealista-tracker-error",message},tracker.origin);
    alert(message);
  }
}
