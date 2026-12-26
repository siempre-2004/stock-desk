// Pure cross-section statistics. Each company has one vote. Ratios are never imputed.
((root)=>{
 'use strict';
 const valid=Number.isFinite,positive=v=>valid(v)&&v>0;
 const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
 function quantile(a,p){
   const list=a.filter(valid).sort((a,b)=>a-b);
   if(!list.length)return null;
   const i=p*(list.length-1),j=Math.floor(i);
   return list[j]+(list[Math.ceil(i)]-list[j])*(i-j);
 }
 const median=a=>quantile(a,.5);
 const pct=(a,b)=>b?100*a/b:null;
 const usable=(r,k)=>r.traded&&positive(r.close)&&valid(r[k]);
 const find=(x,cuts)=>{const i=cuts.findIndex(y=>x<y);return i<0?cuts.length:i;};
 function split(rows,labels,locate){
   const series=labels.map(label=>({label,rows:[]}));
   for(const row of rows)series[locate(row)].rows.push(row);
   return series;
 }
 function breadth(scope,k){
   const rows=scope.filter(r=>usable(r,k));
   const labels=['跌 ≥5%','跌 3–5%','跌 1–3%','跌 <1%','平盘','涨 <1%','涨 1–3%','涨 3–5%','涨 ≥5%'];
   const bins=split(rows,labels,r=>{
     const x=r[k],a=Math.abs(x);
     return 4+Math.sign(x)*(1+Number(a>=1-1e-10)+Number(a>=3-1e-10)+Number(a>=5-1e-10));
   });
   const up=rows.filter(r=>r[k]>0).length,flat=bins[4].rows.length;
   return {rows,bins,up,flat,down:rows.length-up-flat,share:pct(up,rows.length),mid:median(rows.map(r=>r[k]))};
 }
 // Hash paths store the selected chart and public filters, never a private search term.
 const chartKeys=['breadth','sectors','size','valuation'];
 const defaults=chart=>chart==='valuation'?'pe':'day';
 function route(hash){
   const path=hash.replace(/^#/,'').split('/'),kind=path[0]||'breadth';
   const known=chartKeys.includes(kind);
   const chart=known?kind:'breadth';
   const state={chart,industry:'',mode:defaults(chart),bin:null};
   if(!known||path.length===2||path.length>4||(!path[0]&&path.length>1))return {...state,error:'链接不完整或图表不存在。'};
   if(path.length===1)return state;
   const allowed=chart==='valuation'?['pe','pb']:['day','week'];
   if(!allowed.includes(path[2]))return {...state,error:'链接中的区间或指标无效。'};
   state.mode=path[2];
   if(path[1]!=='all'){
     let name='';
     try{name=decodeURIComponent(path[1]);}catch{}
     if(!name||name.length>40||/[\x00-\x1f]/.test(name))return {...state,error:'链接中的行业名称无效。'};
     state.industry=name;
   }
   if(path.length===4){
     const max={breadth:9,valuation:7,size:5,sectors:0}[chart];
     if(!/^[1-9]$/.test(path[3])||Number(path[3])>max)return {...state,error:'链接中的分组不存在。'};
     state.bin=Number(path[3])-1;
   }
   return state;
 }
 function path({chart,industry,mode,bin}){
   return '#'+chart+'/'+(industry?encodeURIComponent(industry):'all')+'/'+mode+
     (chart!=='sectors'&&Number.isInteger(bin)?'/'+(bin+1):'');
 }
 function peers(rows,k){
   const groups=new Map(),stats=new Map();
   for(const r of rows){
     if(!usable(r,k))continue;
     const g=groups.get(r.sector)||{sum:0,n:0};
     g.sum+=r[k];g.n++;
     groups.set(r.sector,g);
   }
   for(const r of rows){
     if(!usable(r,k))continue;
     const g=groups.get(r.sector),n=g.n-1;
     const other=n>=3?(g.sum-r[k])/n:null;
     const diff=other===null?null:r[k]-other;
     stats.set(r.code,{n,other,gap:diff!==null&&Math.abs(diff)<1e-10?0:diff});
   }
   return stats;
 }
 function sectors(all,k,pin){
   const rows=all.filter(r=>usable(r,k)),base=mean(rows.map(r=>r[k])),groups=new Map();
   for(const r of rows){
     if(!groups.has(r.sector))groups.set(r.sector,[]);
     groups.get(r.sector).push(r);
   }
   const ranked=[];
   for(const [label,list] of groups){
     if(list.length<5)continue;
     const value=mean(list.map(r=>r[k]));
     ranked.push({label,rows:list,value,gap:value-base});
   }
   ranked.sort((a,b)=>b.gap-a.gap||a.label.localeCompare(b.label,'zh-CN'));
   ranked.forEach((r,i)=>r.rank=i+1);
   let focus=ranked.find(r=>r.label===pin);
   const bins=ranked.filter((r,i)=>i<4||i>=ranked.length-4||r===focus);
   // A thin industry may still be inspected, but never enters either ranking.
   if(!focus&&groups.has(pin)){
     const list=groups.get(pin),value=mean(list.map(r=>r[k]));
     focus={label:pin,rows:list,value,gap:value-base,rank:null};
     bins.push(focus);
   }
   return {rows,base,ranked,bins,focus,leaders:ranked.filter(r=>r.gap>0).length};
 }
 function size(scope,k){
   const rows=scope.filter(r=>usable(r,k)&&positive(r.cap));
   const bins=split(rows,['不足 30 亿','30–100 亿','100–300 亿','300–1,000 亿','1,000 亿以上'],r=>find(r.cap,[3e9,1e10,3e10,1e11]));
   for(const b of bins){
     const a=b.rows.map(r=>r[k]);
     b.low=quantile(a,.25);b.mid=median(a);b.high=quantile(a,.75);
     b.share=pct(a.filter(x=>x>0).length,a.length);
   }
   return {rows,bins,mid:median(rows.map(r=>r[k]))};
 }
 function valuation(scope,all,k){
   const cuts=k==='pe'?[10,20,30,50,80,120]:[1,1.5,2,3,5,8];
   const labels=cuts.map((c,i)=>i?cuts[i-1]+'–'+c:'低于 '+c).concat(cuts.at(-1)+' 以上');
   const eligible=r=>usable(r,k)&&r[k]>0;
   const rows=scope.filter(eligible),base=all.filter(eligible);
   const group=rs=>split(rs,labels,r=>find(r[k],cuts));
   const bins=group(rows),reference=group(base);
   bins.forEach((b,i)=>{
     b.share=pct(b.rows.length,rows.length);
     b.ref=pct(reference[i].rows.length,base.length);
   });
   return {rows,bins,mid:median(rows.map(r=>r[k])),market:median(base.map(r=>r[k])),n:base.length,
     excluded:scope.filter(r=>r.traded&&positive(r.close)&&!positive(r[k])).length};
 }
 root.DeskAtlas={route,path,peers,breadth,sectors,size,valuation,quantile};
})(globalThis);
