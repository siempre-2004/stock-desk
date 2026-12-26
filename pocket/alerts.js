// Only while viewing the daily digest or this page. No accounts, push tokens or remote alerts.
((root)=>{
 'use strict';
 const opt='stockdesk.close.notify.v1',sent='stockdesk.close.sent.v1';
 const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d;}catch{return d;}};
 const enabled=()=>get(opt,false)===true&&root.Notification?.permission==='granted';
 function inspect(m,watch,settings){
   if(!m?.names||!m?.quotes||!Array.isArray(watch))return [];
   const byName=new Map(Object.entries(m.names).map(([c,n])=>[n,c])),codes=new Set();
   for(const k of watch){
    const code=Object.hasOwn(m.names,k)?k:byName.get(k);
    if(code)codes.add(code);
   }
   return [...codes].map(code=>{
     const q=m.quotes[code],rule=settings?.rules?.[code]||{};
     const r={code,name:m.names[code],close:q?q[0]/100:null,day:q?.[1],traded:!!q};
     const count=['above','below','move'].filter(k=>Number(rule[k])>0).length;
     return {...r,count,hits:root.DeskMarket.hits(r,rule)};
   });
 }
 const rows=m=>inspect(m,get('stockdesk.feed.follow.v1',[]),get('stockdesk.market.v1',{}));
 let queued=Promise.resolve();
 function notify(m,list=rows(m)){
   const run=()=>deliver(m,list);
   if(!enabled())return Promise.resolve();
   queued=queued.then(()=>navigator.locks?.request?navigator.locks.request('stockdesk-close-notify',run):run()).catch(()=>{});
   return queued;
 }
 async function deliver(m,list){
   const matches=list.filter(r=>r.hits.length);
   if(!matches.length||!enabled()||document.hidden||!navigator.onLine||!navigator.serviceWorker)return;
   const age=Date.now()-Date.parse(m.day+'T15:00:00+08:00');
   if(!Number.isFinite(age)||age<0||age>72*3600000)return;
   try{
     const reg=await navigator.serviceWorker.getRegistration();
     if(!reg?.active||!reg.scope.endsWith('/stock-desk/')||!enabled()||document.hidden)return;
     const previous=get(sent,{});
     const prior=previous.date===m.day&&Array.isArray(previous.codes)?previous.codes:[];
     const codes=matches.map(r=>r.code).filter(c=>!prior.includes(c));
     if(!codes.length)return;
     await reg.showNotification('Stock Desk · 收盘提醒',{body:m.day+' 有 '+codes.length+' 只自选股满足设置条件，轻点查看。',tag:'stockdesk-close-'+m.day,icon:new URL('desk-192.png',reg.scope).href});
     localStorage.setItem(sent,JSON.stringify({date:m.day,codes:[...prior,...codes]}));
   }catch{/* Page alerts remain usable even if native notifications are unavailable. */}
 }
 function update(m){
   const list=rows(m),n=list.filter(r=>r.hits.length).length;
   const el=document.getElementById('bellCount');
   if(el){el.hidden=!n;el.textContent=n;el.parentElement.setAttribute('aria-label',n?'收盘提醒 '+n+' 只':'收盘提醒与设备');}
   notify(m,list);
 }
 root.DeskAlerts={rows,inspect,update,notify,enabled,opt};
})(globalThis);
