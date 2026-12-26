// Daily cross-section. Work on observed quotes only. Missing prices never become zero returns.
((target)=>{
 'use strict';
 const good=Number.isFinite;
 const sum=a=>a.reduce((s,v)=>s+v,0);
 const mean=a=>a.length?sum(a)/a.length:null;
 function board(code){
   return code.startsWith('68')?'科创板':code.startsWith('6')?'沪市主板':code.startsWith('3')?'创业板':code.startsWith('0')?'深市主板':'北交所';
 }
 function change(trace,n){
   if(!trace||trace.length<=n||trace.slice(-n-1).some(x=>!good(x)||x<=0))return null;
   return 100*(trace.at(-1)/trace.at(-1-n)-1);
 }
 function build(batch){
   const all=[],groups=[],byCode=new Map();
   for(const [name,codes] of Object.entries(batch.groups)){
    const rows=codes.map(code=>{
     if(!/^\d{6}$/.test(code)||byCode.has(code)||!batch.names[code])throw Error('证券名册重复或缺项');
     const q=batch.quotes[code],t=batch.traces[code]||[];
     const row={code,sector:name,name:batch.names[code],board:board(code),traded:!!q,
       close:q?q[0]/100:null,day:q?.[1]??null,amount:q?.[2]??null,vol:q?.[3]??null,cap:q?.[4]??null,
       pe:q?.[5]??null,pb:q?.[6]??null,week:q?change(t,5):null,trace:t};
     byCode.set(code,row);return row;
    });
    all.push(...rows);
    const trades=rows.filter(r=>r.traded),week=trades.map(r=>r.week).filter(good);
    groups.push({name,rows,trades,day:mean(trades.map(r=>r.day)),week:mean(week),n5:week.length,
      amount:sum(trades.map(r=>r.amount||0)),cap:sum(trades.map(r=>r.cap||0)),up:trades.filter(r=>r.day>0).length});
   }
   const traded=all.filter(x=>x.traded);
   return {all,traded,groups,byCode,day:batch.day,up:traded.filter(r=>r.day>0).length,
     down:traded.filter(r=>r.day<0).length,amount:sum(traded.map(r=>r.amount||0))};
 }
 // Binary treemap. Split the longer dimension at nearly equal total weight.
 function tiles(items,weight,w,h){
   const nodes=items.filter(r=>good(r[weight])&&r[weight]>0).sort((a,b)=>b[weight]-a[weight]);
   const out=[];
   function split(list,x,y,width,height){
     if(list.length===1){out.push({item:list[0],x,y,w:width,h:height});return;}
     const total=sum(list.map(r=>r[weight]));
     let first=list[0][weight],i=1;
     while(i<list.length-1&&first+list[i][weight]/2<total/2){first+=list[i][weight];i++;}
     const ratio=first/total;
     if(width>=height){
       const span=width*ratio;
       split(list.slice(0,i),x,y,span,height);
       split(list.slice(i),x+span,y,width-span,height);
     }else{
       const span=height*ratio;
       split(list.slice(0,i),x,y,width,span);
       split(list.slice(i),x,y+span,width,height-span);
     }
   }
   if(nodes.length)split(nodes,0,0,w,h);
   return out;
 }
 function screen(r,s){
   if(!r.traded||s.board&&s.board!==r.board||s.sector&&s.sector!==r.sector||s.normal&&/ST|退/i.test(r.name))return false;
   for(const [key,field,unit,max] of limits){
     if(s[key]==null||s[key]==='')continue;
     const val=r[field];
     if(!good(val)||field==='pe'&&val<=0||!good(Number(s[key]))||
       (max?val>Number(s[key])*unit:val<Number(s[key])*unit))return false;
   }
   return true;
 }
 const limits=[['minCap','cap',1e8,false,'总市值 ≥ 亿'],['maxCap','cap',1e8,true,'总市值 ≤ 亿'],
   ['minDay','day',1,false,'日涨跌 ≥ %'],['maxDay','day',1,true,'日涨跌 ≤ %'],
   ['minWeek','week',1,false,'5 日涨跌 ≥ %'],['maxWeek','week',1,true,'5 日涨跌 ≤ %'],
   ['minAmt','amount',1e8,false,'成交额 ≥ 亿'],['maxPE','pe',1,true,'正市盈率 ≤ 倍'],
   ['minGrowth','growth',1,false,'营收同比 ≥ %'],['minROE','roe',1,false,'净资产收益率 ≥ %'],
   ['maxDebt','debt',1,true,'负债率 ≤ %'],['minFlow','flow',10000,false,'经营净现金流 ≥ 亿']];
 function hits(r,rule={}){
   const out=[];
   if(!r?.traded)return out;
   for(const [key,v,label] of [['above',r.close,'收盘触及上限'],['below',-r.close,'收盘触及下限'],['move',Math.abs(r.day),'涨跌幅达到阈值']]){
     const n=Number(rule[key]);
     if(n>0&&v>=(key==='below'?-n:n))out.push(label);
   }
   return out;
 }
 target.DeskMarket={build,board,tiles,screen,hits,limits,change,mean};
})(globalThis);
