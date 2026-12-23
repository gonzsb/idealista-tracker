"use strict";
(() => {
  const preferenceKey = "idealista-tracker/intelligence/v1";
  const checks = [
    { group:"Situación registral", id:"registry", label:"Nota simple reciente, titularidad y cargas" },
    { group:"Situación registral", id:"surface", label:"Superficie y anexos coinciden con el Registro y Catastro" },
    { group:"Edificio y comunidad", id:"building", label:"ITE/IEE, estado del edificio y obras previstas" },
    { group:"Edificio y comunidad", id:"community", label:"Actas, deudas y derramas de la comunidad revisadas" },
    { group:"Edificio y comunidad", id:"energy", label:"Certificado energético y documentación de la vivienda" },
    { group:"Visita", id:"condition", label:"Humedad, grietas, ventanas e instalaciones comprobadas" },
    { group:"Visita", id:"light-noise", label:"Luz, orientación y ruido comprobados en distintos horarios" },
    { group:"Costes y financiación", id:"renovation", label:"Reforma presupuestada, incluidos permisos si hacen falta" },
    { group:"Costes y financiación", id:"costs", label:"Impuestos, gastos y coste total revisados en el simulador" },
    { group:"Costes y financiación", id:"finance", label:"Financiación, tasación y efectivo disponible contrastados" }
  ];
  let selectedKey = null, reviewOpen = false;
  const root = document.querySelector(".intel"), tabs = root?.querySelector(".intel-tabs"), body = root?.querySelector("#intel-body");
  if (!root || !tabs || !body) return;

  const make = (tag, text, cls) => { const n=document.createElement(tag); if(text!=null)n.textContent=text; if(cls)n.className=cls; return n; };
  const button = make("button","Revisión","quiet"); button.type="button";
  const icon = document.createElementNS("http://www.w3.org/2000/svg","svg");
  for(const [k,v] of Object.entries({viewBox:"0 0 24 24",width:19,height:19,fill:"none",stroke:"currentColor","stroke-width":1.7,"stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true","class":"ui-icon"}))icon.setAttribute(k,v);
  const path=document.createElementNS(icon.namespaceURI,"path");path.setAttribute("d","M7 4h10v17H7z M9 4V2h6v2 M10 9h4m-4 4h4m-4 4h3");icon.append(path);button.prepend(icon);

  function read(){try{return JSON.parse(localStorage.getItem(preferenceKey)||"{}")}catch{return {}}}
  function write(key,value){const cfg=read();cfg.rows=cfg.rows||{};cfg.rows[key]={...(cfg.rows[key]||{}),reviewChecklist:value,reviewUpdatedAt:new Date().toISOString()};localStorage.setItem(preferenceKey,JSON.stringify(cfg))}
  function activeRows(){return state.items.filter(r=>r.active)}
  function show(){
    reviewOpen=true;button.className="primary";button.setAttribute("aria-current","page");
    root.dataset.view="Revisión";document.querySelector(".workspace").hidden=true;
    document.querySelector(".intro h1").textContent="Revisión previa a la oferta";
    body.replaceChildren();
    const rows=activeRows();
    if(!rows.length){body.append(make("p","No hay viviendas activas en la selección. Actualiza tus favoritos de Idealista para empezar."));return}
    if(!rows.some(r=>Tracker.key(r)===selectedKey))selectedKey=Tracker.key(rows[0]);
    const select=make("select");select.setAttribute("aria-label","Vivienda");for(const r of rows){const o=make("option",r.title+" · "+r.id);o.value=Tracker.key(r);select.append(o)}select.value=selectedKey;
    const picker=make("label","Vivienda");picker.append(select);body.append(picker);
    select.onchange=()=>{selectedKey=select.value;show()};
    const r=rows.find(x=>Tracker.key(x)===selectedKey), cfg=read(), saved=cfg.rows?.[selectedKey]?.reviewChecklist||{};
    const overview=make("details",null,"review-overview");
    overview.append(make("summary","Resumen de "+rows.length+" viviendas"));
    const overviewRows=rows.map(home=>{
      const key=Tracker.key(home),items=cfg.rows?.[key]?.reviewChecklist||{};
      const tally={done:0,issue:0,pending:0,na:0};
      for(const check of checks){const status=items[check.id]?.status||"pending";tally[status]=(tally[status]||0)+1}
      return {home,key,tally};
    }).sort((a,b)=>b.tally.issue-a.tally.issue||b.tally.pending-a.tally.pending||a.home.title.localeCompare(b.home.title,"es"));
    const issueTotal=overviewRows.reduce((n,x)=>n+x.tally.issue,0),pendingTotal=overviewRows.reduce((n,x)=>n+x.tally.pending,0);
    overview.append(make("p",issueTotal+" incidencias registradas · "+pendingTotal+" comprobaciones pendientes en la selección","caption"));
    const wrap=make("div",null,"scroll"),table=make("table"),head=make("tr");
    for(const label of ["Vivienda","Verificadas","Incidencias","Pendientes",""])head.append(make("th",label));
    table.append(head);
    for(const item of overviewRows){
      const tr=make("tr");
      tr.append(make("td",item.home.title),make("td",String(item.tally.done)),make("td",String(item.tally.issue)),make("td",String(item.tally.pending)));
      const action=make("td"),open=make("button","Abrir","quiet");open.type="button";open.onclick=()=>{selectedKey=item.key;show()};action.append(open);tr.append(action);table.append(tr);
    }
    wrap.append(table);overview.append(wrap);body.append(picker,overview);
    const summary=make("section",null,"review-summary surface"), counts={done:0,issue:0,pending:0,na:0};
    for(const c of checks){const s=saved[c.id]?.status||"pending";counts[s]=(counts[s]||0)+1}
    const applicable=checks.length-counts.na, progress=applicable?Math.round(counts.done/applicable*100):0;
    summary.append(make("h3","Antes de decidir"));
    summary.append(make("p",counts.done+" de "+applicable+" comprobaciones verificadas · "+counts.issue+" incidencias · "+counts.pending+" pendientes"));
    const meter=document.createElement("progress");meter.max=100;meter.value=progress;meter.setAttribute("aria-label","Comprobaciones verificadas");summary.append(meter);
    summary.append(make("p","La lista organiza preguntas para la visita y la revisión profesional. No sustituye una comprobación registral, técnica o jurídica.","caption"));
    body.append(summary);
    let group="";
    for(const c of checks){
      if(c.group!==group){group=c.group;body.append(make("h3",group))}
      const item=make("section",null,"review-item");
      const copy=make("div");copy.append(make("strong",c.label));
      const status=document.createElement("select");status.setAttribute("aria-label",c.label+" · estado");
      for(const [value,label] of [["pending","Por comprobar"],["done","Verificado"],["issue","Incidencia"],["na","No aplica"]]){const o=make("option",label);o.value=value;status.append(o)}
      const prior=saved[c.id]||{};status.value=prior.status||"pending";
      const note=document.createElement("textarea");note.rows=2;note.maxLength=500;note.placeholder="Nota, documento o duda para resolver";note.setAttribute("aria-label",c.label+" · nota");note.value=prior.note||"";
      const save=()=>{const current=read().rows?.[selectedKey]?.reviewChecklist||{};write(selectedKey,{...current,[c.id]:{status:status.value,note:note.value.trim()}});show()};
      status.onchange=save;note.onchange=save;
      copy.append(status);item.append(copy,note);body.append(item);
    }
    const updated=cfg.rows?.[selectedKey]?.reviewUpdatedAt;
    if(updated)body.append(make("p","Último cambio: "+new Date(updated).toLocaleString("es-ES"),"caption"));
  }
  function ensure(){if(!tabs.contains(button))tabs.append(button)}
  button.addEventListener("click",()=>show());
  tabs.addEventListener("click",event=>{if(!button.contains(event.target)){reviewOpen=false;button.className="quiet";button.removeAttribute("aria-current")}},true);
  const observer=new MutationObserver(()=>ensure());observer.observe(tabs,{childList:true});
  const baseRender=window.render;
  if(typeof baseRender==="function")window.render=function(...args){const result=baseRender.apply(this,args);ensure();if(reviewOpen)show();return result};
  ensure();
})();
