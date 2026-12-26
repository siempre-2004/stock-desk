// The frozen seed is a fallback only. The scheduled data/feed.json takes precedence.
window.readMarket=(()=>{
 const own=new URL('.',document.currentScript.src);
 let seed;
 return async function(feed){
   const m=feed?.market;
   if(m&&/^\d{4}-\d{2}-\d{2}$/.test(m.day)&&m.days?.at(-1)===m.day&&m.groups&&m.names&&m.quotes&&m.traces&&m.missing)return m;
   seed??=window.readDeskArchive(new URL('seed.bin',own),true).catch(e=>{seed=null;throw e;});
   return seed;
 };
})();
