"use strict";
(() => {
  const KEY = "idealista-tracker/radar/v1";
  const FORMAT = "idealista-radar-feed-v1";
  const PROFILE = { maxTotal: 1300000, minUseful: 60, minRooms: 2, maxRooms: 4, maxMetroWalk: 10, maxParentsDrive: 20 };
  const read = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
      return {at: raw.at || null, items: Array.isArray(raw.items) ? raw.items : [], feedback: raw.feedback && typeof raw.feedback === "object" ? raw.feedback : {}};
    } catch { return {at:null,items:[],feedback:{}}; }
  };
  const save = value => { localStorage.setItem(KEY, JSON.stringify(value)); };
  const norm = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  const money = value => new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR",maximumFractionDigits:0}).format(value);
  const number = value => value==null||value==="" ? null : Number.isFinite(Number(value)) ? Number(value) : null;
  const validate = row => {
    if (!row || typeof row !== "object" || !/^\d{5,12}$/.test(String(row.id)) ||
        !["inmueble","obra-nueva"].includes(row.type) || typeof row.title !== "string" || !row.title.trim())
      throw Error("Cada candidato necesita referencia, tipo y título válidos.");
    const url = row.url ? new URL(row.url) : new URL("https://www.idealista.com/" + row.type + "/" + row.id + "/");
    if (url.origin !== "https://www.idealista.com" || !url.pathname.includes("/"+row.id+"/")) throw Error("El enlace de un candidato no corresponde a Idealista.");
    const out = {id:String(row.id),type:row.type,title:row.title.trim().slice(0,250),url:url.href,
      price:number(row.price),totalAcquisition:number(row.totalAcquisition),usefulArea:number(row.usefulArea),
      rooms:number(row.rooms),floorLevel:number(row.floorLevel),elevator:typeof row.elevator==="boolean"?row.elevator:null,
      parentsDriveMinutes:number(row.parentsDriveMinutes),metroWalkMinutes:number(row.metroWalkMinutes),
      garage:typeof row.garage==="boolean"?row.garage:null,storage:typeof row.storage==="boolean"?row.storage:null,
      district:typeof row.district==="string"?row.district.trim().slice(0,100):"",bright:typeof row.bright==="boolean"?row.bright:null,
      orientation:typeof row.orientation==="string"?row.orientation.trim().slice(0,40):"",addedAt:row.addedAt||new Date().toISOString()};
    if ([out.price,out.totalAcquisition,out.usefulArea,out.rooms].some(v=>v!=null&&v<0)) throw Error("Hay una medida negativa en un candidato.");
    return out;
  };
  const gate = r => {
    const fails=[];
    if (r.totalAcquisition!=null && r.totalAcquisition>PROFILE.maxTotal) fails.push("supera el presupuesto total");
    if (r.usefulArea!=null && r.usefulArea<PROFILE.minUseful) fails.push("menos de 60 m² útiles");
    if (r.rooms!=null && (r.rooms<PROFILE.minRooms || r.rooms>PROFILE.maxRooms)) fails.push("fuera del rango de 2–4 habitaciones");
    if (r.parentsDriveMinutes!=null && r.parentsDriveMinutes>PROFILE.maxParentsDrive) fails.push("a más de 20 min en coche de tus padres");
    if (r.metroWalkMinutes!=null && r.metroWalkMinutes>PROFILE.maxMetroWalk) fails.push("a más de 10 min andando del metro");
    if (r.floorLevel!=null && r.floorLevel>=3 && r.elevator===false) fails.push("tercera planta o superior sin ascensor");
    const unknown=[];
    if (r.totalAcquisition==null) unknown.push("coste total");
    if (r.price==null) unknown.push("precio anunciado");
    if (r.usefulArea==null) unknown.push("m² útiles");
    if (r.rooms==null) unknown.push("habitaciones");
    if (r.parentsDriveMinutes==null) unknown.push("tiempo en coche");
    if (r.metroWalkMinutes==null) unknown.push("distancia al metro");
    if (r.floorLevel==null) unknown.push("planta");
    if (r.floorLevel!=null && r.floorLevel>=3 && r.elevator==null) unknown.push("ascensor");
    return {fails,unknown};
  };
  const median = values => {
    const a=values.filter(Number.isFinite).sort((x,y)=>x-y);
    return a.length ? a[Math.floor((a.length-1)/2)] : null;
  };
  const historySimilarity = (r, liked, favorites, data) => {
    const pool=[...favorites,...liked];
    const scores=[];
    const favRooms=pool.map(x=>Number(x.rooms)).filter(Number.isFinite);
    const typicalRooms=median(favRooms);
    if (typicalRooms!=null && r.rooms!=null) scores.push(Math.max(0,100-35*Math.abs(r.rooms-typicalRooms)));
    const favPrices=pool.map(x=>Number(x.price)).filter(Number.isFinite);
    const typicalPrice=median(favPrices);
    if (typicalPrice!=null && r.price!=null) scores.push(Math.max(0,100-Math.abs(r.price/typicalPrice-1)*90));
    const zones=pool.map(x=>data(x)?.zone).filter(Boolean).map(norm);
    if (zones.length && r.district) scores.push(zones.includes(norm(r.district))?100:25);
    return scores.length ? scores.reduce((a,b)=>a+b,0)/scores.length : null;
  };
  const score = (r, favorites, data, feedback) => {
    const result=gate(r);
    if (result.fails.length) return {score:null,coverage:0,...result};
    const liked=Object.values(feedback).filter(x=>x?.vote==="yes").map(x=>x.row);
    const disliked=Object.values(feedback).filter(x=>x?.vote==="no").map(x=>x.row);
    const sim=historySimilarity(r,liked,favorites,data);
    const pieces=[];
    if (sim!=null) pieces.push([sim,.42]);
    if (r.parentsDriveMinutes!=null) pieces.push([Math.max(0,100-r.parentsDriveMinutes*3.5),.14]);
    if (r.metroWalkMinutes!=null) pieces.push([Math.max(0,100-r.metroWalkMinutes*6),.16]);
    if (r.usefulArea!=null) pieces.push([Math.max(0,Math.min(100,(r.usefulArea-60)/1.2+40)),.12]);
    if (r.bright===true) pieces.push([90,.08]); else if (r.bright===false) pieces.push([35,.08]);
    else if (/\b(sur|sudoeste|suroeste|oeste)\b/i.test(r.orientation)) pieces.push([75,.08]);
    else if (r.orientation) pieces.push([58,.08]);
    if (r.garage!=null || r.storage!=null) {
      const priceFactor=Math.min(1,(r.totalAcquisition||r.price||0)/PROFILE.maxTotal);
      const bonus=(r.garage?8:0)+(r.storage?6:0);
      const penalty=priceFactor*((r.garage?0:12)+(r.storage?0:9));
      pieces.push([Math.max(0,65+bonus-penalty),.08]);
    }
    let baseWeight=pieces.reduce((s,x)=>s+x[1],0),base=baseWeight?pieces.reduce((s,x)=>s+x[0]*x[1],0)/baseWeight:null;
    const similarLiked=historySimilarity(r,liked,favorites,data), similarPassed=historySimilarity(r,disliked,[],()=>null);
    if (base!=null && similarLiked!=null && similarPassed!=null) base=Math.max(0,Math.min(100,base+(similarLiked-similarPassed)*.12));
    return {score:base,coverage:Math.round(baseWeight*100),fails:result.fails,unknown:result.unknown};
  };

  function favoritesChart({body,add,addButton,favorites,data,zone,onZone}) {
    const homes=favorites.filter(r=>r.active&&r.type==="inmueble"&&!r.from);
    const plotted=homes.filter(r=>r.price>0&&r.size>0);
    const labelsFor=new Map(homes.map(r=>[r.type+"/"+r.id,data(r)?.zone||zone(r)||"Sin barrio asignado"]));
    const neighborhoods=[...new Set(labelsFor.values())].sort((a,b)=>a==="Sin barrio asignado"?1:b==="Sin barrio asignado"?-1:a.localeCompare(b,"es"));
    const items=plotted.map(r=>({row:r,zone:labelsFor.get(r.type+"/"+r.id),unit:r.price/r.size}));
    const panel=add(body,"section",null,"radar-price-panel");
    add(panel,"h3","Favoritos · precio por barrio");
    add(panel,"p","Un único diagrama reúne todos los pisos favoritos activos. Cada color representa una subdivisión del mapa de Idealista; precio anunciado en horizontal y €/m² anunciado en vertical. La ficha no siempre distingue superficie útil de construida.","sub");
    const stats=add(panel,"div",null,"radar-summary");
    for(const [label,value] of [["Pisos favoritos",homes.length],["En el diagrama",plotted.length],["Pendientes de precio o superficie",homes.length-plotted.length]]){
      const cell=add(stats,"div");add(cell,"small",label);add(cell,"strong",String(value));
    }
    const bar=add(panel,"div",null,"radar-chart-controls"),lbl=add(bar,"label","Subdivisión");
    const select=document.createElement("select"),all=document.createElement("option");all.value="*";all.textContent="Todas";select.append(all);
    neighborhoods.forEach(name=>{const o=document.createElement("option");o.value=name;o.textContent=name;select.append(o)});
    lbl.append(select);bar.append(lbl);
    const legend=add(panel,"div",null,"radar-legend");
    const chart=add(panel,"div",null,"radar-chart-scroll");
    const summary=add(panel,"div",null,"scroll"),table=add(summary,"table"),thead=add(table,"tr");
    ["Subdivisión","Pisos","Mediana €/m²","Mediana de precio"].forEach(x=>add(thead,"th",x));
    for(const name of neighborhoods){
      const group=items.filter(x=>x.zone===name),tr=add(table,"tr");
      add(tr,"td",name);add(tr,"td",String(group.length));add(tr,"td",group.length?money(median(group.map(x=>x.unit)))+"/m²":"—");
      add(tr,"td",group.length?money(median(group.map(x=>x.row.price))):"—");
    }
    const zoneOptions=["Chamartín","El Viso","Hispanoamérica","Nueva España","Prosperidad","Pinar del Rey","Hortaleza","Canillas","Piovera","Arturo Soria","Ciudad Lineal","Pueblo Nuevo","San Blas-Canillejas","Salamanca","Retiro","Moratalaz"];
    const palette=["#176d5b","#3479b7","#bd5c2c","#7456a2","#759629","#bd3c63","#2b8290","#9a7424","#4566a8","#a04f7d","#4c8748","#c47a32","#375c70","#a14848","#6483a2","#795c3f","#54806c","#9a5d38"];
    const fixedColors=new Map(zoneOptions.map((name,i)=>[name,palette[i%palette.length]]));
    const colorFor=name=>{
      if(name==="Sin barrio asignado")return "#9aa7a4";
      if(fixedColors.has(name))return fixedColors.get(name);
      let h=0;for(const c of name)h=(h*31+c.charCodeAt(0))>>>0;
      return palette[h%palette.length];
    };
    neighborhoods.forEach(name=>{
      const chip=add(legend,"button",null,"radar-legend-item");
      const swatch=add(chip,"span",null,"radar-swatch");swatch.style.backgroundColor=colorFor(name);
      add(chip,"span",name+" · "+items.filter(x=>x.zone===name).length);
      chip.onclick=()=>{select.value=select.value===name?"*":name;draw()};
    });
    const ns="http://www.w3.org/2000/svg";
    const svgEl=(tag,attrs={},text=null)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!=null)n.textContent=text;return n};
    const draw=()=>{
      chart.replaceChildren();const selected=select.value,points=selected==="*"?items:items.filter(x=>x.zone===selected);
      if(!points.length){add(chart,"p","No hay favoritos con precio y superficie anunciados en esta subdivisión.","radar-empty");return;}
      const width=1000,height=570,left=88,right=112,top=48,bottom=62;
      const prices=items.map(x=>x.row.price),units=items.map(x=>x.unit);
      const pMin=Math.min(...prices),pMax=Math.max(...prices),uMin=Math.min(...units),uMax=Math.max(...units);
      const plotW=width-left-right,plotH=height-top-bottom;
      const px=v=>left+(pMax===pMin ? .5 : (v-pMin)/(pMax-pMin))*plotW;
      const py=v=>top+plotH-(uMax===uMin ? .5 : (v-uMin)/(uMax-uMin))*plotH;
      const svg=svgEl("svg",{viewBox:"0 0 "+width+" "+height,role:"img","aria-label":"Diagrama de dispersión único de precio y precio por metro cuadrado, coloreado por subdivisión de Idealista"});
      svg.append(svgEl("text",{x:left,y:20,class:"radar-axis-title"},"Precio anunciado →"));
      for(let tick=0;tick<=4;tick++){
        const x=left+plotW*tick/4,v=pMin+(pMax-pMin)*tick/4;
        svg.append(svgEl("line",{x1:x,y1:top,x2:x,y2:top+plotH,stroke:"#e1e9e5","stroke-width":1}));
        svg.append(svgEl("text",{x,y:height-27,class:"radar-tick","text-anchor":tick===0?"start":tick===4?"end":"middle"},money(v)));
        const y=top+plotH-plotH*tick/4,u=uMin+(uMax-uMin)*tick/4;
        svg.append(svgEl("line",{x1:left,y1:y,x2:left+plotW,y2:y,stroke:"#e1e9e5","stroke-width":1}));
        svg.append(svgEl("text",{x:left-9,y:y+4,class:"radar-tick","text-anchor":"end"},money(u)));
      }
      svg.append(svgEl("text",{x:10,y:height/2,class:"radar-axis-vertical",transform:"rotate(-90 10 "+(height/2)+")"},"€/m² según superficie anunciada"));
      points.forEach(({row,zone:zoneName,unit})=>{
        const link=Tracker.link(row),circle=svgEl("circle",{cx:px(row.price),cy:py(unit),r:6,fill:colorFor(zoneName),stroke:"#fff","stroke-width":1.6,tabindex:0,role:"link",style:"cursor:pointer"});
        circle.append(svgEl("title",{},row.title+" · "+money(row.price)+" · "+row.size+" m² anunciados · "+money(unit)+"/m² · "+zoneName+" · Abrir anuncio"));
        const open=()=>window.open(link,"_blank","noopener,noreferrer");
        circle.addEventListener("click",open);
        circle.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();open()}});
        svg.append(circle);
      });
      chart.append(svg);
    };
    select.onchange=draw;draw();
    const missing=homes.filter(r=>labelsFor.get(r.type+"/"+r.id)==="Sin barrio asignado");
    if(missing.length){
      add(panel,"h4","Asignar subdivisión a favoritos sin clasificar · "+missing.length);
      missing.forEach(r=>{
        const row=add(panel,"div",null,"radar-zone-edit"),name=add(row,"span",r.title),selectZone=document.createElement("select"),blank=document.createElement("option");
        blank.value="";blank.textContent="Selecciona una subdivisión";selectZone.append(blank);
        zoneOptions.forEach(z=>{const o=document.createElement("option");o.value=z;o.textContent=z;selectZone.append(o)});
        const other=document.createElement("input");other.type="text";other.maxLength=100;other.placeholder="Otra (opcional)";
        const save=addButton("Guardar",()=>{const value=other.value.trim()||selectZone.value;if(value)onZone(r,value)},"quiet");
        row.append(name,selectZone,other,save);
      });
    }
  }
  function render({body,add,button,favorites,data,zone,onZone,open}) {
    const store=read();
    add(body,"h3","Radar de candidatos");
    add(body,"p","Perfil activo: compra hasta 1.300.000 € en coste total · más de 60 m² útiles · 2–4 habitaciones · metro a ≤10 min andando · casa de tus padres a ≤20 min en coche. Desde tercera planta, ascensor obligatorio.","sub");
    const counts={yes:Object.values(store.feedback).filter(x=>x.vote==="yes").length,no:Object.values(store.feedback).filter(x=>x.vote==="no").length};
    const top=add(body,"div",null,"radar-summary");
    for(const [label,value] of [["Historial usado",favorites.length+" favoritos históricos"],["Aprendizaje explícito",counts.yes+" interesados · "+counts.no+" descartados"],["Candidatos",store.items.length+" importados localmente"]]){
      const cell=add(top,"div");add(cell,"small",label);add(cell,"strong",value);
    }
    add(body,"p","El modelo usa los pisos que el tracker conserva como favoritos históricos (precio, habitaciones y zona si está anotada) y tus valoraciones para estimar similitud. Los datos no salen de este dispositivo.","sub");
    favoritesChart({body,add,addButton:button,favorites,data,zone,onZone,open});
    const notice=add(body,"div","Para descubrir anuncios nuevos hace falta una fuente con autorización de Idealista. Este módulo no rastrea ni descarga anuncios de Idealista por sí solo.","radar-note");
    const terms=add(notice,"a","Consultar condiciones de Idealista ↗");terms.href="https://www.idealista.com/ayuda/articulos/terminos-y-condiciones-generales-de-idealista/";terms.target="_blank";terms.rel="noopener noreferrer";
    const file=document.createElement("input");file.type="file";file.accept=".json,application/json";file.hidden=true;body.append(file);
    body.append(button("Importar candidatos de una fuente autorizada",()=>file.click(),"primary"));
    add(body,"p","Formato JSON: {format: «idealista-radar-feed-v1», items: [...]}. Cada candidato debe incluir precio, coste total estimado, m² útiles, habitaciones, minutos a tus padres y minutos andando al metro. La planta y el ascensor también deben venir para aplicar ese descarte.","sub");
    file.onchange=async()=>{
      try{
        const raw=JSON.parse(await file.files[0].text());
        if(raw.format!==FORMAT||!Array.isArray(raw.items))throw Error("El archivo no tiene el formato idealista-radar-feed-v1.");
        const incoming=raw.items.map(validate), byId=new Map(store.items.map(x=>[x.type+"/"+x.id,x]));
        incoming.forEach(x=>byId.set(x.type+"/"+x.id,x));
        const items=[...byId.values()];save({...store,at:new Date().toISOString(),items});
        render({body,add,button,favorites,data});
      }catch(e){add(body,"p","No se pudo importar: "+e.message,"radar-error");}
      finally{file.value="";}
    };
    if(!store.items.length){add(body,"div","Cuando haya candidatos de una fuente autorizada, el radar descartará automáticamente los que incumplan tus reglas y ordenará el resto por encaje.","radar-empty");return;}
    const evaluated=store.items.map(row=>({row,result:score(row,favorites,data,store.feedback)}));
    const viable=evaluated.filter(x=>!x.result.fails.length&&!x.result.unknown.length).sort((a,b)=>(b.result.score??-1)-(a.result.score??-1));
    const pending=evaluated.filter(x=>!x.result.fails.length&&x.result.unknown.length);
    const excluded=evaluated.filter(x=>x.result.fails.length);
    add(body,"h3","Candidatos compatibles · "+viable.length);
    if(!viable.length)add(body,"p","Todavía no hay candidatos con datos suficientes que superen los descartes.");
    viable.forEach(({row,result})=>{
      const card=add(body,"article",null,"radar-card");
      const head=add(card,"div",null,"radar-card-head"),title=add(head,"a",row.title);title.href=row.url;title.target="_blank";title.rel="noopener noreferrer";
      add(head,"strong",result.score==null?"Por verificar":Math.round(result.score)+"/100");
      add(card,"p",[row.rooms+" hab.",row.usefulArea+" m² útiles",money(row.price),"Coste total "+money(row.totalAcquisition),row.district].filter(Boolean).join(" · "));
      add(card,"small",result.unknown.length?"Pendiente: "+result.unknown.join(", "):"Supera los criterios imprescindibles · cobertura del encaje "+result.coverage+"%");
      const actions=add(card,"div",null,"radar-actions"),key=row.type+"/"+row.id;
      const vote=store.feedback[key]?.vote;
      actions.append(button(vote==="yes"?"✓ Te interesa":"Me interesa",()=>{const next=read();next.feedback[key]={vote:"yes",row};save(next);render({body,add,button,favorites,data})},vote==="yes"?"primary":"quiet"));
      actions.append(button(vote==="no"?"Descartado":"No me interesa",()=>{const next=read();next.feedback[key]={vote:"no",row};save(next);render({body,add,button,favorites,data})}));
      card.append(button("Abrir anuncio ↗",()=>window.open(row.url,"_blank","noopener"),"quiet"));
    });
    if(pending.length){
      const details=add(body,"details",null,"radar-pending");add(details,"summary","Pendientes de verificar · "+pending.length);
      pending.forEach(({row,result})=>add(details,"p",row.title+" · Falta: "+result.unknown.join(", ")));
    }
    if(excluded.length){
      add(body,"details",null,"radar-excluded");
      const details=body.lastElementChild;add(details,"summary","Descartados por tus reglas · "+excluded.length);
      excluded.forEach(({row,result})=>add(details,"p",row.title+" · "+result.fails.join("; ")));
    }
  }
  window.IdealistaRadar={render};
})();