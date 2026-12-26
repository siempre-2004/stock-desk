// A daily cross-section, distinct from the historical OHLC and 20-day forward study.
((root)=>{
 'use strict';
 const valid=Number.isFinite;
 const rules=[
   ['all','全部异动','符合下方至少一项。不同条件可以重叠，每只股票在名单中仅出现一次。'],
   ['hot','高位急涨','近 5 个交易日累计上涨至少 8%，且距 20 日最高收盘价不超过 3%。'],
   ['draw','高位回落','最近 20 个收盘中，最高收盘相对更早的区间最低收盘曾涨至少 8%，此后至今下跌至少 10%。'],
   ['drop','单日大跌','当天收盘跌幅达到 5% 或以上。'],
   ['gain','单日大涨','当天收盘涨幅达到 5% 或以上。'],
   ['lead','强于同行','当日涨跌幅比同业其他股票的等权平均高至少 5 个百分点，至少有 5 只同业。'],
   ['lag','弱于同行','当日涨跌幅比同业其他股票的等权平均低至少 5 个百分点，至少有 5 只同业。'],
   ['high','收盘新高','今天的收盘价严格高于此前 19 个交易日的全部收盘参考价。'],
   ['low','收盘新低','今天的收盘价严格低于此前 19 个交易日的全部收盘参考价。'],
   ['any','有成交','纳入所有收盘已核对且当日有成交的股票，便于查阅未满足任何条件的个股。']
 ];
 const percent=(a,b)=>(a-b)*100/b;
 function analyze(r,sum,n){
   const tags=[],t=r.trace.slice(-20);
   const full=t.length===20&&t.every(x=>Number.isSafeInteger(x)&&x>0);
   const end=t.at(-1),peak=full?Math.max(...t):null;
   const top=full?t.indexOf(peak):-1;
   const bottom=top>0?Math.min(...t.slice(0,top)):null;
   const draw=full?percent(end,peak):null;
   const surge=bottom?percent(peak,bottom):null;
   const others=n>=6&&valid(r.day)?(sum-r.day)/(n-1):null;
   const gap=valid(others)?r.day-others:null;
   if(full&&end*100>=t[14]*108&&end*100>=peak*97)tags.push('hot');
   if(full&&bottom&&peak*100>=bottom*108&&end*100<=peak*90)tags.push('draw');
   if(r.day<=-5)tags.push('drop');
   if(r.day>=5)tags.push('gain');
   if(valid(gap)&&gap>=5-1e-9)tags.push('lead');
   if(valid(gap)&&gap<=-5+1e-9)tags.push('lag');
   if(full&&end>Math.max(...t.slice(0,-1)))tags.push('high');
   if(full&&end<Math.min(...t.slice(0,-1)))tags.push('low');
   return {...r,full,top,peak,surge,draw,gap,others,peerCount:n-1,tags};
 }
 function compute(db,onlyCodes){
   const list=[],codes=new Map();
   for(const g of db.groups){
     const quotes=g.trades.filter(r=>valid(r.day)&&valid(r.close)&&r.close>0);
     const n=quotes.length,sum=quotes.reduce((s,r)=>s+r.day,0);
     for(const r of quotes){
       if(onlyCodes&&!onlyCodes.has(r.code))continue;
       const x=analyze(r,sum,n);
       codes.set(x.code,x);list.push(x);
     }
   }
   return {list,codes};
 }
 function tally(rows){
   const count=Object.fromEntries(rules.map(([id])=>[id,0]));
   for(const r of rows){count.any++;if(r.tags.length)count.all++;for(const key of r.tags)count[key]++;}
   return count;
 }
 const matches=(r,key)=>key==='any'||(key==='all'?r.tags.length>0:r.tags.includes(key));
 function order(rows,key){
   const value=r=>key==='day'?r.day:key==='drop'?-r.day:key==='draw'?valid(r.draw)?-r.draw:null:key==='gap'?valid(r.gap)?Math.abs(r.gap):null:key==='week'?r.week:key==='amount'?r.amount:Math.abs(r.day);
   return [...rows].sort((a,b)=>{
     const x=value(a),y=value(b);
     return (valid(x)&&valid(y)?y-x:Number(valid(y))-Number(valid(x)))||b.amount-a.amount||a.code.localeCompare(b.code);
   });
 }
 root.DeskScan={rules,compute,analyze,tally,matches,order};
})(globalThis);
