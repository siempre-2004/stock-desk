// One snapshot per report. Measurements on different dates are never silently joined.
((root)=>{
 'use strict';
 const finite=Number.isFinite,positive=n=>finite(n)&&n>0;
 const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const total=a=>a.reduce((s,x)=>s+x,0);
 const indexNames={sh000001:'上证指数',sz399001:'深证成指',sz399006:'创业板指'};
 function indices(source,asOf,previous){
   const dates=source?.days;
   if(!Array.isArray(dates)||dates.some((d,i)=>!day(d)||(i&&d<=dates[i-1])))return [];
   const t=dates.indexOf(asOf);
   if(t<1||previous&&dates[t-1]!==previous)return [];
   const out=[];
   for(const [code,name] of Object.entries(indexNames)){
     const values=source.closes?.[code];
     if(!Array.isArray(values)||!positive(values[t])||!positive(values[t-1]))continue;
     const path=values.slice(Math.max(0,t-19),t+1);
     out.push({code,name,close:values[t],pct:100*(values[t]/values[t-1]-1),path:path.length===20&&path.every(positive)?path:[]});
   }
   return out;
 }
 const ranges=['跌 ≥ 5%','跌 3–5%','跌 1–3%','跌 < 1%','平盘','涨 < 1%','涨 1–3%','涨 3–5%','涨 ≥ 5%'];
 function market(m){
   if(!day(m?.day)||!m.groups||!m.quotes||!m.names||m.days?.at(-1)!==m.day)throw Error('缺少可核对的收盘日期');
   const traded=[],groups=[],seen=new Set();
   for(const [name,codes] of Object.entries(m.groups)){
     const changes=[];
     for(const code of codes){
       if(seen.has(code)||!/^\d{6}$/.test(code)||!m.names[code])throw Error('收盘名册异常');
       seen.add(code);
       const q=m.quotes[code];
       if(!Array.isArray(q)||!positive(q[0])||!finite(q[1])||!positive(q[2]))continue;
       traded.push({code,pct:q[1],amount:q[2]});changes.push(q[1]);
     }
     if(changes.length>=5)groups.push({name,n:changes.length,up:changes.filter(p=>p>0).length,pct:total(changes)/changes.length});
   }
   const n=traded.length;
   if(!n)throw Error('缺少有效报价');
   const changes=traded.map(x=>x.pct).sort((a,b)=>a-b);
   const median=(changes[Math.floor((n-1)/2)]+changes[Math.floor(n/2)])/2;
   const up=changes.filter(p=>p>0).length,down=changes.filter(p=>p<0).length;
   const bins=ranges.map(label=>({label,n:0}));
   for(const p of changes){
     const v=Math.abs(p),i=v>=5?4:v>=3?3:v>=1?2:1;
     bins[4+Math.sign(p)*i].n++;
   }
   groups.sort((a,b)=>b.pct-a.pct||a.name.localeCompare(b.name,'zh-CN'));
   return {date:m.day,n,missing:seen.size-n,up,down,flat:n-up-down,median,bins,amount:total(traded.map(x=>x.amount)),
     groups,advancing:groups.filter(g=>g.pct>0).length,declining:groups.filter(g=>g.pct<0).length};
 }
 // Match the collector's lower coverage bounds. Reject a partial set, do not impute zero.
 const stock=/^(?:00[0-3]|30[0-2]|60[0135]|688|920)\d{3}$/;
 function margin(c,date){
   if(!day(c?.marginDay)||c.marginDay>date||!c.margin)return null;
   let buy=0,pay=0,balance=0,n=0,sh=0,sz=0,bj=0;
   for(const [code,v] of Object.entries(c.margin)){
     if(!stock.test(code)||!Array.isArray(v)||v.length!==8||!v.slice(0,7).every(x=>finite(x)&&x>=0))return null;
     if(code[0]==='6')sh++;else if(code[0]==='9')bj++;else sz++;
     n++;buy+=v[0];pay+=v[1];balance+=v[2];
   }
   return sh>=1300&&sz>=1300&&bj>=220?{date:c.marginDay,buy,pay,net:buy-pay,balance,n}:null;
 }
 function blocks(c,date){
   if(!day(c?.day)||c.day>date||!Array.isArray(c.days)||!Array.isArray(c.blocks)||c.days.length!==5||c.days.at(-1)!==c.day||
      c.days.some((d,i)=>!day(d)||(i&&d<=c.days[i-1])))return null;
   const rows=c.days.map(date=>({date,count:0,amount:0,stocks:0,discount:0})),seen=new Set();
   for(const row of c.blocks){
     if(!Array.isArray(row)||row.length!==7)return null;
     const [i,code,count,volume,amount,price,close]=row,key=i+':'+code;
     if(!Number.isInteger(i)||!rows[i]||!stock.test(code)||seen.has(key)||!Number.isSafeInteger(count)||
       ![count,volume,amount,price,close].every(positive)||Math.abs(amount/volume-price)>.0051+1/volume)return null;
     seen.add(key);
     const r=rows[i];r.stocks++;r.count+=count;r.amount+=amount;
     if(price<close)r.discount++;
   }
   return rows.every(r=>r.stocks)?rows:null;
 }
 // The nominal announcement date can follow its posting time. Only the source's
 // explicit display_time suffix is accepted. Resolve the year across New Year's Day.
 function posted(item){
   if(item.kind!=='notice'||!day(item.date)||typeof item.summary!=='string')return '';
   const hit=item.summary.match(/·\s*页面发布于 (\d{2}-\d{2}) ([01]\d|2[0-3]):([0-5]\d)\s*$/);
   if(!hit)return '';
   const year=+item.date.slice(0,4);
   for(const y of [year,year-1,year+1]){
     const d=y+'-'+hit[1];
     if(day(d)&&Math.abs(Date.parse(d)-Date.parse(item.date))<=14*86400000)return d+' '+hit[2]+':'+hit[3];
   }
   return '';
 }
 function timing(r,date){
   const clock=r.clock||posted(r),stamp=clock?clock.slice(0,10):r.date;
   const after=stamp>date||(stamp===date&&clock&&clock.slice(11)>'15:00');
   const before=stamp<date||(stamp===date&&clock&&clock.slice(11)<'15:00');
   return {clock,label:after?'收盘后发布':before?'收盘前已发布':'同日时点待核'};
 }
 const kinds={policy:'政策',news:'新闻',notice:'公告',world:'海外'};
 function reading(items,until,groups){
   const pool=(Array.isArray(items)?items:[]).filter(r=>day(r?.date)&&r.date<=until&&
     typeof r.title==='string'&&r.title.trim()&&typeof r.source==='string'&&r.source.trim()&&
     typeof r.url==='string'&&/^https?:\/\//i.test(r.url)&&URL.canParse?.(r.url)!==false);
   const focus=new Set([...groups.slice(0,3),...groups.slice(-3)].map(g=>g.name));
   const score=r=>Number(focus.has(r.industry))*6+Number(/货币政策|利率|资本市场|央行|CPI|国内生产总值|油价|油價/.test(r.title))*2+
     Number(typeof r.summary==='string'&&r.summary.length>6)-Number(/[？！!?]/.test(r.title));
   const seen=new Set(),out=[],abstracts=new Set();
   for(const [kind,label] of Object.entries(kinds)){
     const row=pool.filter(r=>r.kind===kind&&!seen.has(r.url)&&!abstracts.has(r.summary)).sort((a,b)=>b.date.localeCompare(a.date)||score(b)-score(a))[0];
     if(!row)continue;
     seen.add(row.url);if(row.summary)abstracts.add(row.summary);
     const summary=typeof row.summary==='string'?row.summary.replace(/^正文摘录\s*·\s*/,'').replace(/(?:[沪深]市|北交所) \d{6}\s*·.+$/,'').trim():'';
     out.push({kind,label,date:row.date,clock:posted(row),title:row.title.trim(),url:row.url,source:row.source,group:focus.has(row.industry)?row.industry:'',
       summary:summary!==row.title&&/[\u3400-\u9fff]/.test(summary)?summary:''});
   }
   return out;
 }
 function build(feed){
   const m=market(feed?.market),date=m.date;
   const updated=typeof feed.updated==='string'&&Number.isFinite(Date.parse(feed.updated))?
     new Date(Date.parse(feed.updated)+8*3600000).toISOString().slice(0,16).replace('T',' '):'';
   if(updated&&date>updated.slice(0,10))throw Error('行情晚于资料更新时间');
   const idx=indices(feed.indices,date,feed.market.days.at(-2));
   return {...m,updated,indices:idx,margin:margin(feed.capital,date),blocks:blocks(feed.capital,date),
     reading:reading(feed.items,updated.slice(0,10)||date,m.groups)};
 }
 root.DeskBrief={build,market,indices,margin,blocks,reading,timing,posted};
})(globalThis);
