async function readFavorites(){
  const home="https://www.idealista.com/usuario/favoritos/";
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
        floor:details.find(x=>/planta|^(?:bajo|entreplanta|sótano|semisótano)\b/i.test(x)) || null, from:from || type==="obra-nueva"});
    }
    return rows;
  };
  {
    const total = pageTotal(document), rows = new Map(), visited = new Set();
    let doc = document, url = home;
    for (;;) {
      if (visited.has(url) || pageTotal(doc) !== total) throw Error("La lista cambió durante la lectura. Vuelve a intentarlo.");
      visited.add(url);
      const page = pageRows(doc);
      for (const row of page) rows.set(row.type + "/" + row.id, row);
      const next = [...doc.querySelectorAll("a[href]")].find(a => new URL(a.getAttribute("href"),url).pathname.startsWith("/usuario/favoritos/pagina-") && (a.rel === "next" || /siguiente/i.test(a.getAttribute("aria-label") || a.textContent)));
      if (!next) break;
      const dest = new URL(next.getAttribute("href"),url);
      if (dest.origin !== location.origin || !/^\/usuario\/favoritos\/pagina-\d+\/?$/.test(dest.pathname) || !page.length || dest.search)
        throw Error("No se pudo verificar la página siguiente.");
      url=dest.href;
      const response=await fetch(url,{credentials:"same-origin",redirect:"error",cache:"no-store"});
      if (!response.ok) throw Error("Idealista no ha entregado todas las páginas.");
      doc=new DOMParser().parseFromString(await response.text(),"text/html");
    }
    if (rows.size !== total) throw Error("Se han podido leer " + rows.size + " de " + total + " favoritos.");
    return {format:"idealista-favoritos-v1",at:new Date().toISOString(),complete:true,total,items:[...rows.values()]};
  }
}
