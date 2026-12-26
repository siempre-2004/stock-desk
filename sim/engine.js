// A single-asset replay. All currency is in integer fen. Each close creates at
// most one instruction for the next open. No high, low or closing price is used
// to fill that instruction. Sessions are pre-screened for missing and ex days.
((root)=>{
  'use strict';
  const TERMS=[5,10,20], CAPITAL=[100000,500000,1000000];
  const PERCENT=[25,50,75,100];
  const MOTIVES=['暂未记录','看不准','趋势延续','放量突破','等待回落','消息影响','控制风险','按计划执行','其他'];
  const change=(n,b)=>(n-b)*100/b;
  const fee=value=>value?Math.max(500,Math.round(value/2000)):0;
  const validate=condition=>{if(!condition)throw Error('练习记录或日线无效');};
  function anchors(rows,days,horizon){
    validate(TERMS.includes(horizon));
    const indices=new Map(days.map((d,i)=>[d,i]));
    const valid=[];
    let continuous=0,last=-1;
    for(let i=0;i<rows.length;i++){
      const [d,o,h,l,c,v,ex]=rows[i],k=indices.get(d);
      validate(k!=null&&k>last&&[o,h,l,c,v].every(Number.isSafeInteger)&&l>0&&h>=Math.max(o,c)&&l<=Math.min(o,c)&&v>0);
      continuous=ex?0:k===last+1?continuous+1:1;
      last=k;
      if(continuous>=43+horizon&&rows[i-horizon][0]>='2021-01-01')valid.push(i-horizon);
    }
    return valid;
  }
  function instruction(a){
    validate(a&&['buy','sell','wait'].includes(a.side)&&PERCENT.includes(a.pct)&&
      MOTIVES.includes(a.reason)&&typeof a.note==='string'&&a.note.length<=180);
  }
  // Training rule, not a trading-venue simulator. Skip adverse opening gaps.
  function fill(code,account,a,open,previous){
    if(a.side==='wait')return {qty:0,fee:0,status:'按兵不动'};
    const buy=a.side==='buy';
    const cutoff=/^(30|68)/.test(code)?19:9;
    if((open-previous)*100*(buy?1:-1)>=previous*cutoff){
      return {qty:0,fee:0,status:buy?'高开保护，未买入':'低开保护，未卖出'};
    }
    const min=code.startsWith('68')?200:100;
    let qty;
    if(buy){
      const budget=Math.floor(account.cash*a.pct/100);
      qty=Math.floor(budget/(100*open))*100;
      while(qty>0&&qty*open+fee(qty*open)>budget)qty-=100;
      if(qty<min)return {qty:0,fee:0,status:'预算不足 '+min+' 股'};
    }else{
      if(!account.shares)return {qty:0,fee:0,status:'无持仓'};
      qty=Math.min(account.shares,Math.max(min,Math.floor(account.shares*a.pct/10000)*100));
      if(account.shares-qty<min)qty=account.shares;
    }
    const cost=fee(qty*open);
    if(!buy&&cost>=qty*open)return {qty:0,fee:0,status:'金额不足抵扣费用'};
    const signed=buy?qty:-qty;
    account.shares+=signed;
    account.cash-=signed*open+cost;
    return {qty:signed,fee:cost,status:buy?'买入':'卖出'};
  }
  function create(rows,days,session){
    const {code,date,term,capital,actions}=session;
    validate(/^[0-9]{6}$/.test(code)&&CAPITAL.includes(capital)&&TERMS.includes(term)&&
      Array.isArray(actions)&&actions.length<=term);
    const start=rows.findIndex(r=>r[0]===date);
    validate(anchors(rows,days,term).includes(start));
    const initial=capital*100,state={cash:initial,shares:0},benchmark={...state};
    const ledger=[],curve=[{date,own:initial,hold:initial}];
    let peak=initial,drawdown=0,fees=0,buys=0,chases=0,sells=0,misses=0;
    let entry='',holdEntry='';
    for(let k=0;k<actions.length;k++){
      const a=actions[k];
      instruction(a);
      const i=start+k,[day,,,,prev]=rows[i],[next,open,,,close]=rows[i+1];
      const signal=root.Chase.trigger(rows,i);
      const order=fill(code,state,a,open,prev);
      if(!benchmark.shares){
        const b=fill(code,benchmark,{side:'buy',pct:100},open,prev);
        if(b.qty)holdEntry=next;
      }
      if(order.qty>0){
        if(!entry)entry=next;
        buys++;
        if(signal.hit)chases++;
      }else if(order.qty<0)sells++;
      else if(a.side!=='wait')misses++;
      fees+=order.fee;
      const own=state.cash+state.shares*close,hold=benchmark.cash+benchmark.shares*close;
      peak=Math.max(peak,own);
      drawdown=Math.min(drawdown,change(own,peak));
      const daily=own-curve.at(-1).own;
      curve.push({date:next,own,hold});
      ledger.push({...a,...order,day,next,open,close,...state,daily,own,hold,
        highEntry:signal.hit&&order.qty>0,drawdown});
    }
    const {own,hold}=curve.at(-1);
    return {initial,start,i:start+actions.length,...state,own,hold,curve,ledger,drawdown,
      gain:change(own,initial),baseline:change(hold,initial),gap:change(own,initial)-change(hold,initial),
      fees,buys,chases,sells,misses,entry,holdEntry,done:actions.length===term};
  }
  // Date-only headlines are conservatively delayed until the following day.
  function news(stories,day){
    return stories.filter(r=>r.date<day)
      .sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3);
  }
  // Only score the fifth close after it has actually been revealed to the user.
  function habits(books){
    const counts=new Map(),all={buys:0,chases:0,n:0,lower:0,chaseN:0,chaseLower:0};
    for(const {ledger} of books){
      ledger.forEach((r,i)=>{
        if(r.qty<=0)return;
        all.buys++;
        if(r.highEntry)all.chases++;
        if(r.reason!==MOTIVES[0])counts.set(r.reason,(counts.get(r.reason)||0)+1);
        const fifth=ledger[i+4];
        if(!fifth)return;
        all.n++;
        if(fifth.close<r.open)all.lower++;
        if(r.highEntry){
          all.chaseN++;
          if(fifth.close<r.open)all.chaseLower++;
        }
      });
    }
    return {...all,reasons:[...counts].sort((a,b)=>b[1]-a[1])};
  }
  function toCSV(session,book){
    const protect=s=>'"'+String(s).replace(/^[\s\uFEFF]*[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"';
    const yuan=n=>(n/100).toFixed(2);
    const rows=[['股票代码','初始资金元','开始日','期限','决策日','指令','比例%','理由','日记','执行日','结果','开盘元','成交股数(卖为负)','模拟费用元','收盘元','现金元','持股','净值元','持有基准元','追高买入','最大回撤%']];
    const side={buy:'买入',sell:'卖出',wait:'不操作'};
    for(const r of book.ledger){
      rows.push([(session.code.startsWith('6')?'SH':'SZ')+session.code,session.capital,session.date,session.term,
        r.day,side[r.side],r.side==='wait'?'':r.pct,r.reason,protect(r.note),r.next,r.status,yuan(r.open),
        r.qty,yuan(r.fee),yuan(r.close),yuan(r.cash),r.shares,yuan(r.own),yuan(r.hold),r.highEntry?'是':'否',r.drawdown.toFixed(4)]);
    }
    return '\uFEFF'+rows.map(r=>r.join(',')).join('\r\n')+'\r\n';
  }
  root.StockSim={TERMS,CAPITAL,PERCENT,MOTIVES,anchors,create,fill,fee,news,habits,toCSV};
})(globalThis);
