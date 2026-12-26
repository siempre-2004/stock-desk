// Fixed-universe peer comparisons for a single, dated close. No interpolated prices.
((target)=>{
 'use strict';
 const good=Number.isFinite;
 const avg=a=>a.length?a.reduce((t,x)=>t+x,0)/a.length:null;
 const years=[2023,2024,2025];
 function lookup(all,issuers,key){
  const q=key.trim().toLowerCase();
  if(!q)return [];
  const exact=[],prefix=[],other=[];
  for(const r of all){
   const tags=[r.code,r.name.toLowerCase(),issuers[r.code]?.[1]||''];
   if(tags.includes(q))exact.push(r);
   else if(tags.some(s=>s.startsWith(q)))prefix.push(r);
   else if(tags.some(s=>s.includes(q))||r.sector.includes(q))other.push(r);
  }
  return [...exact,...prefix,...other].slice(0,7);
 }
 function compare(r,group,days){
  const peers=group.trades.filter(p=>p.code!==r.code);
  const ranked=peers.filter(p=>p.cap>0).sort((a,b)=>r.cap>0?
   Math.abs(a.cap-r.cap)-Math.abs(b.cap-r.cap):b.cap-a.cap);
  const day=peers.map(p=>p.day).filter(good),week=peers.map(p=>p.week).filter(good);
  const sample={day:avg(day),nDay:day.length,week:avg(week),nWeek:week.length,near:ranked.slice(0,3)};
  if(!r.traded||r.trace.length!==days.length||!days.length||r.trace.at(-1)!==Math.round(r.close*100))return sample;
  const ok=v=>good(v)&&v>0;
  const start=r.trace.findLastIndex(v=>!ok(v))+1;
  if(days.length-start<2)return sample;
  const rebase=values=>values.slice(start).map(v=>100*(v/values[start]-1));
  const lines=peers.filter(p=>p.trace.length===days.length&&p.trace.slice(start).every(ok)).map(p=>rebase(p.trace));
  const own=rebase(r.trace),index=own.map((_,i)=>avg(lines.map(t=>t[i])));
  sample.chart={days:days.slice(start),own,index,n:lines.length};
  return sample;
 }
 // Financial amounts in the archive are rounded to CNY 10k. Ratio changes use percentage points.
 function accounts(code,archives){
  const rows=years.map(y=>archives[y]?.[code]);
  return [0,1,2,3,4,6].map(i=>{
   const values=rows.map(r=>good(r?.[i])?r[i]:null);
   const [,a,b]=values;
   return {i,values,change:good(a)&&good(b)?b-a:null};
  });
 }
 function capital(code,batch){
  const m=batch?.margin?.[code];
  const result={marginDay:batch?.marginDay,days:batch?.days};
  if(m?.slice(0,5).length===5&&m.slice(0,5).every(good)){
   result.margin={net:m[0]-m[1],balance:m[2],shortValue:m[4],five:m[7]};
  }
  const blocks=batch?.blocks?.filter(r=>r[1]===code&&good(r[2])&&good(r[4]))||[];
  if(blocks.length){
   result.block={count:blocks.reduce((s,r)=>s+r[2],0),amount:blocks.reduce((s,r)=>s+r[4],0)};
  }
  return result;
 }
 function stories(code,feed){
  const unique=new Map();
  for(const x of [...(feed.items||[]),...(feed.companyItems||[])]){
   if(x.code!==code||!['notice','news'].includes(x.kind)||!x.title||!/^\d{4}-\d\d-\d\d$/.test(x.date))continue;
   let url;
   try{url=new URL(x.url);}catch{continue;}
   if(url.protocol!=='https:'||url.username||url.password)continue;
   unique.set(url.origin+url.pathname,x);
  }
  const hits=[...unique.values()].sort((a,b)=>b.date.localeCompare(a.date));
  return {notice:hits.filter(x=>x.kind==='notice'),news:hits.filter(x=>x.kind==='news')};
 }
 target.DeskTear={lookup,compare,accounts,capital,stories,years};
})(globalThis);
