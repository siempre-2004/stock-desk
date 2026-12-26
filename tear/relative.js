// The membership of each average stays fixed across the entire selection.
((root)=>{
 'use strict';
 const spans=[1,5,10,15,19],good=Number.isFinite;
 function series(r,n,count){
  if(!r.traded||!(r.close>0)||!good(r.close))return null;
  if(n===1)return good(r.day)?[0,r.day]:null;
  const t=r.trace;
  if(t?.length!==count||t.at(-1)!==Math.round(100*r.close))return null;
  const a=t.slice(-n-1);
  if(a.length!==n+1||!a.every(v=>good(v)&&v>0))return null;
  return a.map(v=>100*(v/a[0]-1));
 }
 function average(rows){
  if(!rows.length)return null;
  return rows[0].path.map((_,i)=>rows.reduce((sum,row)=>sum+row.path[i],0)/rows.length);
 }
 function create(db,dates){
  const cache=new Map();
  function sample(n){
   if(cache.has(n))return cache.get(n);
   const days=dates.slice(-n-1),groups=new Map(),valid=[];
   if(days.length===n+1&&days.at(-1)===db.day&&days.every((d,i)=>!i||d>days[i-1])){
    for(const r of db.traded){
     const path=series(r,n,dates.length);
     if(!path)continue;
     const item={r,path,value:path[n]};
     if(!groups.has(r.sector))groups.set(r.sector,[]);
     groups.get(r.sector).push(item);valid.push(item);
    }
   }
   const batch={days,groups,market:average(valid),total:valid.length};
   cache.set(n,batch);return batch;
  }
  return (r,n)=>{
   if(!spans.includes(n))throw RangeError('不支持的交易日区间');
   const {days,groups,market,total}=sample(n);
   const sector=groups.get(r.sector)||[];
   const own=sector.find(v=>v.r.code===r.code)?.path||null;
   const others=sector.filter(v=>v.r.code!==r.code).sort((a,b)=>b.value-a.value||a.r.code.localeCompare(b.r.code));
   const peers=others.length>=3?average(others):null;
   const gaps=own&&peers?own.map((v,i)=>v-peers[i]):null;
   const rank=gaps?1+others.filter(v=>v.value-own[n]>1e-10).length:null;
   let shift=null;
   if(gaps&&n>1){
    for(let i=1;i<=n;i++){
     const delta=gaps[i]-gaps[i-1];
     if(Math.abs(delta)>=.005&&(!shift||Math.abs(delta)>Math.abs(shift.delta)))shift={i,delta};
    }
   }
   return {n,days,own,market,total,others,peers,rank,gaps,shift};
  };
 }
 root.DeskRelative={spans,create};
})(globalThis);
