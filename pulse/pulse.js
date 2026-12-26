(()=>{
 'use strict';
 const R=window.PulseRules,S=window.EventStudy,root=document.querySelector('#content');
 const nav=[...document.querySelectorAll('nav a')],alerts=document.querySelector('#alerts');
 const text=(tag,cls='',s='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=s;return n;};
 const box=(cls,...kids)=>{const d=text('div',cls);d.append(...kids);return d;};
 const h=(title,small='')=>box('heading',text('h2','',title),text('small','',small));
 const note=s=>text('p','note',s);
 function link(title,url,cls=''){
  const a=text('a',cls,title);
  if(url.startsWith('#')||url.startsWith('../'))a.href=url;
  else{
   try{const u=new URL(url);
    if(!/^https?:$/.test(u.protocol)||u.username||u.password)return text('span','',title);
    a.href=u.href;a.rel='noopener noreferrer';a.target='_blank';
   }catch{return text('span','',title);}
  }
  return a;
 }
 function button(title,fn,cls=''){
  const b=text('button',cls,title);b.onclick=fn;return b;
 }
 function dropdown(items,value,label,change){
  const s=text('select');s.setAttribute('aria-label',label);
  for(const [id,title] of items)s.add(new Option(title,id));
  s.value=value;s.onchange=()=>change(s.value);return s;
 }
 const time=t=>t?.slice(5,16).replace('T',' ').replace('-','/')||'—';
 const amt=v=>(v/100).toFixed(2);
 const percent=v=>(v>0?'+':'')+v.toFixed(2)+'%';
 const change=v=>text('b',v>0?'up':v<0?'down':'',percent(v));
 const stamp=d=>d.slice(5).replace('-','/');
 const stockLink=c=>'../stock/#'+c;
 const stockHash=c=>'#stock/'+c;
 const numeric=c=>/^\d{6}$/.test(c);
 const issue=()=>feed.updated?.slice(0,10);
 let feed={},series=[],names={...R.names},world=[],ready=false,allCodes=[],sampleCodes=[];
 function display(c){return names[c]||c;}
 function briefDate(row,region=true){
  return box('by',text('span','',row.date),link(row.source+' ↗',row.url),...(region?[text('span','',row.region)]:[]));
 }
 function scenario(row,code){
  const content=box('analysis');
  if(!row.effect){content.append(note('仅收录消息。现有规则无法判断它和具体行业的联系。'));return content;}
  content.append(text('p','route',row.industry+'　/　条件推演'),text('p','',code?row.exposure[code]:row.effect));
  if(!code)for(const [c,reason] of Object.entries(row.exposure)){
   const p=text('p','exposure');p.append(link(display(c)+' ›',stockHash(c)),document.createTextNode(reason));content.append(p);
  }
  const check=text('p','watch');check.append(text('b','','还要看什么'),document.createTextNode(row.check));
  const links=box('sources',...row.refs.map(([title,url])=>link(title+' ↗',url)));
  const codes=code?[code]:Object.keys(row.exposure);
  if(codes.some(c=>series.some(s=>s.code===c&&s.rows[0][0]<=row.date&&s.rows.at(-1)[0]>=row.date))){
   links.append(link('对照消息后的走势 →','#test/news/'+encodeURIComponent(row.url)));
  }
  const related=({'原油与航油':'june','关税与贸易':'ev','汽车与电池':'ev','利率与资金':'fed'})[row.theme];
  if(related)links.append(link('同类历史案例 →','#test/'+related));
  content.append(check,links);return content;
 }
 function story(row,open=false,code=''){
  const article=text('article','news');
  const toggle=text('details');toggle.open=open;
  const top=text('summary');
  top.append(text('span','tag',row.theme),text('strong','',row.title));
  if(row.summary&&row.summary!==row.title)top.append(text('span','abstract',row.summary));
  toggle.append(top,scenario(row,code));article.append(toggle,briefDate(row));
  return article;
 }
 function mapBlock(onZone){
  const map=box('atlas'),markers=box('markers',box('coast')),pins=[];
  const count=z=>world.filter(r=>r.region===z).length;
  for(const [z,x,y] of R.zones){
   const num=count(z);
   const pin=button('',()=>onZone(z),'pin'+(num?'':' quiet'));
   pin.setAttribute('aria-label',z+'，'+num+' 条');
   pin.setAttribute('aria-pressed','false');pin.dataset.zone=z;
   pin.style.left=x+'%';pin.style.top=y+'%';
   pin.append(text('i'),text('span','',z+(num?' '+num:'')));pins.push(pin);markers.append(pin);
  }
  const over=box('maphead',text('b','','海外消息分布'),text('span','','近 14 天 · '+world.length+' 条'));
  const foot=box('mapfoot');
  for(const z of ['全部','跨地区']){
   const b=button(z+(z==='全部'?'地区':' '+count(z)),()=>onZone(z));b.dataset.zone=z;
   b.setAttribute('aria-pressed',String(z==='全部'));foot.append(b);pins.push(b);
  }
  foot.append(text('span','','点选地区筛选'));
  map.append(over,markers,foot);
  return {map,pins};
 }
 function worldView(key){
  let zone='全部',theme='',limit=6;
  const gallery=box('mapcol'),list=box('maincol'),shell=box('split',gallery,list);
  const {map,pins}=mapBlock(z=>{zone=z===zone?'全部':z;theme='';limit=6;draw();});
  const info=text('details','method');
  info.append(text('summary','','地图数字怎么读？'),note('按标题中的地点归类，缺少地名时参考发布机构。涉及多个地区或无法定位的消息归到“跨地区”。数字为收录条数，不能衡量风险大小。灰点代表暂无匹配。'),
    link('底图数据 · Natural Earth ↗','https://www.naturalearthdata.com/'));
  const listHead=box('topicline'),summary=box('picks'),stories=box('archive');
  const selected=key&&world.find(r=>r.url===key);
  const alerted=box('deep');
  if(selected)alerted.append(h('从速览打开'),story(selected,true));
  else if(key)alerted.append(note('这条消息已不在滚动收录范围内。'));
  const cat=dropdown([['','所有主题'],...[...new Set(world.map(r=>r.theme))].map(v=>[v,v])],'','按主题筛选',v=>{theme=v;limit=6;draw();});
  const archiveTitle=text('h2'),meter=text('span','counter');
  listHead.append(archiveTitle,meter,cat);
  const current=feed.morning&&feed.morning.asOf?.slice(0,10)===issue()&&Array.isArray(feed.morning.items)?feed.morning:null;
  const eligible=current?R.world(current):world;
  const daily=R.picks(eligible);
  if(!daily.length)daily.push(...eligible.slice(0,3));
  const brief=current?'晨报':'近期焦点';
  const focus=box('quick',h('对照个股','K 线与消息'));
  for(const c of ['601857','601111','000665']){
   const items=R.forStock(feed,c);
   const a=link('',stockHash(c),'quicklink');a.append(text('b','',display(c)),text('span','',items[0]?.theme||'查公司披露'),text('i','','›'));focus.append(a);
  }
  const caption=note('北京时间 '+(feed.updated?.replace('T',' ').slice(0,16)||'—')+' 更新');
  gallery.append(map,caption,info,focus);
  list.append(alerted,summary,listHead,stories);
  function draw(){
   for(const b of pins)b.setAttribute('aria-pressed',String(b.dataset.zone===zone));
   cat.value=theme;
   const overview=zone==='全部'&&!theme;
   summary.hidden=!overview||!daily.length||!!selected;summary.replaceChildren();
   alerted.hidden=!overview||!key;
   if(!summary.hidden){
    summary.append(h(brief,current?time(current.asOf)+' 截止':'按主题选读'));
    for(const [i,r] of daily.entries())summary.append(story(r,i===0));
   }
   const rows=world.filter(r=>(zone==='全部'||r.region===zone)&&(!theme||r.theme===theme));
   archiveTitle.textContent=zone==='全部'?'全部动态':zone+'动态';
   meter.textContent=rows.length+' 条';
   const intro=overview&&(!summary.hidden||selected);
   stories.replaceChildren(...rows.slice(0,limit).map((r,i)=>story(r,!intro&&!i)));
   if(!rows.length){
    stories.append(note('这组条件下还没有收录消息。'),button('查看全部地区和主题',()=>{zone='全部';theme='';draw();},'more'));
   }else if(rows.length>limit){
    const more=button('再看 '+Math.min(10,rows.length-limit)+' 条 ↓',()=>{
     const next=rows.slice(limit,limit+10);more.before(...next.map(r=>story(r)));limit+=next.length;
     if(limit>=rows.length)more.remove();else more.textContent='再看 '+Math.min(10,rows.length-limit)+' 条 ↓';
    },'more');stories.append(more);
   }
  }
  draw();root.append(shell);
 }
 function stockView(arg){
  const c=numeric(arg)?arg:'601857';
  const codes=[...new Set([c,'601857','601111','000665',...allCodes])];
  nav[1].href=stockHash(c);
  const picker=dropdown(codes.map(k=>[k,display(k)+'  '+k]),c,'切换个股',v=>location.hash=stockHash(v));
  const left=box('side'),right=box('maincol');
  left.append(box('pickline',picker,link('看 K 线 ›',stockLink(c))));
  const rows=feed.equities?.[c];
  if(rows?.length>=21){
   const last=rows.at(-1),peak=Math.max(...rows.slice(-20).map(r=>r[2])),start=rows.at(-6)[4];
   const avg=rows.slice(-6,-1).reduce((v,r)=>v+r[5],0)/5;
   const fit=last[4]*100>=start*108&&last[4]*100>=peak*97;
   const stats=box('stats',
    box('',text('small','','近 5 日'),change(S.move(last[4],start))),
    box('',text('small','','距 20 日高点'),change(S.move(last[4],peak))),
    box('',text('small','','相对前 5 日均量'),text('b','',(last[5]/avg).toFixed(2)+'×')));
   left.append(box('bigprice',text('strong','',amt(last[4])),text('span','',last[0]+' 收盘 · 不复权')),stats,
    text('p',fit?'hint high':'hint',fit?'触发追高提醒，点进 K 线回看触发日。':'这一天未触发追高提醒，仍可能下跌。'),
    note('近 5 日涨幅达到 8%，且收盘离近 20 日最高价不超过 3% 时提醒。阈值仅供练习。'));
  }else left.append(note('暂无足够的近期日线。可从个股页查询其他行情来源。'));
  const examples=S.cases.filter(e=>e.codes.includes(c));
  if(examples.length)left.append(h('历史对照'),...examples.map(e=>link(e.date+'　'+e.title+' ›','#test/'+e.id,'caseLink')));
  const matches=R.forStock(feed,c),used=new Set();
  const unique=matches.filter(r=>!used.has(r.theme)&&used.add(r.theme));
  right.append(h('海外消息与'+display(c),'每个主题取最新一条'));
  if(unique.length)right.append(...unique.map((r,i)=>story(r,!i,c)));
  else right.append(text('p','empty','近 14 天没有匹配到明确的海外影响路径。'+(c==='000665'?'可以先查减持、经营业绩和用户变化。':'可以先核对公司自己的公告。')));
  const visited=new Set();
  const local=[...(feed.companyItems||[]),...(feed.items||[])].filter(r=>r.code===c&&['news','notice'].includes(r.kind)&&!visited.has(r.url)&&visited.add(r.url)).sort((a,b)=>b.date.localeCompare(a.date));
  right.append(h('公司披露与报道',local.length?'近期收录':''));
  for(const r of local.slice(0,5)){
   const d=text('details','release');
   d.append(text('summary','',r.title),note(r.summary||'本站仅有索引，详情请核对原文。'));
   right.append(d,briefDate(r,false));
  }
  if(!local.length)right.append(note('暂无收录。'));
  right.append(link('查看全部动态和财报 ›',stockLink(c),'caseLink'));
  root.append(box('split',left,right));
 }
 function chart(paths){
  const fig=box('graph');
  const caption=box('keys');
  const svg=(tag,attributes,label)=>{
   const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
   for(const [k,v] of Object.entries(attributes))el.setAttribute(k,v);
   if(label)el.textContent=label;
   return el;
  };
  const graph=svg('svg',{viewBox:'0 0 360 183',role:'img','aria-label':'相对基准收盘价的累计变化，横轴为各股之后的有效日线序号'});
  const all=paths.flatMap(p=>p.points.map(r=>r.change));
  const unit=Math.max(1,Math.ceil((Math.max(...all)-Math.min(...all))/4));
  const hi=Math.max(unit,Math.ceil(Math.max(...all)/unit)*unit),lo=Math.min(-unit,Math.floor(Math.min(...all)/unit)*unit);
  const x=n=>42+15*n,y=n=>12+140*(hi-n)/(hi-lo);
  for(let i=lo;i<=hi;i+=unit){
   graph.append(svg('line',{x1:42,x2:342,y1:y(i),y2:y(i),class:i?'grid':'zero'}),svg('text',{x:34,y:y(i)+3,'text-anchor':'end'},i+'%'));
  }
  for(const i of [0,5,10,15,20])graph.append(svg('text',{x:x(i),y:174,'text-anchor':'middle'},i?'+'+i:'基准'));
  const cursor=svg('line',{x1:0,x2:0,y1:10,y2:153,class:'cursor'});graph.append(cursor);
  const dots=[];
  for(const [i,p] of paths.entries()){
   const points=p.points.map((r,j)=>x(j)+','+y(r.change)).join(' ');
   const k=text('span','line'+i,display(p.code));
   caption.append(k);
   const dot=svg('circle',{class:'dot line'+i,r:4});
   graph.append(svg('polyline',{class:'line'+i,points}),dot);dots.push(dot);
  }
  const browse=box('browse'),read=box('readout');
  let position=0;
  const count=Math.max(...paths.map(p=>p.points.length))-1;
  const earlier=button('‹',()=>show(position-1)),later=button('›',()=>show(position+1));
  earlier.setAttribute('aria-label','前一个交易日');later.setAttribute('aria-label','后一个交易日');
  const label=text('b');browse.append(earlier,label,later);
  function show(day){
   position=Math.min(count,Math.max(0,day));
   earlier.disabled=!position;later.disabled=position>=count;
   label.textContent=position?'第 '+position+' 个交易日':'基准收盘';
   cursor.setAttribute('x1',x(position));cursor.setAttribute('x2',x(position));read.replaceChildren();
   paths.forEach((p,i)=>{
    const pt=p.points[position],dot=dots[i];dot.style.display=pt?'':'none';
    if(pt){dot.setAttribute('cx',x(position));dot.setAttribute('cy',y(pt.change));}
    read.append(box('readline',text('span','line'+i,display(p.code)),text('small','',pt?.date||''),text('span','',pt?amt(pt.close):''),pt?change(pt.change):text('span','','待更新')));
   });
  }
  const select=e=>{const a=graph.getBoundingClientRect();show(Math.round(((e.clientX-a.left)*360/a.width-42)/15));};
  graph.onpointerdown=e=>{graph.setPointerCapture(e.pointerId);select(e);};
  graph.onpointermove=e=>{if(e.buttons||e.pointerType==='mouse')select(e);};
  read.setAttribute('aria-live','polite');
  show(Math.min(count,5));fig.append(caption,graph,browse,read);return fig;
 }
 function resultTable(paths){
  const table=text('table','outcomes'),head=table.createTHead().insertRow();
  for(const label of ['基准收盘','第 1 日','第 5 日','第 20 日'])head.append(text('th','',label));
  const body=table.createTBody();
  for(const p of paths){
   const row=body.insertRow(),name=row.insertCell();name.append(link(display(p.code),stockLink(p.code)),text('small','',amt(p.base[4])+' 元'),text('small','',p.base[0]));
   for(const j of [1,5,20]){
    const pt=p.points[j],v=row.insertCell();
    if(pt)v.append(change(pt.change),text('small','',stamp(pt.date)));else v.textContent='—';
   }
  }
  return table;
 }
 function testView(key,url,day){
  const match=key==='news'&&world.find(r=>r.url===url);
  const focus=key==='day'&&numeric(url)&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&series.some(s=>s.code===url&&s.rows.some(r=>r[0]===day));
  let item=match?{...match,codes:Object.keys(match.exposure)}:focus?{codes:[url],date:day,title:display(url)+' · 此后 20 日',question:'把这天的收盘价当作起点，先看第 5 天，再看第 20 天。'}:S.cases.find(e=>e.id===key);
  const custom=key==='pick';
  if(!item&&!custom)item=S.cases[0];
  const left=box('case-menu',h('选择事件')),right=box('maincol');
  left.append(...S.cases.map(e=>{
   const a=link('','#test/'+e.id,'caseRow');if(e.id===item?.id&&!match)a.setAttribute('aria-current','true');
   a.append(text('small','',e.date+'　'+e.codes.map(display).join(' / ')),text('b','',e.title));return a;
  }));
  const manual=link('自选股票和日期 ›','#test/pick','caseRow');
  if(custom)manual.setAttribute('aria-current','true');left.append(manual);
  const selected=match?'news':focus?'day':custom?'pick':item.id;
  const choices=S.cases.map(e=>[e.id,stamp(e.date)+'　'+(e.id==='hubei'?'湖北广电追高复盘':e.title)]);choices.push(['pick','自选股票和日期']);
  if(focus)choices.unshift(['day',display(url)+'　'+day]);
  if(match)choices.unshift(['news','近期消息　'+item.title]);
  const select=dropdown(choices,selected,'切换事件',k=>location.hash='#test/'+k);select.className='mobileCases';
  const plot=box('study');
  if(key==='day'&&!focus)right.append(note('这一天已不在可用日线范围内，下方为历史示例。'));
  if(key==='news'&&!match)right.append(note('这条动态已过期，下方为历史示例。'));
  if(item){
   right.append(focus?link(item.date+'　返回个股 K 线 ›',stockLink(url),'caseLink'):briefDate(item,false),text('h2','eventTitle',item.title));
   if(item.question)right.append(text('p','question',item.question));
  }
  right.append(plot);
  let valid,stock;
  function render(date,codes){
   plot.replaceChildren();
   const chosen=codes.map(c=>S.findSeries(custom?[valid[stock.value]]:!focus&&!match?series.filter(s=>s.fixed):series,c,date)).filter(Boolean);
   if(chosen.length!==codes.length)plot.append(note('部分代码在这个日期缺少连续样本，未跨区间拼接。'));
   if(!chosen.length)return;
   if(match&&!chosen.some(p=>p.points.length>1))plot.append(note('沿用最近一根已公布的日线。'));
   if(focus){
    const g=chosen[0],last=g.points.at(-1),low=g.points.reduce((a,b)=>a.close<b.close?a:b);
    if(g.points.length>1)plot.append(text('p','lesson','起点收盘 '+amt(g.base[4])+' 元。到第 '+(g.points.length-1)+' 个交易日，收盘 '+amt(last.close)+' 元（'+percent(last.change)+'）。'+(low.close<g.base[4]?'这段时间最低收盘 '+amt(low.close)+' 元，出现在 '+low.date+'，比起点低 '+Math.abs(low.change).toFixed(2)+'%。':'这段时间收盘价都没有低于起点。')));
   }
   if(chosen.some(p=>p.points.length>1))plot.append(chart(chosen));
   else plot.append(text('p','waiting','消息之后还没有可核对的收盘价。取得新日线后，会陆续显示第 1、5、20 日的变化。'));
   plot.append(resultTable(chosen));
   if(match)for(const p of chosen)plot.append(link('按基准日复盘 · '+display(p.code)+' '+p.base[0]+' ›','#test/day/'+p.code+'/'+p.base[0],'caseLink'));
   if(item?.note)plot.append(text('p','lesson',item.note));
   if(['june','may'].includes(item?.id))plot.append(link('比较另一次同幅度增产 →','#test/'+(item.id==='june'?'may':'june'),'caseLink'));
   plot.append(note(focus?'按所选交易日的收盘价计算。最多展示随后 20 根有效日线，未到期显示为横线。':'基准取事件当日收盘，休市取此前最近收盘。随后按每只股票实际有报价的日线计算，盘中已发生的反应可能没算进去。缺少数据的期限显示为横线。'),
     note('价格未复权，未计分红和交易成本，也未剔除同期大盘涨跌。曲线只能说明同期表现。'));
   const src=box('sources');
   for(const p of chosen)src.append(link(display(p.code)+(p.fixed?' · 学堂样本':' · 近期日线')+' ›',p.fixed?'../learn/#history/'+p.code+'/candle/'+p.base[0]:stockLink(p.code)));
   plot.append(src);
  }
  if(custom){
   valid=series.filter(s=>s.rows.length>1).sort((a,b)=>Number(b.code==='000665')-Number(a.code==='000665'));
   if(!valid.length){right.prepend(note('未取得日线数据。'));root.append(select,box('split',left,right));return;}
   const indexes=valid.map((s,i)=>[String(i),display(s.code)+'　'+s.rows[0][0]+' 至 '+s.rows.at(-1)[0]]);
   const date=text('input');date.type='date';date.setAttribute('aria-label','自选事件日期');
   stock=dropdown(indexes,'0','选择行情区间',()=>reset());
   const form=box('custom',text('label','','股票与样本区间'),stock,text('label','','事件日期'),date);
   function update(){
    if(!date.value||!date.validity.valid){plot.replaceChildren(note('请选择区间内的日期。'));return;}
    render(date.value,[valid[stock.value].code]);
   }
   function reset(){
    const r=valid[stock.value].rows;date.min=r[0][0];date.max=r.at(-1)[0];date.value=r.at(-Math.min(21,r.length))[0];update();
   }
   right.prepend(form);date.onchange=update;reset();
  }else render(item.date,item.codes);
  root.append(select,box('split',left,right));
 }
 function logRow(r,simulation){
  const detail=text('details','trial'),top=text('summary'),up=r.direction==='up';
  const result=r.hit==null?'待验证':r.hit?'命中':'未命中';
  const title=box('trialtitle',text('b','',display(r.code)),text('span','',r.date),text('span',r.hit==null?'pending':'',result));
  top.append(title,text('span','thesis','收盘 '+amt(r.base)+' 元，'+(up?'高于':'低于')+'此前 20 日'+(up?'最高':'最低')+'收盘 '+amt(r.level)+' 元。假设第 5 日收盘'+(up?'高于':'低于')+amt(r.base)+' 元。'));
  const metrics=box('stats');
  for(const n of [1,5,20]){
   const p=r.results[n];metrics.append(box('',text('small','','第 '+n+' 日'),p?change(S.move(p.close,r.base)):text('b','','—'),text('small','',p?p.date+' · '+amt(p.close):'待补齐')));
  }
  detail.append(top,metrics);
  if(r.hit===false){
   const v=r.results[5].close;
   detail.append(note(v===r.base?'第 5 日收盘与基准持平，没有延续。':'第 5 日收盘走向与假设相反。先回看是否很快回到了原区间，再核对公告和除权日。'));
  }
  const examine=box('sources');
  if(series.some(s=>s.code===r.code&&s.rows.some(b=>b[0]===r.date)))examine.append(link('从这一天复盘 ›','#test/day/'+r.code+'/'+r.date));
  detail.append(examine);
  detail.append(box('sources',text('span','',simulation?'历史试算':r.created.slice(0,16).replace('T',' ')+' 记录'),link('看个股 ›',stockLink(r.code))));
  return detail;
 }
 function recordView(simulation){
  const live=Array.isArray(feed.trials)?feed.trials:[];
  const history=()=>sampleCodes.flatMap(c=>S.replay(feed.equities[c],c)).filter(r=>r.hit!==null).sort((a,b)=>b.date.localeCompare(a.date));
  const rows=simulation?history():live,side=box('side'),right=box('maincol');
  const how=text('details','facts');how.open=window.innerWidth>840;
  const swap=box('swap',link('发布后跟踪','#record'),link('历史试算','#record/history'));
  swap.children[+simulation].setAttribute('aria-current','true');
  side.append(swap);
  const toolbar=box('toolbar'),score=box('score'),list=box('observations');
  const select=dropdown([['','全部个股'],...[...new Set(rows.map(r=>r.code))].map(c=>[c,display(c)])],'','按股票筛选',draw);
  const direction=dropdown([['','全部规则'],['up','突破后延续'],['down','跌破后延续']],'','按假设筛选',draw);
  toolbar.append(select,direction);
  side.append(score,note(simulation?'利用当前保留的近期日线回看，只计已满 5 日的历史样本。这里的结果不计入发布后的命中率。':'记录生成后才观察未来日线。只有第 5 日已核对的记录进入分母，持平算未命中。'),
   how);
  how.append(text('summary','','怎样核对？'),text('p','copy','跟踪学堂 14 只股票。收盘高于或低于此前 20 个收盘价时，假设 5 个交易日后仍高于或低于触发日收盘。期间同股不重复记录。'),
   note('第 1 日和第 20 日仅作对照。使用不复权日线，停牌期间按实际报价顺延。消息推演不参与评分。命中率不代表收益率。'),
   link('查看历次公开快照 ↗','https://github.com/siempre-2004/stock-desk/commits/main/data/feed.json','caseLink'));
  right.append(h(simulation?'历史试算':'判断明细',simulation?'非事前记录':'保留最近 240 条'),toolbar,list);
  function draw(){
   const filtered=rows.filter(r=>(!select.value||select.value===r.code)&&(!direction.value||direction.value===r.direction));
   const done=filtered.filter(r=>r.hit!=null),hits=done.filter(r=>r.hit).length;
   score.replaceChildren(text('small','',simulation?'历史 5 日方向命中率':'发布后 5 日方向命中率'),
    text('strong','',done.length?(100*hits/done.length).toFixed(1)+'%':'—'),
    text('p','',hits+' 次命中 / '+done.length+' 次已核对'+(simulation?'':'　·　'+(filtered.length-done.length)+' 次待验证')));
   list.replaceChildren();
   if(!filtered.length)list.append(note('暂无符合条件的记录。'));
   let i=0;
   const more=button('查看更多 ↓',batch,'more');
   function batch(){
    more.remove();
    for(const r of filtered.slice(i,i+10)){const d=logRow(r,simulation);d.open=i===0;list.append(d);i++;}
    if(i<filtered.length)list.append(more);
   }
   batch();
  }
  draw();root.append(box('split',side,right));
 }
 function render(){
  if(!ready)return;
  let [page,arg,link,day]=location.hash.slice(1).split('/');
  let target='';try{target=decodeURIComponent((page==='world'?arg:link)||'');}catch{}
  if(!['world','test','record','stock'].includes(page))page='world';
  root.replaceChildren();
  for(const a of nav)a.hash.split('/')[0]==='#'+page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');
  if(page==='test')testView(arg,target,day);
  else if(page==='record')recordView(arg==='history');
  else if(page==='stock')stockView(arg);
  else worldView(target);
  window.scrollTo(0,0);
 }
 async function get(path){
  const response=await fetch(path,{cache:'no-cache',credentials:'omit',signal:AbortSignal.timeout?.(15000)});
  if(!response.ok)throw new Error(String(response.status));return response.json();
 }
 async function load(){
  const read=path=>get(path).catch(()=>null);
  const [f,samples,issuers]=await Promise.all(['../data/feed.json','../learn/history.json','../learn/names.json'].map(read));
  feed=f?.version===1&&Array.isArray(f.items)?f:{};
  names={...issuers,...R.names};
  world=R.world(feed);
  const quotes=Object.entries(feed.equities||{}).filter(([code,rows])=>numeric(code)&&Array.isArray(rows)&&rows.length);
  allCodes=[...new Set([...Object.keys(R.names),...quotes.map(q=>q[0])])];
  sampleCodes=Object.keys(R.names).filter(c=>feed.equities?.[c]?.length>=21);
  series=[...quotes.map(([code,rows])=>({code,rows})),...(Array.isArray(samples)?samples:[]).map(s=>({code:s.symbol.slice(2),rows:s.rows,fixed:true}))];
  alerts.replaceChildren();
  if(!feed.updated||!Array.isArray(samples)){
   alerts.append(text('span','',!feed.updated?'暂时无法加载资讯，可用已载入的历史样本。':'学堂样本加载失败，近期日线仍可用。'),button('重试',()=>location.reload()));
  }else if(Date.now()-Date.parse(feed.updated)>26*3600000||!feed.status?.world?.fetched){
   alerts.append(text('span','','本轮海外资料未更新或已超过 26 小时，请留意消息日期。'),button('刷新',()=>location.reload()));
  }
  alerts.hidden=!alerts.childNodes.length;
  ready=true;render();
 }
 window.addEventListener('hashchange',render);
 load().catch(()=>{alerts.hidden=false;alerts.replaceChildren(text('span','','读取失败，请稍后重试。'),button('重新加载',()=>location.reload()));});
})();
