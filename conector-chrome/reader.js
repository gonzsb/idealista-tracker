async function readFavorites(){
  const home="https://www.idealista.com/usuario/favoritos/", listName="2026";
  const num = value => value ? Number(value.replace(/\./g,"").replace(",",".")) : null;
  const label = el => (el?.innerText || el?.textContent || "").replace(/\s+/g," ").trim();
  const visible = el => !!el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const controls = [...document.querySelectorAll("button,a,[role=tab],[role=button]")].filter(visible);
  const listTab = controls.find(el => new RegExp("^"+listName+"(?:\\s*\\(\\s*[\\d.]+\\s*\\))?$","i").test(label(el)));
  if (!listTab) throw Error("No encuentro el listado de favoritos «2026». No se ha leído ningún otro listado.");
  const totalMatch=label(listTab).match(/\(([\d.]+)\)/), total=totalMatch?num(totalMatch[1]):null;
  if (total===null) throw Error("Idealista no muestra el total del listado «2026»; no puedo validar una lectura segura.");
  const active = el => {
    const nodes=[el,el.closest("li"),el.parentElement].filter(Boolean);
    return nodes.some(n=>n.getAttribute("aria-selected")==="true" || n.getAttribute("aria-current")==="page" || n.getAttribute("aria-pressed")==="true" || /(?:^|\s)(?:active|selected|current)(?:\s|$)/i.test(n.className?.baseVal || n.className || ""));
  };
  if (!active(listTab)) { listTab.click(); await new Promise(resolve=>setTimeout(resolve,250)); }
  for(let i=0;i<60;i++){
    const current=[...document.querySelectorAll("button,a,[role=tab],[role=button]")].filter(visible)
      .find(el=>new RegExp("^"+listName+"(?:\\s*\\(\\s*[\\d.]+\\s*\\))?$","i").test(label(el)));
    if(current && active(current)) break;
    if(i===59) throw Error("No se pudo confirmar que el listado «2026» está seleccionado. No se ha importado nada.");
    await new Promise(resolve=>setTimeout(resolve,250));
  }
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
      rows.push({id,type,title,price:num(priceText.match(/(\d[\d.]*(?:,\d+)?)\s*€/i)?.[1]),
        size:value(/^([\d.,]+)\s*m[²2]\s*$/i), rooms:value(/^(\d+)\s*hab/i),
        floor:details.find(x=>/planta|^(?:bajo|entreplanta|sótano|semisótano)\b/i.test(x)) || null, from:from || type==="obra-nueva"});
    }
    return rows;
  };
  const selectedTotal=()=>{
    const tab=[...document.querySelectorAll("button,a,[role=tab],[role=button]")].filter(visible)
      .find(el=>new RegExp("^"+listName+"(?:\\s*\\(\\s*[\\d.]+\\s*\\))?$","i").test(label(el)) && active(el));
    return num(label(tab)?.match(/\(([\d.]+)\)/)?.[1]||"");
  };
  for(let i=0;i<60;i++){
    const liveTotal=selectedTotal(),items=pageRows(document);
    if(liveTotal===total && (total===0 || items.length)){
      const next=[...document.querySelectorAll("a[href]")].find(a=>
        /^\/usuario\/favoritos\/pagina-\d+\/?$/.test(new URL(a.href).pathname) &&
        (a.rel==="next" || /siguiente/i.test((a.getAttribute("aria-label")||"")+" "+a.textContent)));
      return {total,items,next:next?.href||null,listName};
    }
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  throw Error("No se pudo validar la lectura del listado «2026». Comprueba que siga seleccionado en Idealista.");
}
