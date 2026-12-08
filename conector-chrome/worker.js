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
  await session.set({[key(tab.id)]:{dashboard:id,until:Date.now()+180000}});
  await chrome.tabs.update(tab.id,{url:home});
  return {started:true};
 }
 if(sender.url!==home)return;
 const job=(await session.get(key(id)))[key(id)];
 if(!job||job.until<Date.now())return;
 if(msg.action==="ready")return {read:true};
 if(msg.action==="result"){
  const receipt=await chrome.tabs.sendMessage(job.dashboard,{action:"finish",payload:msg.payload,error:msg.error});
  await session.remove(key(id));
  if(receipt?.saved){await chrome.tabs.update(job.dashboard,{active:true});await chrome.tabs.remove(id)}
  return receipt;
 }
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{handle(msg,sender).then(v=>reply(v??null),()=>reply({error:"No se pudo completar la conexión con el tracker."}));return true});
chrome.tabs.onRemoved.addListener(async id=>{
 const k=key(id),job=(await session.get(k))[k];if(!job)return;
 await session.remove(k);await chrome.tabs.sendMessage(job.dashboard,{action:"finish",error:"Se cerró la pestaña de favoritos antes de terminar."}).catch(()=>{});
});
