async function readFavorites(){
  const home="https://www.idealista.com/usuario/favoritos/";
  const num = value => value ? Number(value.replace(/\./g,"").replace(",",".")) : null;
  const pageTotal = doc => {
    const match=(doc.body?.innerText||"").replace(/\s+/g," ").match(/Todos tus favoritos\s*\(\s*([\d.]+)\s*\)/i);
    if(!match)return null;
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
  for(let i=0;i<60;i++){
    const total=pageTotal(document),items=pageRows(document);
    if(total!==null && (total===0 || items.length)){
      const next=[...document.querySelectorAll("a[href]")].find(a=>
        /^\/usuario\/favoritos\/pagina-\d+\/?$/.test(new URL(a.href).pathname) &&
        (a.rel==="next" || /siguiente/i.test((a.getAttribute("aria-label")||"")+" "+a.textContent)));
      return {total,items,next:next?.href||null};
    }
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  throw Error("No se pudo leer el total y los anuncios en la página de favoritos. Comprueba tu sesión.");
}
