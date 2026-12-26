(()=>{
 'use strict';
 const T=DeskTear,$=id=>document.getElementById(id),good=Number.isFinite;
 const node=(tag,text='',cls='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
 const link=(url,text,cls)=>{const a=node('a',text,cls);a.href=url;return a;};
 const note=t=>node('p',t,'note');
 const fmt=(v,d=2)=>good(v)?v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
 const sign=v=>v>0?'+':'';
 const pct=v=>good(v)?sign(v)+fmt(v)+'%':'—';
 const money=v=>!good(v)?'—':Math.abs(v)>=1e8?fmt(v/1e8)+' 亿':Math.abs(v)>=1e4?fmt(v/1e4)+' 万':fmt(v,0)+' 元';
 const tone=v=>v>0?'rise':v<0?'fall':'';
 const text=(id,t,cls='')=>{$(id).textContent=t;$(id).className=cls;};
 let feed,issuers,market,db,capital,archives;
 function table(labels,rows){
  const t=node('table'),head=t.createTHead().insertRow();
  for(const label of labels)head.append(node('th',label));
  const body=t.createTBody();
  for(const cells of rows){
   const tr=body.insertRow();
   for(const value of cells)tr.insertCell().append(value);
  }
  return t;
 }
 function lead(r,peers,accounts){
  const parts=[];
  if(good(r.week)&&good(peers.week)){
   const gap=r.week-peers.week;
   parts.push('近 5 日'+(Math.abs(gap)<.005?'与同行均值持平':(gap>0?'高于':'低于')+'同行均值 '+fmt(Math.abs(gap))+' 个百分点'));
  }
  const profit=accounts[1],last=profit.values[2],prior=profit.values[1];
  if(good(last)&&good(prior)){
   const word=last===prior?'持平':last<0&&prior<0?(last<prior?'亏损扩大':'亏损收窄'):last>0&&prior<0?'扭亏为盈':last<0&&prior>0?'由盈转亏':last>prior?'增加':'减少';
   parts.push('2025 年归母'+(word.startsWith('亏损')?'':'净利润')+word+(last===prior||last*prior<0?'':' '+money(Math.abs(profit.change)*10000)));
  }
  if(!r.traded)parts.unshift('本期没有核对通过的成交价');
  $('summary').hidden=!parts.length;
  text('summary',parts.join('。')+'。');
 }
 function heading(r,p){
  const code=r.code,ex=code.startsWith('6')?'SH':code.startsWith('9')?'BJ':'SZ';
  document.title=r.name+' '+code+' · 公司速览 · '+market.day;
  text('asof',market.day+'  收盘'+(market!==feed.market?' · 备用存档':''));
  text('name',r.name);
  text('identity',code+'.'+ex+'　'+r.board+'　'+r.sector);
  text('price',fmt(r.close));text('move',r.traded?pct(r.day):market.missing[code]||'待核对',tone(r.day));
  $('stock').href='../stock/#'+code;$('history').href='../market/#research/'+code;$('capital').href='../capital/#'+code;
  const org=issuers[code]?.[0];
  $('archive').href='https://www.cninfo.com.cn/new/'+(/^[a-z0-9]+$/i.test(org||'')?
    'disclosure/stock?stockCode='+code+'&orgId='+org:'fulltextSearch?notautosubmit=&keyWord='+code);
  $('metrics').replaceChildren();
  for(const [label,value,cls] of [['5 日涨跌',pct(r.week),tone(r.week)],['成交额',money(r.amount)],['总市值',money(r.cap)],['同行 5 日',pct(p.week),tone(p.week)],['市盈率 TTM',fmt(r.pe)],['市净率 MRQ',fmt(r.pb)]]){
   const d=node('div');d.append(node('dt',label),node('dd',value,cls));$('metrics').append(d);
  }
 }
 function peersTable(r,p){
  const row=x=>[x===r?node('b',x.name):link('#'+x.code,x.name),money(x.cap),node('span',pct(x.day),tone(x.day)),node('span',pct(x.week),tone(x.week))];
  const t=table(['公司','总市值','当日','5 日'],[row(r),...p.near.map(row),['同行均值','—',pct(p.day),pct(p.week)]]);
  const explain=(r.cap>0?'按总市值接近程度':'按总市值从高到低')+'列出至多 3 家。均值取同业其他有报价股票，等权计算，当日 '+p.nDay+' 只，5 日 '+p.nWeek+' 只。';
  $('peers').replaceChildren(t,note(explain));
 }
 function plot(r,c){
  const host=$('trend');host.replaceChildren();
  if(!c){text('period','');host.append(note('连续有效的收盘价不足，暂无法绘制区间走势。'));return;}
  const {own,index,days,n}=c,end=days.length-1;
  text('period',days.length+' 个交易日 · 累计涨跌');
  const legend=node('div','','legend'),date=node('span'),a=node('span','','own'),b=node('span','','bench');
  legend.append(date,a);if(n)legend.append(b);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  function draw(tag,attrs,caption=''){
   const e=document.createElementNS(svg.namespaceURI,tag);
   for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
   e.textContent=caption;svg.append(e);return e;
  }
  const low=Math.min(...own,...index.filter(good),-0.5),high=Math.max(...own,...index.filter(good),.5);
  const tick=Math.max(1,Math.ceil((high-low)/4));
  const top=Math.ceil(high/tick)*tick,bottom=Math.floor(low/tick)*tick;
  const x=i=>54+378*i/end,y=v=>9+117*(top-v)/(top-bottom);
  svg.setAttribute('viewBox','0 0 440 154');svg.setAttribute('role','slider');svg.setAttribute('tabindex','0');
  svg.setAttribute('aria-label','逐日查看区间涨跌');svg.setAttribute('aria-valuemin',0);svg.setAttribute('aria-valuemax',end);
  for(let v=top;v>=bottom;v-=tick){
   draw('path',{d:'M54 '+y(v)+'H432',class:v?'grid':'base'});
   draw('text',{x:44,y:y(v)+4,'text-anchor':'end'},v+'%');
  }
  for(const i of new Set([0,Math.round(end/2),end]))draw('text',{x:x(i),y:151,'text-anchor':i===0?'start':i===end?'end':'middle'},days[i].slice(5));
  const line=(values,cls)=>draw('path',{class:cls,d:values.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ')});
  if(n)line(index,'benchmark');line(own,'company');
  const cursor=draw('path',{class:'cursor'}),dot=draw('circle',{r:4});
  let active=end;
  function point(i){
   active=Math.min(end,Math.max(0,i));date.textContent=days[active].slice(5);
   a.textContent='本股 '+pct(own[active]);b.textContent='同行 '+pct(index[active]);
   cursor.setAttribute('d','M'+x(active)+' 9V126');dot.setAttribute('cx',x(active));dot.setAttribute('cy',y(own[active]));
   svg.setAttribute('aria-valuenow',active);svg.setAttribute('aria-valuetext',legend.innerText);
  }
  function inspect(e){
   const at=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
   point(Math.round((at.x-54)/378*end));
  }
  svg.onpointerdown=inspect;svg.onpointermove=inspect;
  svg.onpointerleave=e=>{if(e.pointerType==='mouse')point(end);};
  svg.onkeydown=e=>{const i={ArrowRight:active+1,ArrowLeft:active-1,Home:0,End:end}[e.key];if(good(i)){e.preventDefault();point(i);}};
  window.onbeforeprint=()=>point(end);
  host.append(legend,svg,note('以首日收盘为起点。未复权，除权除息会影响涨跌。'+(n?'同行取全段数据完整的其他 '+n+' 只，等权计算。':'暂无完整的同行样本。')));
  point(end);
 }
 function financials(rows){
  const labels=['营业总收入','归母净利润','经营净现金流','加权 ROE','资产负债率','','销售毛利率'];
  const t=table(['指标',...T.years,'年变动'],rows.map(({i,values,change})=>{
   const rate=i>=3;
   const format=v=>!good(v)?'—':rate?fmt(v)+'%':Math.abs(v)>0&&Math.abs(v)<50?fmt(v/10000,4):fmt(v/10000);
   return [labels[i],...values.map(format),sign(change)+format(change).replace('%','')];
  }));
  $('accounts').replaceChildren(t,note('金额单位为亿元。年变动为 2025 年减 2024 年，比例变动单位为百分点。横线表示未收录。'));
 }
 function funding(code){
  const {marginDay,margin,days,block}=T.capital(code,capital),host=$('funding');host.replaceChildren();
  const group=(title,date)=>{const h=node('h3',title);h.append(node('small',date||''));host.append(h);};
  group('融资融券',marginDay);
  if(margin){
   const {net,balance,shortValue,five}=margin;
   for(const [key,v,signed] of [['融资净买入',net,true],['5 日融资净买入',five,true],['融资余额',balance],['融券余额',shortValue]]){
    const p=node('p',key,'pair');p.append(node('b',(signed?sign(v):'')+money(v),signed?tone(v):''));host.append(p);
   }
  }else host.append(note('此期未收录该股的融资融券明细。'));
  group('大宗交易',days?.length?days[0]+' 至 '+days.at(-1):'');
  if(block){
   const p=node('p',block.count+' 笔合计','pair');p.append(node('b',money(block.amount)));host.append(p);
  }else host.append(note('此区间未收录该股的大宗交易。'));
  host.append(note('融资净买入为买入额减偿还额。融券余额和大宗成交额均不能直接表示资金流向。'));
 }
 function stories(code){
  const {notice,news}=T.stories(code,feed),host=$('news');
  host.replaceChildren();
  if(!notice.length)host.append(note('本站暂未收录该股近期公告，可到巨潮资讯核对原文。'));
  const list=[...notice.slice(0,3),...news.slice(0,1)].sort((a,b)=>b.date.localeCompare(a.date));
  for(const x of list){
   const a=link(x.url,'','story');a.target='_blank';a.rel='noopener noreferrer';
   a.append(node('time',x.date),node('small',x.kind==='notice'?'公告':'新闻'),node('span',x.title),node('small',x.source+' ↗'));
   host.append(a);
  }
  if(list.length)host.append(note('按代码匹配，最多列出 3 条公告与 1 条新闻。公告日期可能晚于实际发布时间。'));
 }
 function route(){
  const code=location.hash.slice(1)||'000665',r=db.byCode.get(code);
  $('query').value='';$('query').blur();hide();window.scrollTo(0,0);window.onbeforeprint=null;
  $('report').hidden=true;$('print').disabled=true;
  if(!r){
   document.title='公司速览 · Stock Desk';
   $('status').hidden=false;$('status').replaceChildren('当前名册未收录此代码。请重新搜索，或查看 ',link('#000665','湖北广电 ›'));return;
  }
  const p=T.compare(r,db.groups.find(g=>g.name===r.sector),market.days),rows=T.accounts(code,archives);
  heading(r,p);lead(r,p,rows);peersTable(r,p);financials(rows);funding(r.code);stories(code);
  const sources=['沪深京名册 '+fmt(db.all.length,0)+' 只，'+fmt(db.traded.length,0)+' 只通过收盘核对'];
  if(feed.updated)sources.push('资讯更新于 '+feed.updated.slice(0,16).replace('T',' ')+'（北京）');
  if(capital!==feed.capital)sources.push('资金披露使用备用存档');
  if(T.years.some(y=>!archives[y]))sources.push('部分年度存档加载失败');
  text('coverage',sources.join('。')+'。');
  const stale=(feed.indices?.days?.at(-1)>market.day||Date.now()-Date.parse(market.day+'T15:00:00+08:00')>96*3600000);
  $('status').hidden=!!feed.updated&&!stale;
  text('status',!feed.updated?'资讯未加载，使用本地收盘存档。':stale?'行情为 '+market.day+' 的收盘存档，请注意数据日期。':'');
  $('report').hidden=false;plot(r,p.chart);$('print').disabled=false;
 }
 let active=0;
 function hide(){$('results').hidden=true;$('query').setAttribute('aria-expanded','false');$('query').removeAttribute('aria-activedescendant');}
 function select(i){
  const opts=$('results').children;
  if(!opts.length||!opts[0].id)return;
  active=(i+opts.length)%opts.length;
  for(let j=0;j<opts.length;j++)opts[j].setAttribute('aria-selected',String(j===active));
  $('query').setAttribute('aria-activedescendant',opts[active].id);
  opts[active].scrollIntoView({block:'nearest'});
 }
 function search(){
  const q=$('query'),host=$('results');
  if(!q.value.trim()){hide();return;}
  host.replaceChildren();host.hidden=false;q.setAttribute('aria-expanded','true');q.removeAttribute('aria-activedescendant');
  for(const r of T.lookup(db.all,issuers,q.value)){
   const a=link('#'+r.code,r.name);a.id='hit-'+r.code;a.setAttribute('role','option');a.tabIndex=-1;
   a.append(node('small',r.code+' · '+r.sector));
   a.onclick=()=>{hide();q.value='';q.blur();};host.append(a);
  }
  if(!host.children.length)host.append(note('没有匹配的公司，请更换名称或代码。'));
  select(0);
 }
 async function boot(){
  const load=(path,zip=false)=>readDeskArchive(path,zip).catch(()=>null);
  const latest=fetch('../data/feed.json',{cache:'no-cache',signal:AbortSignal.timeout?.(14000)}).then(r=>r.ok?r.json():{}).catch(()=>({}));
  const [bundle,names,files]=await Promise.all([latest,load('../kit/issuers.json'),Promise.all(T.years.map(y=>load('../market/'+y+'.bin',true)))]);
  feed=bundle;issuers=names||{};archives=Object.fromEntries(T.years.map((y,i)=>[y,files[i]]));
  [market,capital]=await Promise.all([readMarket(feed),feed.capital||load('../capital/seed.bin',true)]);
  db=DeskMarket.build(market);
  const q=$('query'),host=$('results');
  q.disabled=false;q.oninput=search;q.onfocus=search;
  q.onkeydown=e=>{
   if(e.isComposing)return;
   if(e.key==='Escape'){hide();q.value='';return;}
   if(host.hidden)return;
   if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();select(active+(e.key==='ArrowDown'?1:-1));}
   if(e.key==='Enter')host.querySelector('[aria-selected="true"]')?.click();
  };
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.search'))hide();});
  document.addEventListener('focusin',e=>{if(!e.target.closest('.search'))hide();});
  $('print').onclick=()=>window.print();
  addEventListener('hashchange',route);route();
 }
 boot().catch(()=>{ $('status').hidden=false;text('status','暂时无法载入公司资料，请联网后重试。'); });
})();
