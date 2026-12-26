// Only the public feed refreshes externally. Keep archive files inside the application.
(()=>{
  const root=new URL('.',document.currentScript.src),local=new URL('data/feed.json',root);
  const remote='https://siempre-2004.github.io/stock-desk/data/feed.json';
  const fetchLocal=window.fetch.bind(window);
  window.fetch=async (input,opts={})=>{
    const url=new URL(input instanceof Request?input.url:input,location.href);
    if(url.href!==local.href||(opts.method||'GET')!=='GET')return fetchLocal(input,opts);
    // The digest validates the opening line and controls its own read timeout.
    if(new Headers(opts.headers).get('Range')==='bytes=0-32767'){
      try{
        const res=await fetchLocal(remote,{headers:{Range:'bytes=0-32767'},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:opts.signal});
        if(res.ok&&res.url===remote)return res;
      }catch{/* The bundled snapshot is also readable without byte ranges. */}
      return fetchLocal(input,{signal:opts.signal});
    }
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),9500);
    try{
      const res=await fetchLocal(remote,{cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal});
      if(res.ok&&res.url===remote){
        const data=await res.clone().json();
        if(data.version===1&&Array.isArray(data.items)&&data.items.length&&Number.isFinite(Date.parse(data.updated)))return res;
      }
    }catch{/* Read the dated on-device snapshot when offline. */}
    finally{clearTimeout(timer);}
    return fetchLocal(input,opts);
  };
})();
// Some native asset handlers resolve directory requests to the root HTML.
// Keep hashes and query strings when opening a section's actual index file.
document.addEventListener('click',event=>{
  const a=event.target.closest?.('a[href]');
  if(!a||a.hasAttribute('download')||a.getAttribute('href').startsWith('#'))return;
  const url=new URL(a.href,location.href);
  if(url.protocol===location.protocol&&url.host===location.host&&url.pathname.endsWith('/')){
    url.pathname+='index.html';
    a.href=url.href;
  }
},true);
