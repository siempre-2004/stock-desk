(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const el=(tag,value='',cls='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=value;return n;};
 const row=(cls,...items)=>{const r=el('div','',cls);r.append(...items);return r;};
 const more=(url,title)=>{const a=el('a',title);a.href=url;a.rel='noopener noreferrer';a.target='_blank';return a;};
 const tone=n=>n>0?'rise':n<0?'fall':'level';
 const fmt=(n,d=0)=>n.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
 const pct=n=>(n>0?'+':'')+fmt(n,2)+'%';
 const yuan=n=>Math.abs(n)<1e8?fmt(n/1e4,2)+' 万元':fmt(n/1e8,2)+' 亿元';
 const move=n=>Math.abs(n)<.005?'基本持平':(n>0?'涨 ':'跌 ')+fmt(Math.abs(n),2)+'%';
 const clip=(s,n)=>Array.from(s).length>n?Array.from(s).slice(0,n).join('')+'…':s;
 function bar(value,cls){
   const i=el('span','',cls);i.style.width=(value*100)+'%';return i;
 }
 function spark(values,cls){
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 156 35');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
   if(!values.length)return svg;
   const high=Math.max(...values),span=high-Math.min(...values);
   const y=v=>span?3+(high-v)/span*29:17.5;
   function add(tag,attrs){
     const node=document.createElementNS(svg.namespaceURI,tag);
     for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
     svg.append(node);
   }
   const y0=y(values[0]);
   add('path',{d:'M1 '+y0+'H155','stroke-dasharray':'2 2',stroke:'var(--rule)'});
   const d=values.map((v,i)=>(i?'L':'M')+(2+151*i/(values.length-1)).toFixed(1)+' '+y(v).toFixed(2)).join(' ');
   add('path',{d:d+'V35H2Z',fill:'var(--blue)',opacity:'.08'});
   add('path',{d,fill:'none','stroke-width':1.75,stroke:'var(--blue)','vector-effect':'non-scaling-stroke'});
   add('circle',{cx:153,cy:y(values.at(-1)),r:2.5,fill:'var(--'+cls+')'});
   return svg;
 }
 function front(b){
   const idx=b.indices.find(r=>r.code==='sh000001');
   const direction=b.up>b.down?'上涨':'下跌';
   const width=b.up===b.down?'涨跌家数相同':fmt(Math.max(b.up,b.down)*100/b.n,1)+'% 的个股'+direction;
   $('title').textContent=(idx?'上证'+move(idx.pct)+'，':'')+width;
   const gap=idx?idx.pct-b.median:0;
   const delta=Math.abs(gap)<.005?'':'，比上证指数'+(gap>0?'低 ':'高 ')+fmt(Math.abs(gap),2)+' 个百分点';
   $('standfirst').textContent='在 '+fmt(b.n)+' 只有成交的股票中，个股涨跌幅中位数为 '+pct(b.median)+delta+'。这批股票合计成交 '+yuan(b.amount)+'。';
   for(const r of b.indices){
     const title=row('ends',el('span',r.name),el('b',pct(r.pct),tone(r.pct)));
     const link=more('https://finance.sina.com.cn/realstock/company/'+r.code+'/nc.shtml','');
     link.append(title,el('strong',fmt(r.close,2)),spark(r.path,tone(r.pct)));$('indices').append(link);
   }
   $('indexNote').textContent=(b.indices.some(r=>r.path.length)?'折线为近 20 个交易日收盘，各自缩放，百分比是当日涨跌幅。':'')+
     (b.indices.length<3?'缺少同日可比数据的指数已略去。':'');
   for(const [label,n,cls] of [['上涨',b.up,'rise'],['平盘',b.flat,'level'],['下跌',b.down,'fall']]){
     $('breadth').append(row('',el('small',label),el('b',fmt(n),cls)));
     $('share').append(bar(n/b.n,cls));
   }
   const max=Math.max(...b.bins.map(k=>k.n));
   b.bins.forEach(({label,n},i)=>{
     $('distribution').append(row('bin',el('span',label),row('track',bar(n/max,tone(i-4))),el('b',fmt(n))));
   });
   const groups=b.groups;
   if(groups.length>=6){
     const spread=groups[0].pct-groups.at(-1).pct;
     $('dispersion').textContent=groups.length+' 个行业中，'+b.advancing+' 个上涨，'+b.declining+' 个下跌。首尾相差 '+fmt(spread,2)+' 个百分点。';
     const selected=[...groups.slice(0,3),...groups.slice(-3)],range=Math.max(...selected.map(g=>Math.abs(g.pct)))||1;
     $('groups').append(row('sector labels',el('span','行业'),el('span','上涨 / 总数'),el('span','均值')));
     selected.forEach((g,i)=>{
       const link=el('a',g.name+' ›');link.href='../atlas/#sectors/'+encodeURIComponent(g.name)+'/day';
       const e=row('sector'+(i===3?' split':''),link,el('span',g.up+' / '+g.n),el('b',pct(g.pct),tone(g.pct)));
       const mark=bar(Math.abs(g.pct)/range,tone(g.pct));e.append(mark);$('groups').append(e);
     });
   }else $('dispersion').textContent='满足样本要求的行业不足 6 个，本期省略排名。';
   const tails=b.bins[0].n+b.bins[8].n;
   $('lesson').append(el('b','怎样看分化'),el('span','把个股按涨跌幅排列，中位数标出队伍中间的位置。指数受成分和权重影响。当天另有 '+fmt(tails)+' 只股票涨跌幅绝对值至少 5%，其中上涨 '+fmt(b.bins[8].n)+' 只、下跌 '+fmt(b.bins[0].n)+' 只。'));
   $('method').textContent='行情截至 '+b.date+' 收盘。指数由新浪财经与腾讯行情核对，个股收盘来自东方财富与新浪财经。按本站行业名册统计，剔除 '+b.missing+' 只缺有效报价的股票。';
 }
 function funding(b){
   const m=b.margin,days=b.blocks,last=days?.at(-1);
   $('fundTitle').textContent=m&&m.net?m.date.slice(5).replace('-',' 月 ')+' 日'+(m.net>0?'融资净买入 ':'融资净偿还 ')+yuan(Math.abs(m.net)):'融资与大宗交易披露';
   const note=m?('本期融资数据'+(m.date<b.date?'早于收盘日，请留意日期差异':'与收盘日一致')+'。'):'本期缺少可核对的融资数据。';
   $('caveat').textContent=note+'融资净买入只反映借款买股与偿还的差额。大宗交易披露成交金额，无法据此判断全市场资金净流向。';
   if(m){
     $('margin').append(row('ends small',el('span',m.date),el('span',fmt(m.n)+' 只股票')));
     const max=Math.max(m.buy,m.pay)||1;
     for(const [name,n,cls] of [['买入',m.buy,'blue'],['偿还',m.pay,'gold']]){
       $('margin').append(row('loan',el('small',name),row('track',bar(n/max,cls)),el('b',yuan(n))));
     }
     $('margin').append(row('ends summary',el('span','融资余额'),el('b',yuan(m.balance))),
       more('https://data.eastmoney.com/rzrq/detail/all.html','核对融资明细 ↗'));
   }else $('margin').textContent='暂缺符合覆盖要求的披露，缺失不计为零。';
   if(days){
     $('blocks').append(row('ends small',el('span',last.date),el('span',last.count+' 笔 · '+last.stocks+' 只股票')));
     const graph=row('deals'),max=Math.max(...days.map(d=>d.amount));
     for(const d of days){
       const col=el('i');col.style.height=(d.amount/max*52)+'px';
       graph.append(row('',el('b',fmt(d.amount/1e8,2)),col,el('small',d.date.slice(5))));
     }
     $('blocks').append(graph,row('ends summary',el('span','每日成交额 · 亿元'),more('https://data.eastmoney.com/dzjy/dzjy_mrtj.html','核对大宗明细 ↗')));
   }else $('blocks').textContent='最近五期大宗交易记录不完整，暂不汇总。';
 }
 function stories(b){
   $('cutoff').textContent=(b.updated?'资料更新于 '+b.updated+'（北京时间）。':'')+'公告按页面发布时间判断先后，其余按来源日期。同日未标明时刻的资料，无法确认收盘前是否可见。';
   for(const r of b.reading){
     const label=row('source',el('b',r.label),el('span',r.date));
     const timing=DeskBrief.timing(r,b.date);
     label.append(el('small',timing.label));
     if(timing.clock)label.append(el('small',timing.clock.slice(5)));
     const origin=clip(r.source,14)+(r.group?' · '+clip(r.group,10):'');
     const body=row('story',more(r.url,clip(r.title,62)+' ↗'),el('p',clip(r.summary,78)+(r.summary?'　':'')+'〔'+origin+'〕'));
     $('reading').append(row('entry',label,body));
   }
   if(!b.reading.length)$('reading').textContent='本期暂无可以核对日期与来源的资料。';
   if($('reading').textContent.length>490)$('stories').classList.add('dense');
 }
 function download(date){
   const report=$('report').cloneNode(true);
   // Files exported by the native app can be reopened outside its private asset host.
   const packaged=document.querySelector('script[src$="mobile-feed.js"]');
   const local=packaged&&new URL('.',packaged.src).href;
   for(const a of report.querySelectorAll('a')){
     const url=new URL(a.getAttribute('href'),location.href).href;
     a.href=local&&url.startsWith(local)?'https://siempre-2004.github.io/stock-desk/'+url.slice(local.length):url;
   }
   const css=Array.from($('design').sheet.cssRules,r=>r.cssText).join('\n');
   const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>'+date+' · A 股收盘报告</title><style>'+css+'</style></head><body>'+report.outerHTML+'</body></html>';
   const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
   const a=el('a');a.href=url;a.download='StockDesk-'+date+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 async function start(){
   const response=await fetch('../data/feed.json',{cache:'no-cache'});
   if(!response.ok)throw Error();
   const feed=await response.json(),b=DeskBrief.build(feed);
   for(const time of document.querySelectorAll('.mast time')){
     time.dateTime=b.date;time.textContent=b.date.replaceAll('-','.');
   }
   front(b);funding(b);stories(b);
   document.title=b.date+' · 收盘报告 · Stock Desk';
   $('status').hidden=true;$('report').hidden=false;
   $('print').disabled=$('save').disabled=false;
   $('print').onclick=()=>window.print();
   $('save').onclick=()=>{
     try{download(b.date);}catch{$('status').hidden=false;$('status').textContent='浏览器未能导出，请使用打印功能另存为 PDF。';}
   };
   // A missing optional watch module must not prevent public reading or printing.
   window.BriefWatch?.mount(feed,b.updated);
 }
 start().catch(()=>{
   const again=el('button','重新读取');again.onclick=()=>location.reload();
   $('status').replaceChildren('未能核对本期收盘数据。请联网后重试。',again);
 });
})();
