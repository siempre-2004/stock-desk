'use strict';
// Each deployment path has a private cache namespace, including when testing on localhost.
const base=new URL(self.registration.scope);
const local=['localhost','127.0.0.1','[::1]'].includes(base.hostname);
const valid=base.pathname==='/stock-desk/'||(local&&base.pathname==='/');
const prefix='stock-desk-public:'+base.pathname+':';
const name=prefix+'v5';
const url=p=>new URL(p,base).href;
const page=/^(?:(?:learn|brief|atlas|tear|kit|lab|calendar|sim|scan|capital|models|chains|tape|book|pocket|radar|stock|pulse|market)\/)?(?:index\.html)?$/;
const asset=/^(?:(?:learn|brief|atlas|tear|kit|lab|calendar|sim|scan|capital|models|chains|tape|book|pocket|radar|stock|pulse|market)\/)?[a-z][a-z0-9-]*\.(?:js|css|svg|png|webp)$/;
const data=/^(?:capital\/seed\.bin|tape\/seed\.json|data\/feed\.json|learn\/(?:history|names)\.json|kit\/(?:(?:issuers|quotes|sectors)\.json|traces\.bin)|lab\/(?:(?:oil|context|fed|earnings|universe)\.json|flows\.bin|data\/(?:index\.json|bars\d+\.bin))|market\/(?:seed|20\d\d)\.bin)$/;
function resource(u){
 if(!valid||u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return null;
 const path=u.pathname.slice(base.pathname.length);
 if(!page.test(path)&&!asset.test(path)&&!data.test(path)&&!['offline.html','manifest.webmanifest'].includes(path))return null;
 if(path==='sw.js'||u.username||u.password)return null;
 // Only public, versioned asset requests are eligible. Never retain a personal search URL.
 if(u.search&&(!/^\?v=\d{1,4}$/.test(u.search)||page.test(path)||path==='data/feed.json'))return null;
 return path;
}
function publicOK(res,path){
 if(!res.ok||res.status!==200||res.type!=='basic'||res.redirected||/no-store|private/i.test(res.headers.get('cache-control')||''))return false;
 if(resource(new URL(res.url))!==path)return false;
 const html=/text\/html/i.test(res.headers.get('content-type')||'');
 return (page.test(path)||path==='offline.html')===html;
}
const feed='data/feed.json';
async function persist(cache,key,res,path){
 if(!publicOK(res,path))return;
 if(path===feed){
  const doc=await res.clone().json();
  if(doc.version!==1||!Array.isArray(doc.items)||!doc.items.length||!Number.isFinite(Date.parse(doc.updated)))return;
  const old=await cache.match(key);
  if(old&&Date.parse((await old.json()).updated)>Date.parse(doc.updated))return;
 }
 await cache.put(key,res);
}
async function warm(cache,key){
 const path=resource(new URL(key));
 if(path===null)throw Error('Unsupported shell path');
 const options={credentials:'omit',cache:'no-cache',redirect:'error',referrerPolicy:'no-referrer'};
 let res;
 for(let attempt=0;attempt<2;attempt++){
  if(attempt)await new Promise(resolve=>setTimeout(resolve,800));
  res=await fetch(key,options).catch(()=>null);
  if(res&&publicOK(res,path))break;
 }
 if(!res||!publicOK(res,path))throw Error('Unavailable '+path);
 await persist(cache,key,res.clone(),path);
 return res;
}
self.addEventListener('install',event=>{
 if(!valid)return;
 event.waitUntil((async()=>{
  const cache=await caches.open(name);
  // Read actual script/style versions from the public pages, including the entire interactive course.
  const files=new Set(['manifest.webmanifest','desk-192.png','desk-512.png','learn/history.json?v=5','learn/names.json','kit/issuers.json','pwa.js?v=1'].map(url));
  const pages=['','learn/','market/','scan/','brief/','atlas/','tear/','stock/'];
  await Promise.all([warm(cache,url('offline.html')),...pages.map(async entry=>{
   const key=url(entry),doc=await warm(cache,key);
   for(const match of (await doc.text()).matchAll(/<(?:script|link|img)\b[^>]*?\b(?:href|src)=["']([^"']+)["']/gi)){
    const u=new URL(match[1],key);
    if(resource(u)!==null)files.add(u.href);
   }
  })]);
  const queue=Array.from(files);
  await Promise.all(Array.from({length:6},async()=>{
   while(queue.length)await warm(cache,queue.shift());
  }));
  // The news feed can be unavailable during deployment. Historical lessons must still work.
  const optional=[feed,'market/seed.bin','market/2023.bin','market/2024.bin','market/2025.bin','capital/seed.bin'];
  // Warm all public case groups together, independent of the user's choices.
  // Save-Data users still cache each archive once they open it.
  if(!self.navigator.connection?.saveData){
   try{
    const manifest=await warm(cache,url('lab/universe.json'));
    const sectors=Object.keys(await manifest.json());
    sectors.forEach((_,i)=>optional.push('lab/data/bars'+i+'.bin'));
   }catch{/* The market snapshot and price lessons work without the long archive. */}
  }
  await Promise.all(Array.from({length:4},async()=>{
   while(optional.length)await warm(cache,url(optional.shift())).catch(()=>{});
  }));
 })());
});
self.addEventListener('activate',event=>{
 if(!valid)return;
 event.waitUntil((async()=>{
  // Activation waits for the old worker's tabs to close. Leave unrelated projects and user storage alone.
  for(const key of await caches.keys()){
   if(key.startsWith(prefix)&&/^v\d+$/.test(key.slice(prefix.length))&&key!==name)await caches.delete(key);
  }
  await self.clients.claim();
 })());
});
async function notify(id){
 const c=id&&await self.clients.get(id);
 if(c)c.postMessage({type:'stockdesk-cache-used'});
}
async function offline(req,cache,id){
 const saved=cache&&await cache.match(req.url);
 if(saved){
  if(req.url===url(feed))await notify(id);
  return saved;
 }
 if(cache&&req.mode==='navigate'){
  const fallback=await cache.match(url('offline.html'));
  if(fallback)return fallback;
 }
 return Response.error();
}
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||req.headers.has('range')||req.headers.has('authorization')||req.cache==='only-if-cached'||req.cache==='no-store')return;
 const path=resource(new URL(req.url));
 if(path===null)return;
 // Network first, including news and market data. A cache failure never overrides a working response.
 const source=fetch(req,{cache:'no-cache'});
 const storage=caches.open(name).catch(()=>null);
 const response=(async()=>{
  try{
   const res=await source;
   if(res.status<500)return res;
   const saved=await (await storage)?.match(req.url);
   if(saved)await notify(event.clientId);
   return saved||res;
  }catch{return offline(req,await storage,event.clientId);}
 })();
 event.waitUntil(source.then(async res=>{
  const copy=res.clone();
  const cache=await storage;
  if(cache)await persist(cache,req.url.split('#')[0],copy,path);
 }).catch(()=>{}));
 event.respondWith(response);
});
self.addEventListener('notificationclick',event=>{
 if(!valid||!event.notification.tag.startsWith('stockdesk-close-'))return;
 event.notification.close();
 event.waitUntil((async()=>{
  const target=url('pocket/');
  for(const c of await self.clients.matchAll({type:'window',includeUncontrolled:true})){
   if(c.url===target)return c.focus();
  }
  return self.clients.openWindow(target);
 })());
});
