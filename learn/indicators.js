/* Input rows: ISO day, O H L C (fen), traded shares. The last row is the
   latest visible day. Never use a later row for an earlier indicator. */
'use strict';
function stockLessonSeries(records){
  const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
  const bars=[];
  let fast,slow,signal=0,k=50,d=50,gain=0,loss=0;
  records.forEach(([date,op,hi,lo,cl,shares],i)=>{
    const o=op/100,h=hi/100,l=lo/100,c=cl/100,v=shares/10000;
    const prev=bars.at(-1)?.c;
    const row={date,o,h,l,c,v,prev,change:i?(c/prev-1)*100:null};
    const back=bars.slice(-20);
    if(i>=20){
      row.top=Math.max(...back.map(x=>x.h));
      row.bottom=Math.min(...back.map(x=>x.l));
      row.topDate=back.find(x=>x.h===row.top).date;
      row.bottomDate=back.find(x=>x.l===row.bottom).date;
    }
    if(i>=5)row.base=mean(back.slice(-5).map(x=>x.v));
    bars.push(row);
    for(const n of [5,10,20]){
      if(i+1<n)continue;
      const window=bars.slice(-n).map(x=>x.c);
      row['ma'+n]=mean(window);
      if(n===20){
        const std=Math.sqrt(mean(window.map(x=>(x-row.ma20)**2)));
        row.upper=row.ma20+2*std;
        row.lower=row.ma20-2*std;
      }
    }
    fast=i?fast+2*(c-fast)/13:c;
    slow=i?slow+2*(c-slow)/27:c;
    row.dif=fast-slow;
    signal+=(row.dif-signal)/5;
    row.dea=signal;row.hist=2*(row.dif-signal);
    if(i>=8){
      const look=bars.slice(-9);
      const max=Math.max(...look.map(x=>x.h)),min=Math.min(...look.map(x=>x.l));
      row.rsv=max===min?50:100*(c-min)/(max-min);
      k=(2*k+row.rsv)/3;d=(2*d+k)/3;
      Object.assign(row,{k,d,j:3*k-2*d});
    }
    if(i){
      const up=Math.max(0,c-prev),down=Math.max(0,prev-c);
      gain=i<=14?gain+up/14:(gain*13+up)/14;
      loss=i<=14?loss+down/14:(loss*13+down)/14;
      if(i>=14)row.rsi=gain+loss?100*gain/(gain+loss):50;
    }
  });
  return bars;
}
if(typeof module!=='undefined')module.exports=stockLessonSeries;
