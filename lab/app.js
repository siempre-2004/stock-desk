(()=>{
 'use strict';
 const E=window.LabEngine,root=document.getElementById('lab'),alert=document.getElementById('alerts');
 const nav=[...document.querySelectorAll('nav a')];
 const n=(tag,cls='',s='')=>{const a=document.createElement(tag);a.className=cls;a.textContent=s;return a;};
 const box=(cls,...nodes)=>{const a=n('div',cls);a.append(...nodes);return a;};
 const muted=s=>n('p','note',s);
 const sub=(s,d='')=>box('sub',n('h3','',s),n('small','',d));
 function a(url,s,cls=''){
  const v=n('a',cls,s);
  if(url.startsWith('#')||url.startsWith('../'))v.href=url;
  else if(/^https:\/\//.test(url)){v.href=url;v.target='_blank';v.rel='noopener noreferrer';}
  return v;
 }
 function btn(s,fn,cls=''){const b=n('button',cls,s);b.onclick=fn;return b;}
 function select(label,choices,value,onchange){
  const sl=n('select');sl.setAttribute('aria-label',label);
  for(const [k,s] of choices)sl.add(new Option(s,k));sl.value=String(value);
  sl.onchange=()=>onchange(sl.value);return sl;
 }
 const format=k=>k.toLocaleString('zh-CN');
 const pct=v=>v==null?'—':(v*100).toFixed(1)+'%';
 const delta=v=>v==null?'—':(v>0?'+':'')+v.toFixed(2)+'%';
 const tone=v=>v>0?'up':v<0?'down':'';
 const direction=v=>v===1?'涨':v===-1?'跌':'平';
 const price=v=>v==null?'—':(v/100).toFixed(2);
 const tag=e=>e.group==='fed'?'美联储':e.group==='oil'?'原油供应':e.topic;
 const labels={combo:'新闻 + K 线',price:'只看 K 线',news:'只看新闻',up:'始终猜涨',down:'始终猜跌'};
 const ranges=[['all','全部年份'],['late','2024–2026'],['early','2021–2023'],...Array.from({length:6},(_,i)=>[String(2026-i),String(2026-i)+' 年'])];
 const types=[['all','两类消息'],['fed','美联储'],['oil','原油供应']];
 const st={range:'all',type:'all',sector:'all',code:'all',period:5,equal:false,outcome:'all',eventType:'all',q:'',eventYear:'all'};
 const within=(date,range)=>range==='all'||(range==='late'?date>='2024':range==='early'?date<'2024':date.startsWith(range));
 let db,meta,all,stocks,ready=false,rolling,view,seen,labStudy;
 const lookup=c=>stocks.get(c);
 function show(){
  if(!ready)return;
  const [page,code,id,practice]=location.hash.slice(1).split('/');
  view=page==='model'?'risk':['score','events','case','rows','risk'].includes(page)?page:'score';
  for(const l of nav)l.hash.split('/')[0]==='#'+view?l.setAttribute('aria-current','page'):l.removeAttribute('aria-current');
  root.replaceChildren();
  if(view==='risk')labStudy.screen(root,page,code,id);
  else if(view==='case')inspect(code,id,practice==='practice');
  else if(view==='events')events();
  else if(view==='rows')log();
  else score();
 }
 function horizon(){
  const d=box('steps');
  d.setAttribute('role','group');d.setAttribute('aria-label','核对期限');
  for(const v of [1,5,20]){
   const b=btn(v+' 日',()=>{if(st.period!==v){
    st.period=v;all=E.run(db,v);rolling=null;show();
   }});b.setAttribute('aria-pressed',String(v===st.period));d.append(b);
  }
  return d;
 }
 const setFilter=(key,v)=>{st[key]=v;if(key==='sector')st.code='all';show();};
 const choices=()=>db.stocks.filter(r=>st.sector==='all'||st.sector===r.sector);
 function filters(){
  const f=box('filters',
    select('按年份筛选',ranges,st.range,v=>setFilter('range',v)),
    select('按新闻筛选',types,st.type,v=>setFilter('type',v)),
    select('按行业筛选',[['all','全部行业'],...meta.sectors.map(s=>[s,s])],st.sector,v=>setFilter('sector',v)),
    select('按股票筛选',[['all','全部股票'],...choices().map(r=>[r.code,r.name+' '+r.code])],st.code,v=>setFilter('code',v)));
  return f;
 }
 const passStock=r=>(st.sector==='all'||st.sector===r.sector)&&(st.code==='all'||r.code===st.code);
 const filtered=(ignoreYear=false)=>all.filter(r=>r.signal&&passStock(r)&&(st.type==='all'||r.e.group===st.type)&&(ignoreYear||within(r.e.date,st.range)));
 const reset=()=>{Object.assign(st,{sector:'all',code:'all',range:'all',type:'all',outcome:'all'});show();};
 function noteMethod(s){
  const d=n('details','why');
  d.append(n('summary','','怎么算的？哪些样本没算？'),
    n('p','','以消息日期之后的首个 A 股交易日收盘为起点。美联储日期已转北京时间，其他消息用来源标注日。只用截至起点的价格，比较第 '+st.period+' 个交易日的收盘高低。平盘都算未命中。'),
    n('p','','只看 K 线时，假设此前 5 日涨跌方向延续。只看新闻时，假设降息对应上涨、加息对应下跌。产油国收紧供应时假设油气和油服上涨、航空下跌，放松供应时反过来。均为待检验的假设。'),
    n('p','','组合规则投三票，分别看近 5 日涨跌、收盘在 20 日均线上方还是下方、新闻假设。按多数定方向，打平沿用近 5 日方向。'),
    n('p','','仅给利率发生变化的例会和选录的供应消息评分。收紧包括延长减产，放松包括按计划增产。没有衡量市场预期。政策生效、实际供需和消息发布时间可能不同。'),
    n('p','','同一股票的检验区间不重叠，按时间保留先出现的记录，再做页面筛选。起点前 19 日到目标日跨除权息或有缺失的样本事后剔除。'),
    muted('本次剔除 '+Object.values(s.excluded).reduce((a,b)=>a+b,0)+' 条。'+
      (Object.keys(s.excluded).length?Object.entries(s.excluded).map(([key,q])=>key+' '+q).join('、')+'。':'')+'计入的结果中有 '+s.flat+' 条平盘。'),
    muted('手选股票与事件存在选择偏差和幸存者偏差。同一次消息涉及的多只股票可能一起波动。各年度均为历史复盘，没有独立实盘验证。'));
  return d;
 }
 function heading(title){
  return box('sub lead',n('h2','',title),horizon());
 }
 function rateChart(s){
  const frame=box('rates');
  for(const k of E.methods){
   const v=s.values[k],line=box('track',n('i'));line.firstChild.style.width=(100*v.rate)+'%';
   const count=st.equal?'':format(v.hits)+' / '+format(s.count);
   frame.append(box('rate '+k,box('measure',n('span','',labels[k]),n('small','',count)),line,n('b','',pct(v.rate))));
  }
  return frame;
 }
 function years(data){
  const t=n('table','annual'),head=t.createTHead().insertRow();
  for(const label of ['年份','组合','K 线','新闻','样本'])head.append(n('th','',label));
  const body=t.createTBody();
  for(let year=2026;year>=2021;year--){
   const y=String(year),s=E.summarize(data.filter(r=>r.e.date.startsWith(y)),st.equal);
   const tr=body.insertRow();if(st.range===y)tr.className='here';
   tr.insertCell().append(btn(y,()=>{setFilter('range',st.range===y?'all':y);scrollTo(0,0);}));
   for(const k of ['combo','price','news'])tr.insertCell().textContent=pct(s.values[k].rate);
   tr.insertCell().textContent=format(s.count);
  }
  return t;
 }
 function rollingScore(){
  const d=n('details','why rolling');d.append(n('summary','','连续日线也能预测吗？'));
  d.addEventListener('toggle',()=>{
   if(!d.open||d.children.length>1)return;
   rolling??=E.continuous(db,st.period);
   const slice=rolling.filter(r=>passStock(r)&&within(r.date,st.range));
   const hits=slice.filter(r=>r.hit).length;
   d.append(sub('20 日收盘突破试算',slice.length?pct(hits/slice.length):'—'),
    n('p','',format(slice.length)+' 条记录，'+format(hits)+' 条命中。收盘突破或跌破此前 20 个收盘价的范围时，假设第 '+st.period+' 日继续同向。'),
    muted('这里用连续日线，不限定新闻日。沿用年份、股票和行业筛选，剔除区间内除权息、缺失和同股重叠的记录。与上面的事件组分开计算。'),a('../pulse/#record','查看发布后跟踪 ›','goLab'));
  });return d;
 }
 function score(){
  const data=filtered(),s=E.summarize(data,st.equal),v=s.values;
  const weighting=select('计分方式',[['stock','逐条计分'],['event','每个事件等权']],st.equal?'event':'stock',v=>setFilter('equal',v==='event'));
  const main=box('results',heading('方向命中率'),filters());
  const more=box('moreInfo');
  root.append(box('duo',main,more));
  if(s.count){
   const gap=(v.combo.rate-v.price.rate)*100;
   const wording=Math.abs(gap)<.05?'与只看 K 线相近':('比只看 K 线'+(gap>0?'高 ':'低 ')+Math.abs(gap).toFixed(1)+' 个百分点');
   const rate=box('metric',n('span','','新闻 + K 线 · 第 '+st.period+' 日'),n('strong','',pct(v.combo.rate)),n('p','',wording));
   const scoring=box('scope',n('small','',format(s.count)+' 条样本 · '+s.events+' 个事件'),weighting);
   main.append(rate,scoring,rateChart(s),
     muted(st.equal?'每条消息先算股票命中率，再对事件取平均。':'一只股票遇到一条消息算一条。同一消息下的股票可能同涨同跌。切换计分方式可以减少重复影响。'));
   if(s.events<15)main.append(n('p','warning','只有 '+s.events+' 个事件，少数结果就可能大幅改变比例。'));
   main.append(a('#rows','核对每条判断和实际收盘价　›','goLab'));
  }else{
   main.append(n('p','empty',st.type==='oil'?'原油供应只对油气与油服、航空运输两组打分。该筛选下没有有效样本。':'这些条件下没有足够的样本。'),btn('清除筛选',reset,'goLab'));
  }
  main.append(a('#model','新 · 五项指标加入后，跨年验证准了吗？　›','goLab'),noteMethod(s));
  more.append(sub('历年对照','点年份筛选'),years(filtered(true)),muted('表中固定显示六年，沿用当前行业、股票、期限和消息类型。'));
  if(s.count){
   const shared=s.changed-s.improved-s.worsened;
   more.append(sub('新闻改变了多少判断？'),n('p','',s.changed?'与只看 K 线相比，组合改变了 '+s.changed+' 次方向，其中 '+s.improved+' 次由错变对，'+s.worsened+' 次由对变错。'+(shared?'其余 '+shared+' 次收平。':''):'这组样本中，组合和 K 线的判断完全相同。'),
     muted('这是逐条对照，改判也包含 20 日均线的影响。新闻需与均线方向一致，才会推翻 5 日涨跌方向。'));
  }
  if(s.events>1){
   const checks=E.sensitivity(data,st.equal),lo=checks[0],hi=checks.at(-1);
   const pts=x=>(x>=.005?'+':'')+(Math.abs(x)<.005?0:x).toFixed(2);
   const d=n('details','why sensitivity');
   d.append(n('summary','','去掉一条消息，结论还成立吗？'),
    n('p','','依次去掉每个事件涉及的全部股票，保留其余样本。重算 '+s.events+' 次后，组合命中率减去只看 K 线的命中率，差值介于 '+pts(lo.gap)+' 和 '+pts(hi.gap)+' 个百分点之间。'),
    muted(lo.gap<0&&hi.gap>0?'去掉不同事件，领先的一方会互换。这个范围只衡量单个事件的影响。':'这是对单个事件影响的检查，无法推断未来的命中率。'));
   for(const {item,gap} of [lo,hi])d.append(a(eventLink(item),'去掉 '+item.e.date+' 的'+tag(item.e)+'消息后为 '+pts(gap)+' 个百分点 · 看原事件 ›','goLab'));
   more.append(d);
  }
  more.append(rollingScore(),sub('带着问题看图'),a('#case/601857/oil-2025-05-03','同一次增产，油企和航司如何走？　›','goLab'),
    a('#case/000665/day-2026-11-13/practice','逐日练习 · 湖北广电放量收高后怎么走？　›','goLab'),
    muted('2021 至 2026 年 · 10 个行业组 · 60 只股票。历史复盘不代表未来表现。'));
 }
 function eventLink(r){return '#case/'+r.code+'/'+r.e.id;}
 const suggested=e=>e.group==='oil'?'601857':e.group==='fed'?'000665':({'航运':'600798','半导体':'300604','汽车':'603348','能源':'603619','外贸':'603558'})[e.topic]||'601857';
 function events(){
  const aside=box('aside',n('h2','','国际事件'),muted('共 '+db.papers.length+' 条 · 选一条消息，回到当时的日 K 线。'));
  const panel=box('maincol'),search=n('input','search');
  search.type='search';search.placeholder='搜索标题或来源，如红海、芯片、降息';search.setAttribute('aria-label','搜索事件');search.value=st.q;
  const topics=[['all','所有主题'],['fed','美联储'],['oil','原油供应'],...Array.from(new Set(db.papers.filter(e=>e.topic).map(e=>e.topic))).map(t=>[t,t])];
  const controls=box('pair',select('事件年份',ranges,st.eventYear,v=>{st.eventYear=v;draw();}),select('事件主题',topics,st.eventType,v=>{st.eventType=v;draw();}));
  const counts=n('p','note'),list=box('list');
  function draw(){
   const items=db.papers.filter(e=>within(e.date,st.eventYear)&&(st.eventType==='all'||e.group===st.eventType||e.topic===st.eventType)&&
     (e.title+e.source+tag(e)+e.date).toLowerCase().includes(st.q.trim().toLowerCase())).reverse();
   counts.textContent='找到 '+items.length+' 条，按来源日期倒序';
   list.replaceChildren();
   for(const e of items){
    const ref=a('#case/'+suggested(e)+'/'+e.id,'','event');
    ref.append(n('small','',e.date+'　'+tag(e)+' · '+(e.signal?'有方向假设':'看图对照')),n('b','',e.title),n('span','',e.source+'　›'));list.append(ref);
   }
   if(!items.length)list.append(btn('清除筛选',()=>{st.eventType=st.eventYear='all';st.q='';show();},'goLab'));
  }
  search.oninput=()=>{st.q=search.value;draw();};
  aside.append(search,controls,counts,muted('收录美联储例会、产油国供应公告与贸易、航运、科技等新闻。没有单一方向假设的事件仅供对照，不计入命中率。'));
  panel.append(list);draw();root.append(box('duo eventView',aside,panel));
 }
 function saveCSV(lines,name){
  const escape=x=>'"'+String(x??'').replaceAll('"','""')+'"';
  const csv=lines.map(r=>r.map(escape).join(',')).join('\r\n');
  const blob=new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}),anchor=n('a');
  anchor.href=URL.createObjectURL(blob);anchor.download=name+'.csv';anchor.click();setTimeout(()=>URL.revokeObjectURL(anchor.href),6000);
 }
 function exportLog(rows){
  const header=['事件日','来源','事件','链接','股票','代码','行业','基准日','基准收盘元','第几日','核对日','核对收盘元','K线','消息','20日均线票','综合','实际','综合命中','剔除说明'];
  saveCSV([header,...rows.map(r=>[r.e.date,r.e.source,r.e.title,r.e.url,lookup(r.code).name,(r.code.startsWith('6')?'SH':'SZ')+r.code,r.sector,r.baseDay,price(r.base),st.period,r.end,price(r.close),
    ...(r.reason?['','','','','','']:[r.price,r.news,r.ma,r.combo,r.actual].map(direction).concat(r.actual===r.combo?'是':'否')),r.reason])],'StockDesk-'+st.period+'d');
 }
 function log(){
  const head=box('aside',heading('逐笔明细'),filters()),panel=box('maincol');
  const options=[['all','计分样本'],['right','组合命中'],['wrong','组合未命中'],['flip','组合改判'],['skip','被剔除']];
  const rows=filtered().filter(r=>st.outcome==='skip'?r.reason:!r.reason&&(st.outcome==='all'||(st.outcome==='flip'?r.combo!==r.price:(r.combo===r.actual)===(st.outcome==='right')))).sort((a,b)=>b.e.date.localeCompare(a.e.date)||a.code.localeCompare(b.code));
  const type=select('筛选核对结果',options,st.outcome,v=>setFilter('outcome',v));
  const exp=btn('导出 CSV ↓',()=>exportLog(rows),'download');exp.disabled=!rows.length;
  head.append(box('pair',type,exp),muted('共 '+format(rows.length)+' 条。按事件日期倒序排列。点进单条可查看原文、判断依据与真实 K 线。'),a('#score','回到命中率 ›','goLab'));
  let i=0;
  function batch(){
   next.remove();
   for(const r of rows.slice(i,i+25)){
    const item=a(eventLink(r),'','result-row');
    const result=r.reason||(r.actual===r.combo?'命中':'未命中');
    item.append(box('line',n('b','',lookup(r.code).name),n('small','',r.e.date),n('span','flag',result+' ›')),
     n('p','',r.e.title));
    if(!r.reason)item.append(box('line',n('small','','K 线判'+direction(r.price)+' · 消息判'+direction(r.news)+' · 组合判'+direction(r.combo)),n('b',tone(r.change),delta(r.change))));
    panel.append(item);i++;
   }
   if(i<rows.length)panel.append(next);
  }
  const next=btn('继续看 ↓',batch,'more');batch();
  if(!rows.length)panel.append(muted('没有符合条件的判断。'),btn('清除筛选',reset,'goLab'));
  root.append(box('duo',head,panel));
 }
 function inspect(request,id,practice){
  const stock=lookup(request)||lookup('601857'),{code,rows}=stock;
  let e=db.papers.find(t=>t.id===id),i;
  if(/^day-\d{4}-\d{2}-\d{2}$/.test(id)){
   const day=id.slice(4);
   if(day>='2021-01-01'&&day<=meta.end)i=indexAtOrBefore(rows,day);
  }
  if(!e&&i==null){
   const group=['航空运输','油气与油服'].includes(stock.sector)?'oil':'fed';
   const sample=db.papers.find(t=>t.id===(group==='oil'?'oil-2025-05-03':'fed-2024-09-19'));
   const closest=all.filter(row=>row.e.group===group&&row.code===code&&!row.reason)
    .sort((x,y)=>Math.abs(x.e.anchor-sample.anchor)-Math.abs(y.e.anchor-sample.anchor));
   e=closest[0]?.e||sample;
  }
  const r=e&&all.find(o=>o.code===code&&o.e.id===e.id);
  if(e)i=r.i;
  const key=e?.id||'day-'+rows[i][0];
  seen='#case/'+code+'/'+key;
  const mode=()=>practice?'/practice':'';
  nav[2].href=seen+mode();
  const go=(c,k)=>{location.hash='#case/'+c+'/'+k+mode();};
  const panel=box('paper'),left=box('pickers'),chart=box('candles');
  const pick=select('切换股票',db.stocks.map(s=>[s.code,s.name+' '+s.code]),code,v=>go(v,key));
  const when=select('切换新闻',[['pick','自选日期'],...db.papers.slice().reverse().map(t=>[t.id,t.date+'　'+t.title])],e?key:'pick',v=>{
   go(code,v==='pick'?'day-'+(rows[i]?.[0]||meta.end):v);
  });
  const date=n('input');date.type='date';date.setAttribute('aria-label','按日期定位');date.min='2021-01-01';date.max=meta.end;date.value=rows[i]?.[0]||r?.baseDay||meta.end;
  date.onchange=()=>{if(date.value&&date.validity.valid)go(code,'day-'+date.value);};
  left.append(box('sub',pick,horizon()),box('pickDate',when,date));
  if(e){
   const source=a(e.url,e.source+' ↗','original');
   left.append(box('sourceRow',n('span','',e.date+' · '+tag(e)),source),n('h2','eventHead',e.title));
   if(e.question)left.append(n('p','question',e.question));
  }else{
   left.append(sub('自选基准日',stock.sector),muted('按所选日收盘定位，休市时取之前最近的交易日。自选日期不计入评分。'));
  }
  if(e?.group==='oil'){
   const pair=stock.sector==='航空运输'?'601857':'601111';
   left.append(a('#case/'+pair+'/'+key+mode(),'同一事件，切到'+lookup(pair).name+'　›','switchCo'));
  }
  const detail=box('diagnosis'),right=box('chartSide',chart,detail);
  panel.append(left,right);root.append(panel);
  if(i==null){
   chart.append(muted((r?.baseDay||'基准日')+' 没有该股日线，本条不计分。可以选择其他日期或查看同一消息下的其他股票。'),
    a('#case/'+code,'查看这只股票的有效案例 ›','goLab'));
  }else{
   window.drawEventK(chart,rows,i,st.period,practice,active=>{
    practice=active;
    const route=seen+mode();nav[2].href=route;
    history.replaceState(null,'',route);
    left.querySelectorAll('a.switchCo').forEach(link=>link.hash=link.hash.replace('/practice','')+mode());
    panel.querySelectorAll('a.relatedDay').forEach(link=>link.hash=link.hash.replace('/practice','')+mode());
   });
   const target=rows[i+st.period],base=rows[i];
   const info=box('reviewTokens');
   if(r&&!r.reason){
    info.append(sub('三票怎样得到结论？',r.baseDay+' 收盘'));
    for(const [label,value,t] of [
     ['近 5 日',r.price,price(r.prior)+' → '+price(r.base)+' 元'],
     ['20 日均线',r.ma,'收盘 '+price(r.base)+' 元 · 均线 '+price(r.avg)+' 元'],
     ['新闻',r.news,e.group==='fed'?(e.signal===1?'降息':'加息'):(e.signal===1?'供应收紧':'供应放松')+' · '+stock.sector]]){
     info.append(box('vote',n('span','',label),n('small','',t),n('b',tone(value),direction(value))));
    }
    info.append(n('p','decision','组合假设第 '+st.period+' 日收盘'+(r.combo>0?'高于':'低于')+'基准价 '+price(r.base)+' 元。'));
   }else if(r)info.append(muted(r.reason==='只作对照'?'这条消息对该股没有预设方向，只对照行情，不计入命中率。':'不计入本次评分，原因是'+r.reason+'。图上的相对日数只计算个股有成交的日线。'));
   if(target){
    const m=100*(target[4]-base[4])/base[4],score=r&&!r.reason?(r.combo===r.actual?' · 命中':' · 未命中'):'';
    const result=box('truth',sub('第 '+st.period+' 日'+score,target[0]),box('line',n('span','',price(base[4])+' 元 → '+price(target[4])+' 元'),n('strong',tone(m),delta(m))));
    if(rows.slice(i+1,i+1+st.period).some(row=>row[6]))result.append(muted('这段时间有权益变动，未复权涨跌不可直接当作投资收益。'));
    info.append(result);
   }
   detail.append(info);
   if(i>=19)labStudy.snapshot(detail,stock,i);
  }
  const download=btn('导出该股日线 ↓',()=>{
   saveCSV([['日期','开盘','最高','最低','收盘','成交量','权益标记'],...rows.filter(r=>r[0]>='2021-01-01').map(r=>[r[0],...r.slice(1,5).map(price),r[5],r[6]||0])],code+'-2021-2026');
  },'download');
  const links=box('pair',a('../stock/#'+code,'返回个股详情 ›','switchCo'),download);
  const neighbors=db.papers.filter(t=>t!==e).sort((x,y)=>Math.abs(x.anchor-(e?.anchor??db.days.indexOf(rows[i][0])))-Math.abs(y.anchor-(e?.anchor??db.days.indexOf(rows[i][0])))).slice(0,4);
  const extra=box('neighbors',links,muted('价格未复权，成交量按股记录。逐日核对新浪财经与腾讯行情的开高低收和成交量。事件取发布日期之后的首个 A 股交易日收盘为基准。'),sub('同期还有什么消息？'));
  for(const t of neighbors)extra.append(a('#case/'+code+'/'+t.id+mode(),t.date+'　'+t.title,'relatedDay'));
  panel.append(extra);
 }
 function indexAtOrBefore(rows,date){
  let l=0,r=rows.length;
  while(l<r){const m=(l+r)>>1;if(rows[m][0]<=date)l=m+1;else r=m;}
  return l?l-1:null;
 }
 const get=window.readDeskArchive;
 async function start(){
  alert.hidden=false;
  const [index,fed,oil,other]=await Promise.all(['data/index.json','fed.json','oil.json','context.json'].map(p=>get(p)));
  meta=index;
  let done=0;
  const parts=await Promise.all(meta.sectors.map(async(_,i)=>{
    const data=await get('data/bars'+i+'.bin',true);
    if(!alert.querySelector('button'))alert.textContent='正在读取日线　'+(++done)+' / '+meta.sectors.length;return data;
  }));
  db=E.prepare(meta,Object.assign({},...parts),[...fed,...oil,...other]);
  all=E.run(db,st.period);stocks=new Map(db.stocks.map(s=>[s.code,s]));
  labStudy=window.riskViews({db,n,a,box,btn,select,muted,pct,delta,tone,price,sub,saveCSV,ranges,within});
  ready=true;alert.hidden=true;show();
 }
 window.addEventListener('hashchange',()=>{show();window.scrollTo(0,0);});
 start().catch(err=>{
   alert.hidden=false;alert.replaceChildren(n('span','','资料未完整加载，暂不显示统计。'+err.message),btn('重试',()=>location.reload()));
 });
})();
