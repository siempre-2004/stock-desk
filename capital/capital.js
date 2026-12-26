(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const node=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;};
 const box=(cls,...kids)=>{const n=node('div','',cls);n.append(...kids);return n;};
 const link=(url,text)=>{const a=node('a',text);a.href=url;return a;};
 const fmt=(v,d=2)=>v.toLocaleString('zh-CN',{maximumFractionDigits:d});
 const money=(v,signed=false)=>v==null?'—':(signed&&v>0?'+':'')+(Math.abs(v)>=1e8?fmt(v/1e8)+' 亿':Math.abs(v)>=1e4?fmt(v/1e4)+' 万':fmt(v)+' 元');
 const pct=v=>(v>0?'+':'')+fmt(v)+'%';
 const tone=v=>v>0?'plus':v<0?'minus':'';
 const sum=(rows,k)=>rows.reduce((s,r)=>s+r[k],0);
 const line=(title,value,cls)=>box('line',node('span',title),node('b',value,cls));
 const options=(select,items)=>select.replaceChildren(...items.map(([v,l])=>new Option(l,v)));
 const count=rows=>new Set(rows.map(v=>v.code)).size;
 const metrics={net:'融资净买入',bal:'融资余额',short:'融券余额',five:'5 日融资净买入',value:'成交额',premium:'折溢价率',num:'成交笔数'};
 let data,stock=[],deals=[],bulk=false,rows=[],page=0,seed=false,latest='';
 function renderTotal(list){
   const host=$('overview');host.replaceChildren();
   const base=bulk?list.filter(r=>!$('scope').value||r.day===$('scope').value):rows;
   $('title').textContent=(bulk?'大宗交易':'融资融券')+' · '+fmt(count(base))+' 只';
   $('date').textContent=bulk?$('scope').value||data.days[0].slice(5)+' 至 '+data.day.slice(5):data.marginDay;
   const date=bulk?data.day:data.marginDay;
   const notices=[];
   if(seed)notices.push('正在使用备用存档。');
   if(latest>date||Date.now()-Date.parse(date+'T15:00:00+08:00')>96*3600000)notices.push((bulk?'大宗':'两融')+'更新至 '+date+'，请注意日期。');
   $('status').hidden=!notices.length;$('status').textContent=notices.join('');
   if(bulk){
     host.append(box('heading',node('strong',base.length?money(sum(base,'value')):'—'),node('small','共 '+fmt(sum(base,'num'))+' 笔')));
     const bar=box('');bar.id='chart';
     const values=data.days.map(d=>sum(list.filter(r=>r.day===d),'value')),max=Math.max(...values,1);
     data.days.forEach((d,i)=>{
       const b=node('button',values[i]?money(values[i]):'—');
       const container=node('span'),fill=node('i');
       fill.style.height=(values[i]*100/max)+'%';container.append(fill);b.append(container,d.slice(5));
       b.setAttribute('aria-pressed',String($('scope').value===d));
       b.onclick=()=>{$('scope').value=$('scope').value===d?'':d;refresh();};bar.append(b);
     });
     host.append(bar);
     $('hint').textContent='柱高按筛选范围内每日的成交额绘制，点柱切换日期。折溢价按当日均价和收盘价计算，无法据此判断资金净流向。';
   }else{
     const buy=sum(base,'buy'),pay=sum(base,'pay'),net=buy-pay;
     host.append(box('heading',node('strong',base.length?money(net,true):'—',tone(net)),node('small','融资净买入')));
     if(base.length){
       const ratio=box('ratio');
       if(buy+pay)for(const v of [buy,pay]){const i=node('i');i.style.flex=String(v);ratio.append(i);}
       const cell=(k,v,c='')=>box('',node('small',k),node('b',money(v),c));
       host.append(ratio,box('heading',node('small','买入 '+money(buy),'plus'),node('small','偿还 '+money(pay),'minus')),
        box('totals',cell('融资余额',sum(base,'bal')),cell('融券余额',sum(base,'short')),cell('两融余额',sum(base,'bal')+sum(base,'short'))));
     }
     $('hint').textContent='上方数字只合计当前筛选结果。红色代表融资买入，绿色代表融资偿还。融资净买入只反映融资交易，不代表整只股票的资金流向。';
   }
 }
 function entry(r){
   const k=$('sort').value.slice(1),d=node('details','','entry'),s=node('summary');
   const val=k==='premium'?pct(r[k]):k==='num'?r[k]+' 笔':money(r[k],['net','five'].includes(k));
   const brief=bulk?r.day.slice(5)+' · '+r.num+' 笔 · '+(k==='premium'?money(r.value):'折溢价 '+pct(r.premium)):r.group+' · '+(k==='bal'?'融资净买入 '+money(r.net,true):'融资余额 '+money(r.bal));
   s.append(box('identity',node('b',r.name),node('small',r.code),node('strong',val,['net','premium','five'].includes(k)?tone(r[k]):'')),node('div',brief,'sub'));
   d.append(s);
   if(bulk){
     d.append(line(r.day,r.group),line('成交笔数',r.num+' 笔'),line('成交总量',fmt(r.vol)+' 股'),line('成交总额',fmt(r.value)+' 元'),line('成交均价',r.price.toFixed(2)+' 元'),line('当日收盘',r.close.toFixed(2)+' 元'),line('折溢价率',pct(r.premium),tone(r.premium)));
   }else{
     d.append(line('融资买入额',fmt(r.buy)+' 元'),line('融资偿还额',fmt(r.pay)+' 元'),line('融资净买入额',fmt(r.net)+' 元',tone(r.net)),line('5 日融资净买入额',r.five==null?'—':fmt(r.five)+' 元',tone(r.five)),line('融资余额',fmt(r.bal)+' 元'),line('融券余额',fmt(r.short)+' 元'),line('融券余量',fmt(r.qty)+' 股'),line('融券卖出量',fmt(r.sold)+' 股'),line('融券偿还量',fmt(r.cover)+' 股'));
   }
   d.append(box('actions',link('../stock/#'+r.code,'K 线与公告 ›'),link('../tape/#'+r.code,'龙虎榜 ›'),link((bulk?'#':'#blocks/')+r.code,bulk?'查两融 ›':'查大宗 ›')));
   return d;
 }
 function append(){
   for(const r of rows.slice(page,page+15))$('list').append(entry(r));
   page+=15;$('more').hidden=page>=rows.length;
 }
 function refresh(){
   const q=$('q').value.trim().toUpperCase(),g=$('sector').value,t=$('scope').value;
   const sort=$('sort').value,k=sort.slice(1),sign=sort[0]==='-'?-1:1;
   const selected=(bulk?deals:stock).filter(r=>(!g||g===r.group)&&(!q||(r.name+r.code+r.group).toUpperCase().includes(q)));
   rows=selected.filter(r=>!t||(bulk?r.day===t:t==='positive'?r.net>0:r.net<0));
   rows.sort((a,b)=>a[k]==null||b[k]==null?Number(a[k]==null)-Number(b[k]==null):sign*(a[k]-b[k])||a.code.localeCompare(b.code));
   $('number').textContent=(bulk?rows.length+' 个股票日':fmt(rows.length)+' 只股票');
   $('field').textContent=metrics[k]+(sign===-1?' ↓':' ↑');
   renderTotal(selected);page=0;$('list').replaceChildren();append();
   if(!rows.length){
     const empty=box('empty',node('p','当前日期与筛选条件下未收录匹配记录。缺少记录不等于成交或余额为零。','note'));
     if(/^\d{6}$/.test(q))empty.append(box('actions',link('../stock/#'+q,'查看个股 ›'),link((bulk?'#':'#blocks/')+q,bulk?'查两融 ›':'查大宗 ›')));
     $('list').append(empty);
   }
 }
 function route(){
   bulk=location.hash.startsWith('#blocks');
   $('q').value=location.hash.match(/(?:#|\/)(\d{6})$/)?.[1]||'';
   $(bulk?'fin':'bulk').removeAttribute('aria-current');$(bulk?'bulk':'fin').setAttribute('aria-current','page');
   const groups=[...new Set((bulk?deals:stock).map(r=>r.group))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
   options($('sector'),[['','全部行业'],...groups.map(g=>[g,g])]);
   options($('scope'),bulk?[['','近五日'],...data.days.slice().reverse().map(d=>[d,d.slice(5)])]:[['','全部方向'],['positive','净买入'],['negative','净偿还']]);
   options($('sort'),bulk?[['-value','成交额 ↓'],['+premium','折价优先'],['-premium','溢价优先'],['-num','笔数 ↓']]:[['-net','净买入 ↓'],['+net','净偿还优先'],['-bal','融资余额 ↓'],['-short','融券余额 ↓'],['-five','5 日净买 ↓'],['+five','5 日净买 ↑']]);
   refresh();window.scrollTo(0,0);
 }
 async function boot(){
   const get=url=>fetch(url,{cache:'no-cache'}).then(r=>r.json()).catch(()=>({}));
   const feed=await get('../data/feed.json');latest=feed.indices?.days?.at(-1)||'';
   seed=!feed.capital?.blocks?.length||!feed.capital?.marginDay;
   data=seed?await readDeskArchive('seed.bin',true):feed.capital;
   const market=feed.market||await readDeskArchive('../market/seed.bin',true);
   const groups=new Map();
   for(const [group,codes] of Object.entries(market.groups))for(const code of codes)groups.set(code,group);
   const info=code=>({code,name:market.names[code]||code,group:groups.get(code)||'行业待核对'});
   stock=Object.entries(data.margin).map(([code,[buy,pay,bal,qty,short,sold,cover,five]])=>({...info(code),buy,pay,net:buy-pay,bal,qty,short,sold,cover,five}));
   deals=data.blocks.map(([i,code,num,vol,value,price,close])=>({...info(code),day:data.days[i],num,vol,value,price,close,premium:100*(price/close-1)}));
   $('q').oninput=refresh;for(const id of ['scope','sort','sector'])$(id).onchange=refresh;
   $('more').onclick=append;
   $('reset').onclick=()=>{const dest=bulk?'#blocks':'#margin';if(location.hash===dest)route();else location.hash=dest;};
   window.addEventListener('hashchange',route);route();$('body').hidden=false;
 }
 boot().catch(()=>{$('status').hidden=false;$('status').textContent='未能载入披露。请联网后刷新。';});
})();
