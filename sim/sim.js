(()=>{
 'use strict';
 const $=id=>document.getElementById(id),S=window.StockSim,load=window.readDeskArchive;
 const text=(id,v)=>{$(id).textContent=v;};
 const node=(tag,body,cls='')=>{const n=document.createElement(tag);n.textContent=body;n.className=cls;return n;};
 const button=(s,action)=>{const b=node('button',s);b.onclick=action;return b;};
 const fmt=n=>(n/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
 const signed=n=>(n>0?'+':'')+n.toFixed(2)+'%';
 const color=n=>n>0?'up':n<0?'down':'';
 const key='stockdesk.sim.v1';
 const defaults={code:'000665',date:'2026-11-13',capital:100000,term:20};
 let meta,bars,reports,stories,sim,book,games=[],candidate,ok=true;
 const fresh=s=>({code:s.code,date:s.date,capital:s.capital,term:s.term,id:Date.now(),actions:[]});
 const calc=s=>S.create(bars[s.code],meta.days,s);
 const describe=s=>meta.stocks[s.code].name+' · '+s.date;
 function readLocal(){
  try{
   const data=JSON.parse(localStorage.getItem(key)||'[]');
   for(const g of data){
    if(!Number.isSafeInteger(g.id))continue;
    try{calc(g);games.push(g);}catch{}
   }
  }catch{ok=false;}
 }
 function store(){
  try{localStorage.setItem(key,JSON.stringify(games));ok=true;}
  catch{ok=false;}
 }
 function save(){
  // Keep other sessions, including those created in another tab.
  const existing=games.find(g=>g.id===sim.id);
  if(existing&&existing!==sim&&existing.actions.length>=sim.actions.length&&
    JSON.stringify(existing.actions)!==JSON.stringify(sim.actions))sim={...sim,id:Date.now()};
  games=[sim,...games.filter(g=>g.id!==sim.id)];
  store();
 }
 function storage(){
  text('storage',!ok?'本机存储不可用，可导出 CSV 保存。':sim.actions.length?'已在此浏览器保存。清除站点数据前请导出日记。':'第一次操作后将自动保存到本机。请勿输入个人账户资料。');
 }
 function open(s){
  sim=s;
  book=calc(sim);
  $('picker').close();$('journal').close();
  $('pct').selectedIndex=0;
  $('reason').selectedIndex=0;
  $('note').value='';
  // Clear the launch fragment so opening the root later resumes the last session.
  if(location.hash)history.replaceState(null,'',location.pathname+location.search);
  if(s.actions.length)save();
  render();
  window.scrollTo(0,0);
 }
 function choose(){
  $('date').value=sim.date;
  $('company').value=sim.code;
  $('term').value=sim.term;
  $('capital').value=sim.capital;
  qualify();$('picker').showModal();
 }
 function qualify(){
  const code=$('company').value,date=$('date').value,term=Number($('term').value),capital=Number($('capital').value);
  const rows=bars[code],choices=S.anchors(rows,meta.days,term);
  $('start').disabled=true;
  if(!date||!$('date').validity.valid||!choices.length){
   text('eligible','请选取 2021-01-01 至 2026-12-25 内的日期。');return;
  }
  const i=choices.find(i=>rows[i][0]>=date)??choices.at(-1);
  const first=rows[i][0];
  candidate={code,date:first,term,capital};
  const expensive=capital*100<rows[i][4]*(code.startsWith('68')?200:100)+500;
  text('eligible',(date===first?'':'休市、样本不足或跨权益变动，已调整。')+'将从 '+first+' 开始。'+
   (expensive?'按当日收盘估算，资金不足一个买入单位，可提高虚拟资金。':'未完成的记录可在交易日记中继续。'));
  $('start').disabled=false;
 }
 function picker(){
  for(const group of meta.sectors){
   const opt=node('optgroup','');opt.label=group;
   for(const [code,s] of Object.entries(meta.stocks))if(s.sector===group)opt.append(new Option(s.name+' '+code,code));
   $('company').append(opt);
  }
  for(const v of S.TERMS)$('term').add(new Option(v+' 个交易日',v));
  for(const v of S.CAPITAL)$('capital').add(new Option(v/1e4+' 万元',v));
  const quick=[['000665','2025-03-13'],['000665','2026-11-13'],['601857','2025-04-07'],['601111','2025-04-07']];
  for(const [code,date] of quick){
   $('shortcuts').append(button(describe({code,date}),()=>{
    $('company').value=code;$('date').value=date;qualify();
   }));
  }
  for(const id of ['company','date','term','capital'])$(id).oninput=qualify;
  $('random').onclick=()=>{
   const pick=a=>a[Math.floor(Math.random()*a.length)];
   const code=pick(Object.keys(meta.stocks)),rows=bars[code];
   $('company').value=code;
   $('date').value=rows[pick(S.anchors(rows,meta.days,Number($('term').value)))][0];
   qualify();
  };
  $('start').onclick=()=>{qualify();if(!$('start').disabled)open(fresh(candidate));};
  $('choose').onclick=$('setup').onclick=$('next').onclick=choose;
  $('again').onclick=()=>open(fresh(sim));
  $('sessions').onclick=journal;
  $('about').onclick=()=>{$('rules').open=true;$('rules').scrollIntoView();};
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
 }
 function journal(){
  const host=$('games');host.replaceChildren();
  if(!games.length)host.append(node('p','还没有交易日记。完成一次模拟操作后会自动出现。'));
  const books=games.map(calc),h=S.habits(books),habits=$('habits');
  habits.replaceChildren();
  if(h.buys){
   habits.append(node('h3','我的买入习惯'),node('p',games.length+' 次练习中成交买入 '+h.buys+' 次，其中 '+h.chases+' 次发生在追高信号后。'));
   if(h.reasons.length)habits.append(node('small','买入理由　'+h.reasons.map(([k,n])=>k+' '+n+' 次').join('、')));
   if(h.n){
    habits.append(node('p','第 5 次收盘时低于买入价'));
    for(const [label,n,count] of [['追高买入',h.chaseN,h.chaseLower],['其他买入',h.n-h.chaseN,h.lower-h.chaseLower]]){
     const line=node('div','','row');
     line.append(node('span',label),node('b',n?count+' / '+n+' 次':'暂无记录'));habits.append(line);
    }
    habits.append(node('small','买入当天为第 1 天。只统计已揭晓的日期，即使中途已卖出也按股价比较。重复练习会重复计数。'));
   }
  }
  for(const [i,g] of games.entries()){
   const b=books[i],row=node('div','','row');
   const start=button(describe(g),()=>open(g));
   start.append(node('small',(b.done?'已完成':'继续')+' · '+g.actions.length+' / '+g.term+' 日 · '+signed(b.gain)));
   const remove=button('删除',()=>{
    if(!confirm('删除 '+describe(g)+' 的这次练习和日记？'))return;
    games=games.filter(x=>x.id!==g.id);store();
    if(sim.id===g.id){sim=fresh(sim);book=calc(sim);$('note').value='';render();}
    journal();
   });
   row.append(start,remove);host.append(row);
  }
  if(!$('journal').open)$('journal').showModal();
 }
 function context(rows,day){
  const r=Chase.trigger(rows,book.i);
  text('signal','近 5 日 '+signed(r.move)+'，距 20 日高点 '+signed(r.gap)+'，成交量是前 5 日均量的 '+r.volume.toFixed(2)+' 倍。'+
    (r.hit?'符合练习中的追高条件。假如下一个开盘价跳空，你能接受多少波动？':'看看今天的收盘在日内高低点之间的什么位置。'));
  const host=$('news');host.replaceChildren();
  const earnings=(reports[sim.code]||[]).filter(r=>r[1]&&r[1]<day&&r[6]).at(-1);
  const news=S.news(stories,day);
  if(earnings){
   const [period,date,rev,profit,,,id]=earnings;
   news.push({date,title:period+' 定期报告'+(Number.isFinite(profit)&&Number.isFinite(rev)?' · 累计营收 '+(rev/1e8).toFixed(2)+' 亿，归母净利 '+(profit/1e8).toFixed(2)+' 亿元':''),
    source:meta.stocks[sim.code].name,url:'https://data.eastmoney.com/notices/detail/'+sim.code+'/'+id+'.html'});
  }
  if(!news.length)host.append(node('p','暂无此日期前的资料。'));
  for(const r of news.sort((a,b)=>b.date.localeCompare(a.date))){
   if(!/^https:\/\//.test(r.url))continue;
   const a=node('a',r.title);a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';
   a.append(node('small',r.date+'　'+r.source+' ↗'));host.append(a);
  }
 }
 function graph(){
  const curve=$('curve'),series=book.curve;
  if(series.length===1){curve.replaceChildren();return;}
  const changes=series.flatMap(r=>[r.own,r.hold]);
  const max=Math.max(...changes),min=Math.min(...changes);
  const x=i=>3+334*i/(series.length-1),y=v=>max===min?48:9+80*(max-v)/(max-min);
  const line=k=>'<polyline class="'+k+'" points="'+series.map((p,i)=>x(i)+','+y(p[k])).join(' ')+'"/>';
  curve.innerHTML='<svg viewBox="0 0 340 102" aria-hidden="true"><path d="M3 '+y(book.initial)+'h334" stroke="var(--muted)" opacity=".5" stroke-dasharray="3 4"/>'+line('hold')+line('own')+'</svg>';
  const range=node('div','','row');range.append(node('small',sim.date),node('small',series.at(-1).date));curve.append(range);
 }
 function review(){
  const b=book;
  text('relative',Math.abs(b.gap)<.005?'与持有持平':(b.gap>0?'领先 ':'落后 ')+Math.abs(b.gap).toFixed(2)+' 个百分点');
  text('mine','我的收益 '+signed(b.gain));
  text('hold','持有收益 '+signed(b.baseline));
  graph();
  const host=$('stats');host.replaceChildren();
  for(const [key,val] of [['最大回撤',signed(b.drawdown)],['模拟费用',fmt(b.fees)+' 元'],['追高买入',b.chases+' / '+b.buys+' 次买入'],['卖出成交',b.sells+' 次'],['未能成交',b.misses+' 次']]){
   const row=node('div','','row');row.append(node('span',key),node('b',val));host.append(row);
  }
  text('baseline',b.holdEntry?'持有基准从 '+b.holdEntry+' 开盘买入，按相同的模拟规则计费。':'持有基准等待首次可买入的开盘。');
  if(b.done){
   text('verdict','净值较起点'+(b.own>=b.initial?'增加 ':'减少 ')+fmt(Math.abs(b.own-b.initial))+' 元。'+$('relative').textContent+'。'+
    (b.chases?'回看标有「追高」的记录，你当时依据的是价格、成交量还是消息？':!b.buys?'这段时间你没有买入成交。可以换个起点，再对比持有和观望的结果。':'回看交易日记，哪一笔最符合当初的计划？'));
  }
 }
 function execution(r){
  return r.qty?r.status+' '+Math.abs(r.qty)+' 股 × '+fmt(r.open)+' 元，费用 '+fmt(r.fee)+' 元':r.status;
 }
 function records(){
  const host=$('entries');host.replaceChildren();
  for(const r of book.ledger.slice().reverse()){
   const item=node('article',''),head=node('div','','row');
   head.append(node('b',r.day+'　'+({buy:'买入 '+r.pct+'%',sell:'卖出 '+r.pct+'%',wait:'观望'})[r.side]+(r.highEntry?' · 追高':'')),
    node('span',(r.daily>0?'+':'')+fmt(r.daily)+' 元',color(r.daily)));
   item.append(head,node('p',r.reason+(r.note?'　'+r.note:'')),node('small',r.next+'　'+execution(r)+'。收盘资产 '+fmt(r.own)+' 元。'));
   host.append(item);
  }
  $('download').disabled=!book.ledger.length;
  if(!book.ledger.length)host.append(node('p','每次决策都会留下理由、次日成交和当日盈亏。'));
  storage();
 }
 function estimate(){
  const part=parseInt($('pct').value),budget=Math.floor(book.cash*part/100);
  text('buy','买入 '+part+'%');
  text('sell','卖出 '+part+'%');
  text('estimate','买入预算 '+fmt(budget)+' 元。按下一交易日开盘价试算，点击即推进一天。');
 }
 function render(){
  const rows=bars[sim.code],stock=meta.stocks[sim.code],day=rows[book.i][0];
  $('choose').querySelector('strong').textContent=stock.name;
  text('symbol',sim.code+' · '+stock.sector);
  text('day','已过 '+sim.actions.length+' / '+sim.term+' 日');
  text('asof',day+' 收盘');
  $('progress').replaceChildren(...Array.from({length:sim.term},(_,i)=>node('i','',i<sim.actions.length?'past':'')));
  $('desk').hidden=false;$('loading').hidden=true;
  drawEventK($('chart'),rows.slice(0,book.i+1),book.i,1,true);
  text('net',fmt(book.own));
  text('gain',signed(book.gain));$('gain').className=color(book.gain);
  text('cash',fmt(book.cash));text('qty',book.shares.toLocaleString('zh-CN')+' 股');
  const last=book.ledger.at(-1);
  text('status',last?last.next.slice(5)+'　'+execution(last)+'。当日盈亏 '+(last.daily>0?'+':'')+fmt(last.daily)+' 元。':'隐藏后续 K 线。今天做判断，次日开盘模拟成交。');
  $('ticket').hidden=book.done;$('finish').hidden=!book.done;
  $('sell').disabled=!book.shares;$('buy').disabled=!book.cash;
  $('reason').selectedIndex=0;$('note').value='';
  $('wait').textContent=book.shares?'持有一天':'观望一天';
  estimate();context(rows,day);review();records();
 }
 function step(side){
  if(book.done)return;
  const action={side,pct:parseInt($('pct').value),reason:$('reason').value,note:$('note').value.trim()};
  sim={...sim,actions:[...sim.actions,action]};
  book=calc(sim);save();render();
  if(innerWidth<=860)window.scrollTo(0,0);
 }
 function exportCSV(){
  const blob=new Blob([S.toCSV(sim,book)],{type:'text/csv;charset=utf-8'});
  const link=node('a','');link.href=URL.createObjectURL(blob);
  link.download='StockDesk-'+sim.code+'-'+sim.date+'.csv';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),20000);
 }
 async function init(){
  meta=await load('../lab/data/index.json');
  const [data,documents,...news]=await Promise.all([
   Promise.all(meta.sectors.map((_,i)=>load('../lab/data/bars'+i+'.bin',true))),
   load('../lab/earnings.json'),...['context','fed','oil'].map(k=>load('../lab/'+k+'.json'))
  ]);
  bars=Object.assign({},...data);reports=documents;stories=news.flat();
  for(const reason of S.MOTIVES)$('reason').add(new Option(reason));
  picker();readLocal();
  window.addEventListener('storage',e=>{
   if(e.key!==key&&e.key!==null)return;
   games=[];readLocal();
   if($('journal').open)journal();
   if(!games.some(g=>g.id===sim.id)&&sim.actions.length)text('storage','此练习的本地记录已在别处清除，继续操作将重新保存。');
  });
  for(const side of ['buy','sell','wait'])$(side).onclick=()=>step(side);
  $('pct').onchange=estimate;$('download').onclick=exportCSV;
  const companyOnly=location.hash.slice(1);
  if(/^\d{6}$/.test(companyOnly)&&meta.stocks[companyOnly]){
    const rows=bars[companyOnly],possible=S.anchors(rows,meta.days,defaults.term);
    const i=possible.find(j=>rows[j][0]>=defaults.date)??possible.at(-1);
    if(i!=null){open(fresh({...defaults,code:companyOnly,date:rows[i][0]}));return;}
  }
  const match=location.hash.match(/^#(\d{6})\/(\d{4}-\d{2}-\d{2})$/);
  if(match&&meta.stocks[match[1]]){
   const custom=fresh({...defaults,code:match[1],date:match[2]});
   if(S.anchors(bars[custom.code],meta.days,custom.term).some(i=>bars[custom.code][i][0]===custom.date)){
    open(custom);return;
   }
   open(fresh(defaults));choose();$('company').value=custom.code;$('date').value=custom.date;qualify();return;
  }
  open(games[0]||fresh(defaults));
 }
 init().catch(()=>{
  $('desk').hidden=true;$('loading').hidden=false;
  text('loading','练习资料未能完整读取。请检查网络或使用支持 gzip 的新版浏览器。');
  $('loading').append(button('重新读取',()=>location.reload()));
 });
})();
