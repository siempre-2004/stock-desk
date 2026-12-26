// The study has a fixed split. Preprocessing and model fit only see the early years.
((root)=>{
 'use strict';
 const {avg,collect,trigger,pct}=root.Chase;
 const valid=a=>a.every(Number.isFinite);
 const training=r=>r.date<'2024-01-01';
 function ema(rows){
  let fast=rows[0][4]/100,slow=fast,dea=0;
  return rows.map(r=>{
   fast+=2*(r[4]/100-fast)/13;slow+=2*(r[4]/100-slow)/27;
   const dif=fast-slow;dea+=(dif-dea)/5;
   return {dif,dea,hist:2*(dif-dea)};
  });
 }
 function inputs(db,earnings,flows){
  const dates=new Map(db.days.map((d,i)=>[d,i])),macd=new Map(),peers=new Map();
  for(const st of db.stocks){
   if(!Array.isArray(earnings[st.code])||flows[st.code]?.length!==st.rows.length)throw Error('缺少 '+st.name+' 指标');
   macd.set(st.code,ema(st.rows));
  }
  function sector(st,date){
   const end=dates.get(date);
   if(!peers.has(date)){
    peers.set(date,db.stocks.flatMap(s=>{
     const i=s.lookup.get(date);
     if(i==null||i<5||s.rows[i-5][0]!==db.days[end-5]||s.rows.slice(i-5,i+1).some(r=>r[6]))return [];
     return [{code:s.code,sector:s.sector,r:pct(s.rows[i][4],s.rows[i-5][4])}];
    }));
   }
   const group=[],market=[];
   for(const p of peers.get(date)){
    if(st.code===p.code)continue;
    (st.sector===p.sector?group:market).push(p.r);
   }
   return {peer:avg(group),market:avg(market),members:group.length,
    edge:group.length>=3&&market.length>=30?avg(group)-avg(market):null};
  }
  function features(st,i){
   const {rows,code}=st,day=rows[i][0],f=trigger(rows,i),t=dates.get(day);
   const {dif,dea,hist}=macd.get(code)[i];
   // Use the previous five sessions only. A same-day vendor file may arrive late.
   const funds=flows[code].slice(i-5,i);
   const complete=rows[i-5]?.[0]===db.days[t-5]&&funds.length===5&&funds.every(a=>a&&valid(a)&&a[1]>0);
   const net=complete?funds.reduce((a,b)=>a+b[0],0):null;
   const flow=complete?net/funds.reduce((a,b)=>a+b[1],0)*100:null;
   const report=earnings[code].filter(r=>r[1]&&r[1]<day&&r[0]<=r[1]).at(-1);
   const stale=!report||Date.parse(day)-Date.parse(report[0])>240*86400000;
   const margin=!stale&&report[2]>0&&Number.isFinite(report[3])?100*report[3]/report[2]:null;
   const growth=stale?null:report[4];
   const rel=sector(st,day);
   const x=[Math.log(f.volume),hist*10000/f.base,flow,rel.edge,margin,growth];
   return {...f,dif,dea,hist,net,flow,flowEnd:rows[i-1][0],...rel,report,margin,growth,stale,x:valid(x)?x:null};
  }
  return features;
 }
 const logistic=z=>1/(1+Math.exp(-z));
 const dot=(a,b)=>a.reduce((acc,x,i)=>acc+x*b[i],0);
 // Logistic regression. Population z-scores, fixed clipping, L2 penalty on slopes.
 function fit(records,keys,ridge=.05){
  const train=records.filter(training);
  if(train.length<30)throw Error('训练样本不足');
  const means=keys.map(k=>avg(train.map(r=>r.x[k])));
  const sd=keys.map((k,i)=>Math.sqrt(avg(train.map(r=>(r.x[k]-means[i])**2)))||1);
  const transform=x=>[1,...keys.map((k,i)=>Math.max(-3,Math.min(3,(x[k]-means[i])/sd[i])))];
  const X=train.map(r=>transform(r.x)),w=Array(keys.length+1).fill(0),prior=avg(train.map(r=>+r.y));
  for(let j=0;j<240;j++){
   const g=w.map(()=>0);
   for(let k=0;k<X.length;k++){
    const err=logistic(dot(w,X[k]))-train[k].y;
    for(let q=0;q<w.length;q++)g[q]+=err*X[k][q];
   }
   for(let q=0;q<w.length;q++)w[q]-=.45*(g[q]/X.length+(q?ridge*w[q]:0));
  }
  return {predict:x=>logistic(dot(w,transform(x))),prior,w,means,sd,n:train.length};
 }
 function study(db,earnings,flows,news){
  const f=inputs(db,earnings,flows);
  const byCode=new Map(db.stocks.map(s=>[s.code,s]));
  const calendar=new Map(db.days.map((v,i)=>[v,i])),risks=[],excluded={};
  for(const st of db.stocks){
   const {list,skip}=collect(st,db.days,calendar);
   for(const [k,n] of Object.entries(skip))excluded[k]=(excluded[k]||0)+n;
   for(const r of list){
    const feature=f(st,r.i);
    risks.push({...r,feature,x:feature.x,y:+!!r.first});
   }
  }
  const cases=risks.filter(r=>r.x),riskModel=fit(cases,[0,1,2,3,4,5]);
  for(const r of cases)r.prob=riskModel.predict(r.x);
  const events=[];
  for(const r of news){
   if(r.reason||r.baseDay.slice(0,4)!==r.end.slice(0,4))continue;
   const feature=f(byCode.get(r.code),r.i);
   if(!feature.x)continue;
   events.push({...r,date:r.baseDay,feature,x:[r.price,r.ma,r.news,...feature.x],y:+(r.actual>0)});
  }
  // Train only on directional outcomes. A flat validation close misses both directions.
  const nonflat=events.filter(r=>r.actual),simple=fit(nonflat,[0,1,2]),full=fit(nonflat,[0,1,2,3,4,5,6,7,8]);
  for(const e of events){e.p0=simple.predict(e.x);e.p1=full.predict(e.x);}
  return {risks,cases,events,excluded,f,riskModel,simple,full,byCode,db};
 }
 function riskStats(rows,prior){
  const score=fn=>avg(rows.map(r=>(fn(r)-r.y)**2));
  const alarm=rows.filter(r=>r.prob>=prior),hit=alarm.filter(r=>r.y).length;
  return {n:rows.length,brier:score(r=>r.prob),baseline:score(()=>prior),alarms:alarm.length,
    hit,incidents:rows.filter(r=>r.y).length};
 }
 function eventStats(rows){
  const hit=fn=>rows.filter(r=>fn(r)===r.actual).length;
  return {n:rows.length,news:new Set(rows.map(r=>r.e.id)).size,old:hit(r=>r.combo),
   basic:hit(r=>r.p0>=.5?1:-1),full:hit(r=>r.p1>=.5?1:-1),up:hit(()=>1),down:hit(()=>-1)};
 }
 root.Factors={fit,inputs,study,training,riskStats,eventStats};
})(globalThis);
