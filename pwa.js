(()=>{
'use strict';
const root=new URL('.',document.currentScript.src);
const native=()=>Boolean(window.Capacitor?.isNativePlatform?.())||['android','ios'].includes(window.Capacitor?.getPlatform?.())||['capacitor:','ionic:'].includes(location.protocol);
const local=['localhost','127.0.0.1','[::1]'].includes(root.hostname);
const allowed=root.origin===location.origin&&(root.pathname==='/stock-desk/'||local&&root.pathname==='/');
const url=p=>new URL(p,root).href;
const installed=()=>window.navigator.standalone||matchMedia('(display-mode: standalone)').matches;
const elem=(tag,text='')=>{const d=document.createElement(tag);d.textContent=text;return d;};
let prompt=null,stamp=0,problem=false,retryTimer;
const notice=elem('div'),status=elem('span'),retry=elem('button','刷新');
notice.id='offlineDesk';notice.hidden=true;notice.setAttribute('role','status');
notice.style.cssText='background:#fff1cd;color:#634300;background:light-dark(#fff1cd,#403019);color:light-dark(#634300,#ffdc90);font:500 12px/1.5 -apple-system,BlinkMacSystemFont,sans-serif;text-align:center;padding:2px 8px;position:relative;z-index:99';
retry.type='button';retry.style.cssText='font-size:13px;color:inherit;margin-left:9px;text-decoration:underline;min-height:28px;padding:0 4px';
retry.onclick=()=>location.reload();notice.append(status,retry);
function show(msg){
 if(!notice.isConnected)(document.querySelector('body > header')||document.body).prepend(notice);
 status.textContent=msg;notice.hidden=false;
}
async function dates(){
 try{
  const prefix='stock-desk-public:'+root.pathname+':';
  const cacheName=(await caches.keys()).find(k=>k.startsWith(prefix)&&/^v\d+$/.test(k.slice(prefix.length)));
  if(!cacheName)return '';
  const cache=await caches.open(cacheName);
  const latest=await (await cache.match(url('data/feed.json')))?.json();
  let date=latest?.market?.day;
  if(!date&&window.DecompressionStream){
   const saved=await cache.match(url('market/seed.bin'));
   if(saved){
    const bytes=new Uint8Array(await saved.arrayBuffer());
    const plain=bytes[0]===123?new Response(bytes):new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')));
    date=(await plain.json()).day;
   }
  }
  if(/^\d{4}-\d{2}-\d{2}$/.test(date))return ' · 市场收盘 '+date;
  if(typeof latest?.updated==='string')return ' · 速览 '+latest.updated.slice(0,10);
 }catch{}
 return '';
}
async function stale(info={}){
 const token=++stamp;
 problem=true;
 const note=info.reason==='slow'?'网络较慢，暂时显示缓存':info.reason==='older'?'返回的数据较旧，已保留本机较新版本':navigator.onLine?'网络异常，缓存可能过期':'离线，缓存可能过期';
 show(note);
 const date=/^\d{4}-\d{2}-\d{2}$/.test(info.marketDay)?' · 市场收盘 '+info.marketDay:await dates();
 if(token===stamp)show(note+(date||' · 请核对页面日期'));
}
async function reconnect(){
 if(!problem||!navigator.onLine)return;
 const token=++stamp;
 show('已联网，当前页面仍显示旧数据');
 try{
  const response=await fetch(url('data/feed.json'),{cache:'no-cache',credentials:'omit'});
  if(!response.ok||!(await response.json()).items?.length)throw Error();
  if(token===stamp){problem=false;show('已重新获取速览，刷新后查看最新数据');}
 }catch{if(token===stamp)stale();}
}
function installTips(){
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const android=/Android/i.test(navigator.userAgent);
 const panel=elem('dialog'),head=elem('h2',installed()?'离线使用':'添加到主屏幕');
 panel.id='deskHow';panel.setAttribute('aria-labelledby','deskHowTitle');head.id='deskHowTitle';
 panel.style.cssText='width:min(88%,390px);height:fit-content;min-height:0;max-height:85vh;position:fixed;inset:0;margin:auto;background:var(--card,#fff);color:var(--ink,#17171b);border:1px solid var(--line,#999);border-radius:22px;padding:22px;text-align:left;box-shadow:0 22px 100px #0005';
 const hint=(msg)=>{
  const p=elem('p',msg);
  p.style.cssText='margin:12px 0 0;font-size:15px;line-height:1.65;color:inherit';
  panel.append(p);
 };
 panel.append(head);
 if(!installed()){
  if(ios)hint('用 Safari 打开本站，轻点「共享」，再选「添加到主屏幕」。如果出现「作为网页 App 打开」，请保持开启并轻点「添加」。');
  else if(android)hint('用 Chrome 打开本站，点右上角的菜单，选择「添加到主屏幕」或「安装应用」。');
  else hint('电脑上可以用 Chrome 或 Edge 打开本站，在地址栏或浏览器菜单里选择安装。iPhone 请在 Safari 的共享菜单里选择「添加到主屏幕」。');
 }
 hint(navigator.serviceWorker?.controller?'新手学堂已准备好离线使用。新闻和行情以最近成功保存的版本为准，请核对数据日期。':'首次离线使用前，请联网访问新手学堂。若浏览器限制本机存储，离线功能可能不可用。');
 hint('自选和笔记保存在当前浏览器。添加到主屏幕后可能使用独立存储，换设备前请先备份。');
 const close=elem('button','知道了');close.type='button';close.style.cssText='font-size:16px;font-weight:550;min-height:44px;margin:14px 0 -5px;color:var(--brand,#1267d3)';
 close.onclick=()=>panel.close();panel.onclose=()=>panel.remove();panel.append(close);
 document.body.append(panel);panel.showModal();
}
window.addEventListener('beforeinstallprompt',e=>{
 if(document.getElementById('installDesk')){e.preventDefault();prompt=e;}
});
function boot(){
 const button=document.getElementById('installDesk');
 if(native()||!allowed){if(button)button.hidden=true;return;}
 if(button){
  if(installed())button.textContent='离线使用';
  window.addEventListener('appinstalled',()=>{button.textContent='已安装到主屏幕';prompt=null;});
  button.onclick=async()=>{
   if(!prompt)return installTips();
   const saved=prompt;prompt=null;
   try{await saved.prompt();await saved.userChoice;}catch{installTips();}
  };
 }
 if(!navigator.onLine)stale();
 window.addEventListener('offline',stale);
 window.addEventListener('online',()=>{
  // The browser's online signal can precede network recovery in the worker.
  clearTimeout(retryTimer);
  retryTimer=setTimeout(async()=>{
   await reconnect();
   if(problem&&navigator.onLine)retryTimer=setTimeout(reconnect,2500);
  },500);
 });
 window.addEventListener('pageshow',()=>{if(!navigator.onLine)stale();});
 if('serviceWorker' in navigator&&window.isSecureContext){
  navigator.serviceWorker.addEventListener('message',e=>{
   const d=e.data;
   if(d?.type==='stockdesk-cache-used')stale(d);
   if(d?.type==='stockdesk-feed-ready'&&navigator.onLine){
    ++stamp;problem=false;
    if(d.newer)show('已收到更新，刷新后查看最新快照');
    else notice.hidden=true;
   }
  });
  // Installing the offline pages must not compete with the initial market
  // request. Reuse a registered worker normally during subsequent visits.
  const register=()=>navigator.serviceWorker.register(url('sw.js'),{scope:root.href,updateViaCache:'none'}).catch(()=>{});
  if(window.deskFirstDone&&!navigator.serviceWorker.controller)window.deskFirstDone.then(register,register);
  else register();
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
else boot();
})();
