"use strict";
const moduleSymbols={
 Resumen:"M3 3h7v7H3z M14 3h7v4h-7z M14 11h7v10h-7z M3 14h7v7H3z",
 Decisiones:"M4 20V4m0 12 6-7 4 3 6-8m-5 0h5v5",Favoritos:"M6 4h12v17l-6-4-6 4z",
 Ranking:"M4 20v-6h4v6z M10 20V4h4v16z M16 20V9h4v11z",
 Comparador:"M4 5h6v15H4z M14 5h6v15h-6z",Mercado:"M3 20h18 M5 16v-4m5 4V8m5 8v-6m5 6V5",
 "Price Tracker":"M3 12h4l3-7 4 14 3-7h4",Mapa:"M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15m6-12v15",
 Simulador:"M6 3h12v18H6z M9 7h6 M9 11h1m4 0h1m-6 4h1m4 0h1",
 Analista:"M4 3h11l4 4v5 M15 3v5h4 M4 3v18h7 M7 11h4m-4 4h3 M20 17a4 4 0 1 1-8 0 4 4 0 0 1 8 0zm-1 3 3 3",
 Pipeline:"M3 4h18v16H3z M9 4v16m6-16v16 M5 8h2m4 2h2m4-3h2",
 Calidad:"M12 3l8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6z M8 12l3 3 5-6",
 Radar:"M12 3a9 9 0 1 0 9 9 M12 7a5 5 0 1 0 5 5 M12 12l6-6",
 Scoring:"M3 6h9m5 0h4 M3 12h3m5 0h10 M3 18h11m5 0h2 M12 4v4m-6 2v4m8 2v4",
 sync:"M20 7v5h-5 M4 17v-5h5 M6 7a7 7 0 0 1 12-1l2 4 M4 14l2 4a7 7 0 0 0 12-1"
};
function uiIcon(name){
 const ns="http://www.w3.org/2000/svg",s=document.createElementNS(ns,"svg"),p=document.createElementNS(ns,"path");
 for(const [k,v] of Object.entries({viewBox:"0 0 24 24",width:19,height:19,fill:"none",stroke:"currentColor","stroke-width":1.65,"stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true","class":"ui-icon"}))s.setAttribute(k,v);
 p.setAttribute("d",moduleSymbols[name]);s.append(p);return s;
}

