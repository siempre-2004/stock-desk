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
 let feed,issuers,market,db,capital,archives,relative,current,span=5;
 const period=n=>n===1?'当日':'近 '+n+' 日';
 const key='stockdesk.feed.follow.v1';
 function watch(){
  const list=JSON.parse(localStorage.getItem(key)||'[]');
  if(!Array.isArray(list))throw Error('列表无法读取');
  return list;
 }
 const matches=v=>v===current.code||v===current.name;
 function sync(){
  if(!current)return;
  let on=false;
  try{on=watch().some(matches);}catch{}
  $('addWatch').setAttribute('aria-pressed',String(on));
  $('addWatch').textContent=on?'✓ 自选':'＋ 自选';
  $('addWatch').setAttribute('aria-label',(on?'从自选移除':'加入自选')+current.name);
 }
 $('addWatch').onclick=()=>{
  try{
   const list=watch(),on=list.some(matches);
   if(!on&&list.length>=40){$('watchNote').textContent='关注已满 40 项，请先在首页整理。';return;}
   localStorage.setItem(key,JSON.stringify(on?list.filter(v=>!matches(v)):[...list,current.code]));
   $('watchNote').textContent=on?'已从本机自选移除。':'已加入本机自选，可在「自选复盘」一起查看。';
   sync();
  }catch{$('watchNote').textContent='无法修改自选，请检查浏览器的本地存储设置。';}
 };
 addEventListener('storage',e=>{if(!e.key||e.key===key){$('watchNote').textContent='';sync();}});
 addEventListener('pageshow',sync);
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
  if(peers.gaps){
   const gap=peers.gaps.at(-1);
   parts.push(period(peers.n)+(Math.abs(gap)<.005?'与同行均值持平':(gap>0?'高于':'低于')+'同行均值 '+fmt(Math.abs(gap))+' 个百分点'));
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
  const a=p.own?.at(-1),b=p.peers?.at(-1),labelDay=p.n===1?'当日':p.n+' 日';
  for(const [label,value,cls] of [[labelDay+'涨跌',pct(a),tone(a)],['成交额',money(r.amount)],['总市值',money(r.cap)],['同行 '+labelDay,pct(b),tone(b)],['市盈率 TTM',fmt(r.pe)],['市净率 MRQ',fmt(r.pb)]]){
   const d=node('div');d.append(node('dt',label),node('dd',value,cls));$('metrics').append(d);
  }
 }
 function peersTable(r,p){
  const {others,n,own,peers,rank,market:all}=p;
  const host=$('peers'),group=$('sector'),daily=n===1;
  group.href='../atlas/#sectors/'+encodeURIComponent(r.sector)+'/'+(daily?'day':'week');
  group.textContent=(daily?'当日':'5 日')+'行业图册 ›';
  const bar=node('div','','standing');
  bar.append(node('span',r.sector+' · '+period(n)),node('b',rank?'第 '+rank+' / '+(others.length+1)+' 名':'暂无排名'));
  host.replaceChildren(bar);
  if(peers&&own){
   const delta=node('div','','differences');
   for(const [title,value] of [['同行相对市场',peers[n]-all[n]],['本股相对同行',own[n]-peers[n]]]){
    const term=node('div');
    term.append(node('span',title),node('b',Math.abs(value)<.005?'0.00':sign(value)+fmt(value),tone(value)),node('small',' 个百分点'));
    delta.append(term);
   }
   host.append(delta);
  }
  const row=({r:x,value})=>[x===r?node('b',r.name):link('#'+x.code+'/'+n,x.name),money(x.cap),node('span',pct(x.day),tone(x.day)),node('span',pct(value),tone(value))];
  const headers=['公司','总市值','当日',n+' 日'];
  const columns=items=>table(daily?headers.slice(0,3):headers,items.map(x=>daily?row(x).slice(0,3):row(x)));
  const distance=({r:x})=>x.cap>0?(r.cap>0?Math.abs(x.cap-r.cap):-x.cap):Infinity;
  const near=[...others].sort((a,b)=>distance(a)-distance(b)).slice(0,3);
  host.append(columns([{r,value:own?.[n]},...near]));
  const why=peers?'均值按其余 '+others.length+' 只有效同行等权计算。':'仅有 '+others.length+' 只有效同行，未满 3 只不算均值和排名。';
  host.append(note((near.length?(r.cap>0?'按总市值接近程度':'按市值从高到低')+'列出 '+near.length+' 家。':'')+why));
  if(others.length>3){
   const full=node('details','','screen'),label=node('summary','查看全部 '+others.length+' 家同行');
   full.append(label);
   full.ontoggle=()=>{
    if(!full.open||full.children.length>1)return;
    const body=node('div','','morePeers');body.tabIndex=0;
    body.append(columns(others));full.append(body);
   };
   host.append(full);
  }
 }
 function plot(r,c){
  const host=$('trend');host.replaceChildren();
  if(!c.own){
   text('period',period(c.n));
   host.append(note('本股在所选区间缺少有效收盘数据。可切换到较短区间，或打开个股详情核对。'),link('../stock/#'+r.code,'个股详情 ›','screen'));
   return;
  }
  const {own,peers:index,market:marketLine,days,n:end}=c;
  text('period',days[0].slice(5)+' 至 '+days[end].slice(5)+' · '+period(end));
  const legend=node('div','','legend'),date=node('span'),a=node('span','','own'),b=node('span','','bench');
  const m=node('span','','broad');legend.append(a);if(index)legend.append(b);legend.append(m);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  function draw(tag,attrs,caption=''){
   const e=document.createElementNS(svg.namespaceURI,tag);
   for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
   e.textContent=caption;svg.append(e);return e;
  }
  const low=Math.min(...own,...(index||[]),...marketLine,-0.5),high=Math.max(...own,...(index||[]),...marketLine,.5);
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
  line(marketLine,'marketLine');if(index)line(index,'benchmark');line(own,'company');
  const cursor=draw('path',{class:'cursor'}),dot=draw('circle',{r:4});
  const focus=node('div','','focusDate screen'),inspectDay=link('','');
  const prev=node('button','‹'),next=node('button','›');
  prev.setAttribute('aria-label','前一交易日');next.setAttribute('aria-label','后一交易日');
  prev.onclick=()=>point(active-1);next.onclick=()=>point(active+1);
  focus.append(prev,date,next,inspectDay);
  const tip=node('p','','gapHint screen');
  let active=end;
  function point(i){
   active=Math.min(end,Math.max(0,i));date.textContent=days[active].slice(5);
   a.textContent='本股 '+pct(own[active]);if(index)b.textContent='同行 '+pct(index[active]);
   m.textContent='市场 '+pct(marketLine[active]);
   inspectDay.href='../stock/#'+r.code+'/'+days[active];
   inspectDay.textContent='核对当天 K 线和消息 ›';
   prev.disabled=!active;next.disabled=active===end;
   const gap=c.gaps?.[active];
   tip.textContent=!good(gap)?'同业样本不足，暂不比较。':!active?'起点为 0%，右移查看哪天开始分化。':
    '截至 '+date.textContent+'，本股累计涨跌幅'+(Math.abs(gap)<.005?'与同行持平。':(gap>0?'高于':'低于')+'同行 '+fmt(Math.abs(gap))+' 个百分点。');
   if(active===c.shift?.i){
    const delta=c.shift.delta;
    tip.textContent+=' 比前一交易日，差值'+(delta>0?'上升了 ':'下降了 ')+fmt(Math.abs(delta))+' 个百分点。';
   }
   cursor.setAttribute('d','M'+x(active)+' 9V126');dot.setAttribute('cx',x(active));dot.setAttribute('cy',y(own[active]));
   svg.setAttribute('aria-valuenow',active);svg.setAttribute('aria-valuetext',days[active]+' '+legend.textContent);
  }
  function inspect(e){
   const at=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
   point(Math.round((at.x-54)/378*end));
  }
  svg.onpointerdown=e=>{if(e.isPrimary&&e.button===0){svg.setPointerCapture(e.pointerId);inspect(e);}};
  svg.onpointermove=e=>{if(svg.hasPointerCapture(e.pointerId)||e.pointerType==='mouse')inspect(e);};

  svg.onkeydown=e=>{const i={ArrowRight:active+1,ArrowLeft:active-1,Home:0,End:end}[e.key];if(good(i)){e.preventDefault();point(i);}};
  let restore=end;
  window.onbeforeprint=()=>{restore=active;point(end);};
  window.onafterprint=()=>point(restore);
  host.append(legend,svg,focus,tip);
  if(c.shift){
   const {i,delta}=c.shift;
   const jump=node('button','','shift screen');
   jump.append(node('b','差值变化最大的一天'),node('span',days[i].slice(5)+'　'+sign(delta)+fmt(delta)+' 个百分点　›'));
   jump.onclick=()=>{point(i);svg.focus({preventScroll:true});};
   jump.title='相对前一个交易日，本股与同行的累计涨跌幅之差变化最多。点击定位到这天。';
   host.append(jump);
  }
  host.append(note((end===1?'当日采用行情涨跌幅。':'起点收盘设为 0%。多日未复权，除权息或停牌沿用价会影响结果。')+'市场为 '+fmt(c.total,0)+' 只有效股票的等权均值，包含本股。'));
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
 let lessons=[];
 function showLessons(){
  const samples=lessons.filter(x=>x.symbol.slice(2)===current?.code);
  const host=$('lessons');
  host.hidden=!samples.length;
  host.replaceChildren();
  for(const {anchor} of samples){
   const day=node('div');
   day.append(node('b',anchor+' · 看线练习'),link('../learn/#history/'+current.code+'/candle/'+anchor,'分步读图 ›'),
    link('../stock/#'+current.code+'/'+anchor,'收盘回看 ›'));
   host.append(day);
  }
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
 function redraw(){
  const p=relative(current,span);
  window.onbeforeprint=window.onafterprint=null;
  for(const b of $('windows').children)b.setAttribute('aria-pressed',String(+b.dataset.days===span));
  heading(current,p);lead(current,p,T.accounts(current.code,archives));peersTable(current,p);plot(current,p);
 }
 for(const n of DeskRelative.spans){
  const b=node('button',n===1?'当日':n+' 日');b.dataset.days=n;
  b.onclick=()=>{
   if(span===n)return;
   span=n;history.replaceState(null,'','#'+current.code+'/'+n);redraw();
  };
  $('windows').append(b);
 }
 function route(){
  const [code,duration]=(location.hash.slice(1)||'000665').split('/'),r=db.byCode.get(code);
  current=r;span=DeskRelative.spans.includes(+duration)?+duration:5;
  $('watchNote').textContent='';
  $('query').value='';$('query').blur();hide();window.scrollTo(0,0);window.onbeforeprint=null;
  $('report').hidden=true;$('print').disabled=true;
  if(!r){
   document.title='公司速览 · Stock Desk';
   $('status').hidden=false;$('status').replaceChildren('当前名册未收录此代码。请重新搜索，或查看 ',link('#000665','湖北广电 ›'));return;
  }
  sync();showLessons();financials(T.accounts(code,archives));funding(r.code);stories(code);
  const sources=['沪深京名册 '+fmt(db.all.length,0)+' 只，'+fmt(db.traded.length,0)+' 只通过收盘核对'];
  if(feed.updated)sources.push('资讯更新于 '+feed.updated.slice(0,16).replace('T',' ')+'（北京）');
  if(capital!==feed.capital)sources.push('资金披露使用备用存档');
  if(T.years.some(y=>!archives[y]))sources.push('部分年度存档加载失败');
  text('coverage',sources.join('。')+'。');
  const stale=(feed.indices?.days?.at(-1)>market.day||Date.now()-Date.parse(market.day+'T15:00:00+08:00')>96*3600000);
  $('status').hidden=!!feed.updated&&!stale;
  text('status',!feed.updated?'资讯未加载，使用本地收盘存档。':stale?'行情为 '+market.day+' 的收盘存档，请注意数据日期。':'');
  $('report').hidden=false;redraw();$('print').disabled=false;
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
   const a=link('#'+r.code+(span===5?'':'/'+span),r.name);a.id='hit-'+r.code;a.setAttribute('role','option');a.tabIndex=-1;
   a.append(node('small',r.code+' · '+r.sector));
   a.onclick=()=>{hide();q.value='';q.blur();};host.append(a);
  }
  if(!host.children.length)host.append(note('没有匹配的公司，请更换名称或代码。'));
  select(0);
 }
 async function boot(){
  const load=(path,zip=false)=>readDeskArchive(path,zip).catch(()=>null);
  load('../learn/history.json?v=5').then(data=>{
   if(!Array.isArray(data))return;
   lessons=data.filter(x=>/^(sh|sz)\d{6}$/.test(x?.symbol)&&/^\d{4}-\d{2}-\d{2}$/.test(x.anchor));
   showLessons();
  });
  const latest=fetch('../data/feed.json',{cache:'no-cache',signal:AbortSignal.timeout?.(14000)}).then(r=>r.ok?r.json():{}).catch(()=>({}));
  const [bundle,names,files]=await Promise.all([latest,load('../kit/issuers.json'),Promise.all(T.years.map(y=>load('../market/'+y+'.bin',true)))]);
  feed=bundle;issuers=names||{};archives=Object.fromEntries(T.years.map((y,i)=>[y,files[i]]));
  [market,capital]=await Promise.all([readMarket(feed),feed.capital||load('../capital/seed.bin',true)]);
  db=DeskMarket.build(market);relative=DeskRelative.create(db,market.days);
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
