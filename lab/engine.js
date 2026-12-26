// All five forecasts share the exact same stock, close and horizon.
// Inputs: an annotated calendar event, and information through the anchor close.
// Realized prices are only used to check the outcome, never to select its sign.
((root)=>{
 'use strict';
 const methods=['combo','price','news','up','down'];
 function after(days,date){
  let low=0,high=days.length;
  while(low<high){
   const m=(low+high)>>1;
   if(days[m]<=date)low=m+1;else high=m;
  }
  return low;
 }
 function news(event,sector){
  if(event.group==='fed')return event.signal;
  if(event.group!=='oil')return 0;
  if(sector==='油气与油服')return event.signal;
  if(sector==='航空运输')return -event.signal;
  return 0;
 }
 function forecast(rows,i,signal){
  if(i<19||!rows[i])return null;
  const cl=rows[i][4],prior=rows[i-5][4];
  let sum=0;for(let j=i-19;j<=i;j++)sum+=rows[j][4];
  const price=Math.sign(cl-prior),ma=Math.sign(cl*20-sum);
  return {prior,avg:sum/20,price,ma,news:signal,combo:price&&signal?(Math.sign(price+ma+signal)||price):0,up:1,down:-1};
 }
 function prepare(meta,groups,stories){
  const map=new Map(meta.days.map((d,i)=>[d,i]));
  const papers=stories.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.group.localeCompare(b.group))
    .map(e=>({...e,id:e.group+'-'+e.date,anchor:after(meta.days,e.date)}));
  const stocks=Object.entries(meta.stocks).map(([code,m])=>{
   const rows=groups[code],lookup=new Map();
   if(!rows||rows.length!==m.count)throw Error(code+' 缺少日线');
   rows.forEach((r,i)=>{
    if(!map.has(r[0])||r[0]<=rows[i-1]?.[0]||r.slice(1,6).some(x=>!Number.isSafeInteger(x)||x<=0))throw Error(code+' 日线校验失败');
    lookup.set(r[0],i);
   });
   return {...m,code,rows,lookup};
  });
  return {stocks,days:meta.days,papers};
 }
 function observe(db,stock,e,n,last=-Infinity){
  const {days}=db,{rows,lookup}=stock,baseDay=days[e.anchor],end=days[e.anchor+n];
  const i=lookup.get(baseDay),j=lookup.get(end),signal=news(e,stock.sector);
  const row={code:stock.code,sector:stock.sector,e,baseDay,end,i,j,signal};
  if(i!=null){
   row.base=rows[i][4];
   if(j!=null){
    row.close=rows[j][4];row.actual=Math.sign(row.close-row.base);
    row.change=100*(row.close-row.base)/row.base;
   }
  }
  const skip=reason=>({...row,reason});
  if(!baseDay||!end)return skip('后续未满');
  if(i==null||i<19||j==null||rows[i-19][0]!==days[e.anchor-19]||j!==i+n)return skip('停牌或缺日线');
  if(rows.slice(i-19,j+1).some(r=>r[6]))return skip('跨除权息');
  if(!signal)return skip('只作对照');
  const model=forecast(rows,i,signal);
  if(!model.price)return skip('前 5 日持平');
  if(e.anchor-last<n)return skip('区间重叠');
  return {...row,...model,reason:''};
 }
 function run(db,n=5){
  if(![1,5,20].includes(n))throw Error('Invalid horizon');
  const records=[];
  for(const st of db.stocks){
   let last=-Infinity;
   for(const e of db.papers){
    const r=observe(db,st,e,n,last);
    records.push(r);if(!r.reason)last=e.anchor;
   }
  }
  return records;
 }
 const mean=a=>a.length?a.reduce((a,b)=>a+b,0)/a.length:null;
 function summarize(rows,weighted=false){
  const buckets=new Map(),excluded={};
  let count=0,changed=0,improved=0,worsened=0,flat=0;
  for(const r of rows){
   if(!r.signal)continue;
   if(r.reason){excluded[r.reason]=(excluded[r.reason]||0)+1;continue;}
   if(!buckets.has(r.e.id))buckets.set(r.e.id,[]);
   buckets.get(r.e.id).push(r);count++;
   if(!r.actual)flat++;
   if(r.combo!==r.price){changed++;if(r.combo===r.actual)improved++;if(r.price===r.actual)worsened++;}
  }
  const values={},byEvent=[...buckets.values()];
  for(const k of methods){
   let hits=0;
   const fractions=byEvent.map(list=>{
    const matched=list.filter(r=>r[k]===r.actual).length;
    hits+=matched;return matched/list.length;
   });
   values[k]={hits,raw:count?hits/count:null,rate:weighted?mean(fractions):(count?hits/count:null)};
  }
  return {count,events:buckets.size,changed,improved,worsened,flat,excluded,values};
 }
 // Drop each event as a whole, with the original cohort held fixed.
 function sensitivity(rows,weighted=false){
  const valid=rows.filter(r=>r.signal&&!r.reason);
  const events=new Map(valid.map(r=>[r.e.id,r]));
  if(events.size<2)return [];
  return Array.from(events,([id,item])=>{
   const other=summarize(valid.filter(r=>r.e.id!==id),weighted);
   return {item,gap:100*(other.values.combo.rate-other.values.price.rate)};
  }).sort((a,b)=>a.gap-b.gap);
 }
 // Separate historical simulation of the existing 20-close breakout rule.
 function continuous(db,n=5){
  const out=[];
  for(const st of db.stocks){
   const rows=st.rows;
   for(let i=20;i+n<rows.length;i++){
    if(rows[i][0]<'2021-01-01')continue;
    const base=rows[i][4],window=rows.slice(i-20,i),cl=window.map(r=>r[4]);
    const dir=base>Math.max(...cl)?1:base<Math.min(...cl)?-1:0;
    if(!dir)continue;
    const anchor=after(db.days,rows[i][0])-1;
    if(rows[i-20][0]!==db.days[anchor-20]||rows[i+n][0]!==db.days[anchor+n]||rows.slice(i-20,i+n+1).some(r=>r[6]))continue;
    const close=rows[i+n][4];
    out.push({code:st.code,sector:st.sector,i,date:rows[i][0],end:rows[i+n][0],dir,base,close,hit:Math.sign(close-base)===dir});
    i+=n-1;
   }
  }
  return out;
 }
 root.LabEngine={prepare,observe,forecast,news,run,methods,summarize,continuous,sensitivity};
})(globalThis);
