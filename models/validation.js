// Walk-forward annual comparison. Predictors exclude measured outcomes and subsequent prices.
((root)=>{
 'use strict';
 const K=root.Radar.k;
 const methods=['base','split','near','logit'],ids=[...methods,'policy'];
 const P=rows=>rows.reduce((s,x)=>s+x.y,0)/rows.length;
 const avg=(rows,key)=>rows.reduce((s,x)=>s+x[key],0)/rows.length;
 const loss=(rows,key)=>rows.reduce((s,x)=>s+(x[key]-x.y)**2,0)/rows.length;
 const before=(records,year)=>records.filter(r=>!r.extra&&r.factors&&r.end<year+'-01-01')
    .map(r=>({date:r.date,code:r.code,loud:r.loud,factors:[...r.factors],y:Number(!!r.first)}));
 // Fit a ridge-regularized logistic regression. Origin and scale use the training set only.
 function logistic(train){
   const n=train.length;
   const mu=train[0].factors.map((_,i)=>train.reduce((s,t)=>s+t.factors[i],0)/n);
   const sd=mu.map((m,i)=>Math.sqrt(train.reduce((s,t)=>s+(t.factors[i]-m)**2,0)/n)||1);
   const input=r=>[1,...mu.map((m,i)=>(r.factors[i]-m)/sd[i])];
   const x=train.map(input),w=Array(mu.length+1).fill(0);
   const predict=xs=>1/(1+Math.exp(-xs.reduce((s,x,i)=>s+x*w[i],0)));
   for(let it=0;it<320;it++){
     const g=w.map((b,i)=>i?0.05*b:0);
     for(let j=0;j<n;j++){
       const e=(predict(x[j])-train[j].y)/n;
       for(let i=0;i<w.length;i++)g[i]+=e*x[j][i];
     }
     for(let i=0;i<w.length;i++)w[i]-=.2*g[i];
   }
   return r=>predict(input(r));
 }
 function trainFor(records,year){
   const train=before(records,year);
   if(train.length<K)throw Error('历史样本不足');
   const base=P(train),logisticRate=logistic(train);
   const groups=[false,true].map(loud=>train.filter(r=>r.loud===loud));
   const split=groups.map(g=>g.length?P(g):base);
   const counts=g=>({n:g.length,hits:g.filter(x=>x.y).length});
   function predict(r){
     if(!r.factors||!r.date.startsWith(year+'-'))throw Error('预测窗口不匹配');
     const neighbors=train.map(t=>({t,d:root.Radar.distance(t,r)}))
       .sort((a,b)=>a.d-b.d||a.t.date.localeCompare(b.t.date)||a.t.code.localeCompare(b.t.code))
       .slice(0,K).map(v=>v.t);
     return {base,split:split[+r.loud],near:P(neighbors),logit:logisticRate(r)};
   }
   return {predict,training:counts(train),groups:groups.map(counts)};
 }
 function scores(rows){
   if(!rows.length)throw Error('缺少验证样本');
   return {n:rows.length,hits:rows.filter(x=>x.y).length,mean:avg(rows,'y'),
     model:Object.fromEntries(ids.map(k=>[k,{loss:loss(rows,k),avg:avg(rows,k)}]))};
 }
 // Freeze the choice before evaluating the target year. Require two consecutive wins.
 function select(annual,year){
   const prev=[annual[year-2],annual[year-1]];
   if(!prev.every(Boolean))return 'base';
   const candidates=methods.slice(1).filter(k=>prev.every(a=>a.model[k].loss<a.model.base.loss));
   const err=k=>prev.reduce((s,a)=>s+a.n*a.model[k].loss,0);
   return candidates.sort((a,b)=>err(a)-err(b))[0]||'base';
 }
 function run(records,last=2026){
   const fits={},annual={},valid=[];
   for(let year=2022;year<=last;year++){
     const fit=trainFor(records,year),winner=select(annual,year);
     fits[year]={...fit,winner};
     const rows=records.filter(r=>r.factors&&!r.extra&&+r.year===year).map(r=>{
       const estimates=fit.predict(r);
       return {...estimates,policy:estimates[winner],year,code:r.code,date:r.date,y:+!!r.first};
     });
     annual[year]=scores(rows);
     if(year>=2024)valid.push(...rows);
   }
   return {fits,annual,valid,total:scores(valid)};
 }
 root.ModelCheck={before,trainFor,methods,ids,scores,select,run};
})(globalThis);
