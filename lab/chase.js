// Price and volume use integer fen and shares. Dates follow the common A-share calendar.
((root)=>{
 'use strict';
 const pct=(p,b)=>100*(p-b)/b;
 const avg=a=>a.length?a.reduce((a,b)=>a+b,0)/a.length:null;
 function trigger(rows,i){
  if(i<19||!rows[i])return null;
  const [date,,,,base,v]=rows[i],prior=rows[i-5][4];
  let high=0,sum=0;
  for(let j=i-19;j<=i;j++){
   high=Math.max(high,rows[j][2]);
   if(j>=i-5&&j<i)sum+=rows[j][5];
  }
  const hit=base*100>=108*prior&&base*100>=97*high;
  return {date,i,base,high,hit,move:pct(base,prior),gap:pct(base,high),volume:v*5/sum,loud:v*10>=3*sum};
 }
 function path(rows,i){
  if(!rows[i+20])return null;
  const base=rows[i][4],closes=[base];
  let low=Infinity,trough,peak=base,peakDay=0,dd=0,from=0,to=0,first=0;
  for(let d=1;d<=20;d++){
   const cl=rows[i+d][4];
   closes.push(cl);
   if(cl<low){low=cl;trough=d;}
   if(cl>peak){peak=cl;peakDay=d;}
   if(pct(cl,peak)<dd){dd=pct(cl,peak);from=peakDay;to=d;}
   if(!first&&cl*10<=base*9)first=d;
  }
  const date=k=>rows[i+k][0];
  return {first,firstDate:first?date(first):'',trough,troughDate:date(trough),low,dip:pct(low,base),
   dd,peak:date(from),bottom:date(to),closes,d5:pct(closes[5],base),d20:pct(closes[20],base),end:date(20)};
 }
 // Check the covered calendar and corporate actions separately from the trigger.
 function reason(rows,i,days,t,n=20){
  if(i<19||rows[i-19][0]!==days[t-19])return '前期缺日线';
  if(!days[t+n])return '后续未满';
  if(rows[i+n]?.[0]!==days[t+n])return '后期缺日线';
  for(let k=i-19;k<=i+n;k++)if(rows[k][6])return '跨除权息';
  if(days[t].slice(0,4)!==days[t+n].slice(0,4))return '跨年';
  return '';
 }
 function collect(stock,days,index=new Map(days.map((d,i)=>[d,i]))){
  const {code,sector,rows}=stock,list=[],skip={};let next=0;
  for(let i=19;i<rows.length;i++){
   if(rows[i][0]<'2021-01-01'||rows[i][4]*100<108*rows[i-5][4])continue;
   const x=trigger(rows,i);if(!x.hit)continue;
   const t=index.get(x.date),why=reason(rows,i,days,t)||(t<next?'区间重叠':'');
   if(why){skip[why]=(skip[why]||0)+1;continue;}
   next=t+20;
   list.push({...x,...path(rows,i),code,sector});
  }
  return {list,skip};
 }
 function stats(a){
  const hits=a.filter(r=>r.first).length;
  return {n:a.length,hits,rate:a.length?hits/a.length:null,final:a.filter(r=>r.d20<=-10).length,
   recover:a.filter(r=>r.first&&r.d20>=0).length,days:new Set(a.map(r=>r.date)).size};
 }
 root.Chase={trigger,path,reason,collect,stats,avg,pct};
})(globalThis);
