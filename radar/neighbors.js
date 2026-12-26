// Point-in-time nearest cases. Use complete prior calendar years only.
// K and units are fixed. Outcomes have no role in ranking.
((root)=>{
 'use strict';
 const C=root.Chase;
 const k=20;
 function features(db,s,x,dates){
  const t=dates.get(x.date),peers=[];
  for(const p of db.stocks){
   if(p===s||p.sector!==s.sector)continue;
   const i=p.lookup.get(x.date);
   if(i==null||i<5||p.rows[i-5][0]!==db.days[t-5]||p.rows.slice(i-5,i+1).some(r=>r[6]))continue;
   peers.push(C.pct(p.rows[i][4],p.rows[i-5][4]));
  }
  const peer=peers.length>=3?C.avg(peers):null;
  const factors=peer===null?null:[x.move/10,x.gap/3,Math.log2(x.volume),peer/5];
  return {...x,code:s.code,sector:s.sector,name:s.name,year:x.date.slice(0,4),peer,count:peers.length,factors};
 }
 function distance(a,b){
  return a.factors.reduce((s,x,i)=>s+(x-b.factors[i])**2,0);
 }
 function compare(items,point){
  if(!point.factors)return null;
  const start=point.year+'-01-01';
  const prior=items.filter(x=>x.factors&&x.end<start);
  if(prior.length<k)return null;
  const nearest=prior.map(x=>({x,d:distance(x,point)}))
   .sort((a,b)=>a.d-b.d||a.x.date.localeCompare(b.x.date)||a.x.code.localeCompare(b.x.code))
   .slice(0,k).map(o=>o.x);
  const rate=C.stats(nearest),base=C.stats(prior);
  return {nearest,rate,base};
 }
 function scores(cases){
  const loss=f=>C.avg(cases.map(x=>(x[f]-x.y)**2));
  return {n:cases.length,hits:cases.filter(x=>x.y).length,model:loss('model'),base:loss('base')};
 }
 function study(db){
  const dates=new Map(db.days.map((d,i)=>[d,i])),records=[],byCode=new Map();
  for(const s of db.stocks){
   const {list}=C.collect(s,db.days,dates);
   const rows=list.map(x=>features(db,s,x,dates));
   byCode.set(s.code,rows);records.push(...rows);
  }
  // Include the March peak requested for practice without double counting it
  // in either the historical neighbor pool or the annual validation.
  const stock=db.stocks.find(s=>s.code==='000665');
  const i=stock?.lookup.get('2025-03-13');
  if(i!=null){
   const x=C.trigger(stock.rows,i);
   if(x?.hit&&!C.reason(stock.rows,i,db.days,dates.get(x.date))&&!byCode.get(stock.code).some(r=>r.date===x.date)){
    const extra=features(db,stock,{...x,...C.path(stock.rows,i),extra:true},dates);
    byCode.get(stock.code).push(extra);
   }
  }
  for(const rows of byCode.values())rows.sort((a,b)=>b.date.localeCompare(a.date));
  const valid=[];
  for(const r of records){
   if(r.year<'2024')continue;
   const m=compare(records,r);
   if(m)valid.push({code:r.code,date:r.date,year:r.year,y:+!!r.first,model:m.rate.rate,base:m.base.rate});
  }
  return {byCode,records,valid};
 }
 function context(papers,date){
  return papers.filter(p=>p.date<date&&Date.parse(date)-Date.parse(p.date)<=60*86400000)
   .sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3);
 }
 root.Radar={features,compare,study,context,scores,distance,k};
})(globalThis);
