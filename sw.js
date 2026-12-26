'use strict';
// Each deployment path has a private cache namespace, including when testing on localhost.
const base=new URL(self.registration.scope);
const local=['localhost','127.0.0.1','[::1]'].includes(base.hostname);
const valid=base.pathname==='/stock-desk/'||(local&&base.pathname==='/');
const prefix='stock-desk-public:'+base.pathname+':';
const name=prefix+'v6';
const url=p=>new URL(p,base).href;
const page=/^(?:(?:lite|learn|brief|atlas|tear|kit|lab|calendar|sim|scan|capital|models|chains|tape|book|pocket|radar|stock|pulse|market)\/)?(?:index\.html)?$/;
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
const feedKey=url(feed);
const grace=600;
async function batch(response){
 if(!response?.ok||response.status!==200)return null;
 try{
  // Wait for the body, not just headers. A stalled JSON download must not
  // hold a cached reader hostage, and an incomplete result must not replace it.
  const doc=await response.clone().json();
  if(doc?.version!==1||!Array.isArray(doc.items)||!doc.items.length||!Number.isFinite(Date.parse(doc.updated)))return null;
  if(!['news','notice','world','policy'].every(k=>Array.isArray(doc.status?.[k]?.sources)))return null;
  return {response,updated:doc.updated,marketDay:doc.market?.day||'',indexDay:doc.indices?.days?.at(-1)||''};
 }catch{return null;}
}
function older(a,b){
 return Date.parse(a.updated)<Date.parse(b.updated)||a.marketDay<b.marketDay||a.indexDay<b.indexDay;
}
async function readBatch(cache){
 try{return await batch(await cache?.match(feedKey));}catch{return null;}
}
async function persist(cache,key,res,path){
 if(!publicOK(res,path))return;
 if(path===feed){
  const [incoming,saved]=await Promise.all([batch(res),readBatch(cache)]);
  if(!incoming||saved&&older(incoming,saved))return;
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
  const files=new Set(['bund-mobile.webp','bund.webp','manifest.webmanifest','desk-192.png','desk-512.png','learn/history.json?v=5','learn/names.json','kit/issuers.json','pwa.js?v=1'].map(url));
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
  // The old worker may have fetched a newer close while this one waited for
  // its tabs to close. Carry that forward, but never copy old HTML or assets.
  const cache=await caches.open(name);
  for(const key of await caches.keys()){
   if(!key.startsWith(prefix)||!/^v\d+$/.test(key.slice(prefix.length))||key===name)continue;
   const old=await caches.open(key),saved=await old.match(feedKey);
   if(saved)await persist(cache,feedKey,saved,feed).catch(()=>{});
   await caches.delete(key);
  }
  await self.clients.claim();
 })());
});
async function notify(id,type,item,extra){
 try{
  const c=id&&await self.clients.get(id);
  if(c)c.postMessage({type,updated:item.updated,marketDay:item.marketDay,...extra});
 }catch{/* The tab may already have closed. */}
}
// A single public feed request can serve several tabs. Keep the job alive
// through the cache write so a slower, older response cannot win the race.
let flight;
function refresh(){
 if(flight)return flight;
 const storage=caches.open(name).catch(()=>null);
 const saved=storage.then(readBatch);
 const abort=new AbortController();
 const timer=setTimeout(()=>abort.abort(),20000);
 const headers=fetch(feedKey,{credentials:'omit',cache:'no-cache',redirect:'error',referrerPolicy:'no-referrer',signal:abort.signal}).catch(()=>null);
 const network=headers.then(batch).finally(()=>clearTimeout(timer));
 const latest=Promise.all([network,saved,storage]).then(async([fresh,previous,cache])=>{
  if(!fresh)return {item:previous,reason:'offline'};
  if(previous&&older(fresh,previous))return {item:previous,reason:'older'};
  const tag=fresh.response.headers.get('etag');
  if(previous&&tag&&tag===previous.response.headers.get('etag')&&fresh.updated===previous.updated){
   return {item:fresh,stored:true};
  }
  let stored=false;
  if(cache&&publicOK(fresh.response,feed)){
   try{
    await cache.put(feedKey,fresh.response.clone());
    stored=true;
   }catch{/* Storage full. Keep the network result. */}
  }
  return {item:fresh,stored};
 }).finally(()=>{flight=null;});
 flight={saved,headers,latest};
 return flight;
}
async function issue(id){
 const {saved,headers,latest}=refresh();
 let timer;
 const impatient=new Promise(resolve=>{timer=setTimeout(()=>resolve(null),grace);});
 const previous=await saved;
 // With no fallback, the page can start reading the first records as soon as
 // headers arrive. A separate branch checks the complete response before saving.
 if(!previous){
  clearTimeout(timer);
  const raw=await headers;
  return {response:raw?raw.clone():Response.error(),background:latest};
 }
 const result=await Promise.race([latest,impatient]);
 clearTimeout(timer);
 if(result&&!result.reason)return {response:result.item.response.clone()};
 const reason=result?.reason||'slow';
 const background=(async()=>{
  await notify(id,'stockdesk-cache-used',previous,{reason});
  if(reason!=='slow')return;
  const done=await latest;
  if(done.stored)await notify(id,'stockdesk-feed-ready',done.item,{newer:older(previous,done.item)});
 })();
 return {response:previous.response.clone(),background};
}
// A release pins HTML and its corresponding scripts/styles together. Browser
// service-worker update checks install the next release in a separate cache.
// Public, dated archives are fixed fixtures. Only the feed is mutable.
async function shell(req,path){
 const cache=await caches.open(name).catch(()=>null);
 const key=page.test(path)?url(path.replace(/index\.html$/,'')):req.url.split('#')[0];
 const saved=await cache?.match(key).catch(()=>null);
 if(saved)return {response:saved};
 try{
  const response=await fetch(req,{cache:'no-cache'});
  const background=cache&&persist(cache,key,response.clone(),path).catch(()=>{});
  return {response,background};
 }catch{
  if(cache&&req.mode==='navigate'){
   const fallback=await cache.match(url('offline.html'));
   if(fallback)return {response:fallback};
  }
  return {response:Response.error()};
 }
}
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||req.headers.has('range')||req.headers.has('authorization')||req.cache==='only-if-cached'||req.cache==='no-store')return;
 const path=resource(new URL(req.url));
 if(path===null)return;
 const job=path===feed?issue(event.clientId):shell(req,path);
 event.respondWith(job.then(r=>r.response));
 event.waitUntil(job.then(r=>r.background).catch(()=>{}));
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
