// One decision for each of three stocks at the close. Cash is integer fen.
// Fractions use twelfths so thirds and quarters both have an exact representation.
((root)=>{
 'use strict';
 const S=root.StockSim, C=root.Chase;
 const orders=new Map([[0,'不操作'],[3,'买入 25%'],[4,'买入 ⅓'],[6,'买入 50%'],[9,'买入 75%'],[12,'买入 100%'],
   [-3,'卖出 25%'],[-6,'卖出 50%'],[-9,'卖出 75%'],[-12,'全部卖出']]);
 const sum=xs=>xs.reduce((a,b)=>a+b,0);
 const budget=xs=>sum(xs.map(v=>Math.max(0,v)));
 const check=ok=>{if(!ok)throw Error('组合区间或交易指令无效');};
 const pct=(v,b)=>100*(v-b)/b;
 function windows(bars,days,codes,term){
   check(Array.isArray(codes)&&codes.length===3&&new Set(codes).size===3&&S.TERMS.includes(term));
   const dates=codes.map(code=>{
     check(typeof code==='string'&&/^\d{6}$/.test(code)&&Object.hasOwn(bars,code));
     const rows=bars[code];
     return new Map(S.anchors(rows,days,term).map(i=>[rows[i][0],i]));
   });
   const common=new Map();
   for(const date of dates[0].keys()){
     if(dates.every(map=>map.has(date)))common.set(date,dates.map(map=>map.get(date)));
   }
   return common;
 }
 function replay(bars,days,session){
   const {codes,term,capital,date,actions}=session;
   check(S.CAPITAL.includes(capital)&&Array.isArray(actions)&&actions.length<=term);
   const start=windows(bars,days,codes,term).get(date);
   check(start);
   const initial=capital*100, curve=[{date,own:initial,hold:initial}],ledger=[];
   const ref=codes.map(()=>({cash:Math.floor(initial/3),shares:0}));
   const positions=codes.map((code,j)=>({code,shares:0,paid:0,fees:0,close:bars[code][start[j]][4],pnl:0,weight:0,value:0}));
   let cash=initial, peak=initial, drawdown=0, maxWeight=0, highCode='',highDate='';
   let buys=0, sells=0, chases=0, missed=0, fees=0;
   for(const a of actions){
     check(a&&Array.isArray(a.orders)&&a.orders.length===3&&a.orders.every(x=>orders.has(x))&&budget(a.orders)<=12&&
       typeof a.note==='string'&&a.note.length<=180&&S.MOTIVES.includes(a.reason));
     const k=ledger.length, day=curve.at(-1).date, available=cash;
     const fills=positions.map((p,j)=>{
       const {code}=p,rows=bars[code],i=start[j]+k;
       const [next,open,,,close]=rows[i+1], order=a.orders[j];
       check(day===rows[i][0]&&(!j||next===bars[codes[0]][start[0]+k+1][0]));
       // Each purchase has its own budget from the same prior close.
       // Sale proceeds become available only after the entire batch.
       const account={cash:Math.floor(available*Math.max(order,0)/12),shares:p.shares};
       const execution=S.fill(code,account,{side:order>0?'buy':order<0?'sell':'wait',pct:order>0?100:-order*100/12},open,p.close);
       const {qty,fee}=execution;
       if(!ref[j].shares)S.fill(code,ref[j],{side:'buy',pct:100},open,p.close);
       const chase=qty>0&&C.trigger(rows,i).hit;
       if(qty>0)buys++;
       else if(qty<0)sells++;
       else if(order!==0)missed++;
       if(chase)chases++;
       p.shares=account.shares;
       const outflow=qty*open+fee;
       cash-=outflow;p.paid+=outflow;p.fees+=fee;fees+=fee;
       p.close=close;p.value=close*p.shares;p.pnl=p.value-p.paid;
       return {code,next,order,open,close,...execution,chase,shares:p.shares,pnl:p.pnl};
     });
     const own=cash+sum(positions.map(p=>p.value)),next=fills[0].next;
     const hold=initial%3+sum(ref.map((p,j)=>p.cash+p.shares*positions[j].close));
     check(cash>=0&&positions.every(p=>p.shares>=0)&&own===initial+sum(positions.map(p=>p.pnl)));
     for(const p of positions){
       p.weight=100*p.value/own;
       if(p.weight>maxWeight){maxWeight=p.weight;highCode=p.code;highDate=next;}
     }
     peak=Math.max(peak,own);
     drawdown=Math.min(drawdown,pct(own,peak));
     ledger.push({day,next,cash,own,hold,fills,reason:a.reason,note:a.note,daily:own-curve.at(-1).own,drawdown});
     curve.push({date:next,own,hold});
   }
   const last=curve.at(-1);
   return {...last,start,initial,cash,positions,drawdown,maxWeight,highCode,highDate,fees,buys,sells,chases,missed,curve,ledger,
     gain:pct(last.own,initial),baseline:pct(last.hold,initial),done:actions.length===term};
 }
 function csv(book){
   const head=['决策日','开盘日','代码','指令','结果','股数卖为负','开盘元','费用元','追高买入','收盘元','持有股数','该股累计盈亏元','现金元','组合资产元','等额基准元','最大回撤%','判断','笔记'];
   const rows=[head], yuan=v=>(v/100).toFixed(2);
   for(const item of book.ledger){
     for(const f of item.fills)rows.push([item.day,item.next,(f.code.startsWith('6')?'SH':'SZ')+f.code,
       orders.get(f.order),f.status,f.qty,yuan(f.open),yuan(f.fee),f.chase?'是':'否',yuan(f.close),f.shares,
       yuan(f.pnl),yuan(item.cash),yuan(item.own),yuan(item.hold),item.drawdown.toFixed(4),item.reason,
       item.note.replace(/^[\s\uFEFF]*[-=+@]/,m=>"'"+m)]);
   }
   return '\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
 }
 root.Portfolio={windows,replay,budget,orders,csv};
})(globalThis);
