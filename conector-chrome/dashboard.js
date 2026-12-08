let active=false,timer;
function finish(){active=false;clearTimeout(timer);const b=document.getElementById("sync");if(b)b.disabled=false}
function status(text){const n=document.getElementById("notice");if(n)n.textContent=text}
document.addEventListener("click",async event=>{
 if(!event.isTrusted||!event.target.closest("#sync")||!document.querySelector('meta[name="tracker-sync-version"][content="1"]'))return;
 event.preventDefault();event.stopImmediatePropagation();if(active)return;
 active=true;document.getElementById("sync").disabled=true;
 status("Leyendo favoritos en Idealista…");
 timer=setTimeout(()=>{if(active){finish();status("La lectura ha caducado. Comprueba tu sesión de Idealista y vuelve a actualizar.")}},180000);
 try{const r=await chrome.runtime.sendMessage({action:"start"});if(!r?.started)throw Error(r?.error||"La extensión no ha iniciado la lectura.")}
 catch(e){finish();status(e.message)}
},true);
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m.action!=="finish"||!active)return;
 if(m.error){finish();status(m.error);reply({saved:false});return}
 const ack=e=>{finish();reply({saved:e.detail==="ok"})};
 window.addEventListener("tracker-import-result",ack,{once:true});
 window.dispatchEvent(new CustomEvent("tracker-import",{detail:JSON.stringify(m.payload)}));return true;
});
