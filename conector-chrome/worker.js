const home="https://www.idealista.com/usuario/favoritos/";
const dash="https://gonzsb.github.io/idealista-tracker/";
const session=chrome.storage.session;
const validDash=url=>{const u=new URL(url);return u.origin+u.pathname===dash||u.origin+u.pathname===dash+"index.html"};
function key(id){return "read-"+id}
async function handle(msg,sender){
 if(!sender.tab||sender.frameId!==0)return;
 const id=sender.tab.id;
 if(msg.action==="start"&&validDash(sender.url)){
  const tab=await chrome.tabs.create({url:"about:blank",active:true});
  await session.set({[key(tab.id)]:{dashboard:id,url:home,items:[],listName:"2026",listId:null,until:Date.now()+180000}});
  await chrome.tabs.update(tab.id,{url:home});
  return {started:true};
 }
 if(!sender.url.startsWith(home))return;
 const job=(await session.get(key(id)))[key(id)];
 if(!job||job.until<Date.now())return;
 if(job.url!==sender.url){
  const expected=new URL(job.url),current=new URL(sender.url);
  const selected2026=job.items.length===0&&expected.pathname==="/usuario/favoritos/"&&!expected.search&&
   current.origin===expected.origin&&current.pathname===expected.pathname&&current.searchParams.has("favoritesListId");
  if(!selected2026)return;
  job.url=sender.url;await session.set({[key(id)]:job});
 }
 if(msg.action==="ready")return {read:true};
 if(msg.action==="result"){
  let payload,error=msg.error;
  if(!error){
   const page=msg.payload,items=[...job.items,...page.items];
   if(page.listName!=="2026"||!page.listId)error="La lectura no confirma el listado «2026». No se ha importado nada.";
   else if(job.listId&&page.listId!==job.listId)error="Idealista cambió de listado durante la lectura. No se ha importado nada.";
   else if(!Number.isInteger(page.total)||page.total<0)error="Idealista no ha confirmado el total del listado «2026». No se ha importado nada.";
   else if(job.total!=null && page.total!==job.total || new Set(items.map(r=>r.type+"/"+r.id)).size!==items.length)error="La lista cambió durante la lectura. Vuelve a actualizar.";
   else if(page.next){
    const next=new URL(page.next);
    const expected=(Number(job.url.match(/pagina-(\d+)/)?.[1])||1)+1;
    if(next.origin!=="https://www.idealista.com" || next.pathname.replace(/\/$/,"")!=="/usuario/favoritos/pagina-"+expected || items.length>=page.total)error="No se pudo validar la página siguiente del listado «2026».";
    else{await session.set({[key(id)]:{...job,url:next.href,items,total:page.total,listId:page.listId}});await chrome.tabs.update(id,{url:next.href});return {next:true}}
   }else if(items.length!==page.total)error="Lectura incompleta: "+items.length+" de "+page.total+" favoritos de «2026».";
   else payload={format:"idealista-favoritos-v1",at:new Date().toISOString(),complete:true,total:page.total,listName:"2026",listId:page.listId,items};
  }
  const receipt=await chrome.tabs.sendMessage(job.dashboard,{action:"finish",payload,error});
  await session.remove(key(id));
  await chrome.tabs.update(job.dashboard,{active:true});if(receipt?.saved)await chrome.tabs.remove(id);
  return receipt;
 }
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{handle(msg,sender).then(v=>reply(v??null),()=>reply({error:"No se pudo completar la conexión con el tracker."}));return true});
chrome.tabs.onRemoved.addListener(async id=>{
 const k=key(id),job=(await session.get(k))[k];if(!job)return;
 await session.remove(k);await chrome.tabs.sendMessage(job.dashboard,{action:"finish",error:"Se cerró la pestaña de favoritos antes de terminar."}).catch(()=>{});
});
