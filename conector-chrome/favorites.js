(async()=>{
 if(!(await chrome.runtime.sendMessage({action:"ready"}))?.read)return;
 try{const payload=await readFavorites();
 await chrome.runtime.sendMessage({action:"result",payload})}
 catch(e){await chrome.runtime.sendMessage({action:"result",error:"No se ha actualizado la selección. "+e.message})}
})();
