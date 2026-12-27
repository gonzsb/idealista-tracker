async function readFavorites(){
  const home="https://www.idealista.com/usuario/favoritos/", listName="2026";
  const num = value => value ? Number(value.replace(/\./g,"").replace(",",".")) : null;
  const label = el => (el?.innerText || el?.textContent || "").replace(/\s+/g," ").trim();
  const visible = el => !!el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const controls = [...document.querySelectorAll("#favorites-lists-tabs button")].filter(visible);
  const buttonLabel = el => [...(el?.childNodes||[])].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join(" ").replace(/\s+/g," ").trim();
  const fullButtonLabel = el => label(el).replace(/\s+/g," ").trim();
  const listTab = controls.find(el => new RegExp("^"+listName+"(?:\\s*\\(\\s*[\\d.]+\\s*\\))?$","i").test(fullButtonLabel(el)) || buttonLabel(el)===listName);
  if (!listTab) throw Error("No encuentro el listado de favoritos «2026». No se ha leído ningún otro listado.");
  const countLabel=[fullButtonLabel(listTab),buttonLabel(listTab),listTab.getAttribute("aria-label")||"",listTab.title||""]
    .map(x=>x.replace(/\s+/g," ").trim()).find(x=>new RegExp("^"+listName+"\\s*(?:\\(\\s*[\\d.]+\\s*\\)|[\\d.]+)$","i").test(x));
  const countMatch=countLabel?.match(new RegExp("^"+listName+"\\s*(?:\\(\\s*([\\d.]+)\\s*\\)|([\\d.]+))$","i"));
  if(!countMatch) throw Error("Idealista no muestra el total de la lista «2026». No se ha importado nada.");
  const listTotal=num(countMatch[1]||countMatch[2]);
  const selectedSummary=()=>{
    const text=document.body?.innerText||"",match=text.match(new RegExp("(?:^|\\n)\\s*"+listName+"\\s*\\(\\s*([\\d.]+)\\s*\\)\\s*(?=\\n|$)","i"));
    const map=document.querySelector("#map-view-button")?.href;
    const listId=map?new URL(map).searchParams.get("favoritesListId"):null;
    return listId&&match&&num(match[1])===listTotal?{id:listId,total:listTotal}:null;
  };
  if (!selectedSummary()) { listTab.click(); await new Promise(resolve=>setTimeout(resolve,250)); }
  for(let i=0;i<60;i++){
    if(selectedSummary()) break;
    if(i===59) throw Error("No se pudo confirmar que el listado «2026» está seleccionado. No se ha importado nada.");
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  const pageRows = doc => {
    const rows = [];
    for (const card of doc.querySelectorAll("article")) {
      // The list tabs can update before Idealista refreshes the cards. Keep
      // only cards explicitly marked as belonging to 2026 on every page.
      if(!new RegExp("\\bEn\\s+\\d+\\s+listas?\\s*:\\s*"+listName+"\\b","i").test((card.innerText||"").replace(/\s+/g," "))) continue;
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
        floor:details.find(x=>/planta|^(?:bajo|entreplanta|sótano|semisótano)\b/i.test(x)) || null,\n        exterior:/\bexterior\b/i.test(card.textContent)?true:/\binterior\b/i.test(card.textContent)?false:null,\n        elevator:/\bsin ascensor\b/i.test(card.textContent)?false:/\bascensor\b/i.test(card.textContent)?true:null,\n        terrace:/\bterraza\b/i.test(card.textContent)?true:null,\n        garage:/\bgaraje\b/i.test(card.textContent)?true:null, from:from || type==="obra-nueva"});
    }
    return rows;
  };
  for(let i=0;i<60;i++){
    const summary=selectedSummary(),items=pageRows(document);
    if(summary && (summary.total===0 || items.length)){
      const next=[...document.querySelectorAll("a[href]")].find(a=>
        /^\/usuario\/favoritos\/pagina-\d+\/?$/.test(new URL(a.href).pathname) &&
        (a.rel==="next" || /siguiente/i.test((a.getAttribute("aria-label")||"")+" "+a.textContent)));
      return {total:summary.total,items,next:next?.href||null,listName,listId:summary.id};
    }
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  throw Error("No se pudo validar la lectura del listado «2026». Comprueba que siga seleccionado en Idealista.");
}

