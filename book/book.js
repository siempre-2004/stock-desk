(()=>{
 'use strict';
 const $=id=>document.getElementById(id),S=StockSim,P=Portfolio,load=readDeskArchive;
 const key='stockdesk.book.v1',home={codes:['000665','601111','601857'],date:'2025-03-13',term:20,capital:100000};
 const node=(tag,text='',cls='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;};
 const button=(text,fn)=>{const b=node('button',text);b.onclick=fn;return b;};
 const text=(id,v)=>{$(id).textContent=v;};
 const row=(...items)=>{const d=node('div','','row');d.append(...items);return d;};
 const fmt=v=>(v/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
 const amount=v=>(v>0?'+':'')+fmt(v);
 const rate=v=>(v>0?'+':'')+v.toFixed(2)+'%';
 const shade=v=>v>0?'up':v<0?'down':'';
 const color=(id,v,label)=>{text(id,label);$(id).className=shade(v);};
 const name=c=>meta.stocks[c].name;
 const from=s=>({id:Date.now(),codes:s.codes.slice(),capital:s.capital,term:s.term,date:s.date,actions:[]});
 let meta,bars,book,session,focus=0,games=[],ok=true,candidate=null,stockSelects=[],ticket=[];
 const replay=s=>P.replay(bars,meta.days,s);
 function read(){
   try{
     const a=JSON.parse(localStorage.getItem(key)||'[]');
     games=a.filter(s=>{
       if(!Number.isSafeInteger(s?.id)||s.id<=0)return false;
       try{replay(s);return true;}catch{return false;}
     });ok=true;
   }catch{ok=false;}
 }
 function store(){
   try{localStorage.setItem(key,JSON.stringify(games));ok=true;}catch{ok=false;}
 }
 function storage(){
   text('storage',!ok?'无法保存到本机，请导出 CSV。':session.actions.length?'练习已保存在此浏览器。':'首次推进后保存在此浏览器。请勿写入账户资料。');
 }
 function journal(){
   const host=$('games');host.replaceChildren();
   if(!games.length)host.append(node('p','完成一次决策后，这里会显示组合及交易日记。'));
   for(const g of games){
     const b=replay(g),open=button(g.codes.map(name).join(' · '),()=>start(g));
     open.append(node('small',g.date+'　'+g.actions.length+' / '+g.term+' 日　'+rate(b.gain)));
     const remove=button('删除',()=>{
       if(!confirm('删除这次练习和交易记录？'))return;
       games=games.filter(s=>s.id!==g.id);store();
       if(session.id===g.id)start(from(home));
       if($('journal').open)journal();
     });
     host.append(row(open,remove));
   }
   if(!$('journal').open)$('journal').showModal();
 }
 function start(g,idx=0){
   book=replay(g);session=g;focus=idx;
   $('picker').close();$('journal').close();
   if(location.hash)history.replaceState(null,'',location.pathname+location.search);
   $('switch').replaceChildren(...g.codes.map((c,j)=>new Option(name(c),j)));
   render();window.scrollTo(0,0);
 }
 function choose(settings=session){
   stockSelects.forEach((s,j)=>s.value=settings.codes[j]);
   for(const id of ['date','term','capital'])$(id).value=settings[id];
   qualify();$('picker').showModal();
 }
 function qualify(random=false){
   const codes=stockSelects.map(s=>s.value),term=Number($('term').value),capital=Number($('capital').value);
   const requested=$('date').value;
   candidate=null;$('start').disabled=true;$('random').disabled=true;
   if(new Set(codes).size!==3){text('eligible','请选择三只不同的股票。');return;}
   const dates=[...P.windows(bars,meta.days,codes,term).keys()];
   if(!dates.length){text('eligible','找不到三股共同的连续时段，试试缩短天数或更换股票。');return;}
   $('random').disabled=false;
   if(random)$('date').value=dates[Math.floor(Math.random()*dates.length)];
   if(!$('date').value||!$('date').validity.valid){text('eligible','请选 2021 年至 2026 年 12 月 25 日之间的日期。');return;}
   const date=dates.find(d=>d>=$('date').value)||dates.at(-1);
   candidate={codes,term,capital,date};
   text('eligible',(date===$('date').value?'':'休市、跨除权息或连续样本不足，已调整。')+'从 '+date+' 收盘开始。三股共用资金，后续日线将隐藏。');
   $('start').disabled=false;
 }
 function picker(){
   for(let j=0;j<3;j++){
     const pick=node('select'),lab=node('label','股票 '+(j+1));
     lab.htmlFor=pick.id='pick'+j;
     for(const sector of meta.sectors){
       const group=node('optgroup');group.label=sector;
       for(const [code,item] of Object.entries(meta.stocks)){
         if(item.sector===sector)group.append(new Option(item.name+' '+code,code));
       }
       pick.append(group);
     }
     stockSelects.push(pick);$('companies').append(row(lab,pick));
   }
   for(const n of S.TERMS)$('term').add(new Option(n+' 个交易日',n));
   for(const c of S.CAPITAL)$('capital').add(new Option(c/1e4+' 万元',c));
   for(const r of S.MOTIVES)$('reason').add(new Option(r));
   for(const e of [...stockSelects,$('date'),$('term'),$('capital')])e.oninput=()=>qualify();
   for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
   $('random').onclick=()=>qualify(true);
   $('start').onclick=()=>{qualify();if(candidate)start(from(candidate));};
   $('setup').onclick=$('next').onclick=()=>choose();
   $('retry').onclick=()=>start(from(session));
   $('sessions').onclick=journal;
   $('advance').onclick=advance;
   $('switch').onchange=()=>{focus=Number($('switch').value);plot();};
   $('equal').onclick=()=>draft(4);$('clear').onclick=()=>draft(0);
   $('download').onclick=()=>{
     const a=node('a');a.href=URL.createObjectURL(new Blob([P.csv(book)],{type:'text/csv;charset=utf-8'}));
     a.download='StockDesk-portfolio-'+session.date+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000);
   };
 }
 function advance(){
   if(book.done||$('advance').disabled)return;
   const orders=ticket.map(s=>Number(s.value));
   if(P.budget(orders)>12)return;
   const a={orders,reason:$('reason').value,note:$('note').value.trim()};
   const existing=games.find(g=>g.id===session.id);
   if(existing&&JSON.stringify(existing.actions)!==JSON.stringify(session.actions))session={...session,id:Date.now()};
   session={...session,actions:[...session.actions,a]};
   book=replay(session);
   games=[session,...games.filter(s=>s.id!==session.id)];store();render();window.scrollTo(0,0);
 }
 function draft(v){for(const s of ticket)s.value=v;estimate();}
 function estimate(){
   const orders=ticket.map(s=>Number(s.value));
   const used=P.budget(orders), trades=orders.filter(Boolean).length;
   $('advance').disabled=used>12;
   $('clear').disabled=!trades;
   text('advance',trades?'执行 '+trades+' 笔，推进一天':book.positions.some(p=>p.shares)?'持有一天':'观望一天');
   const estimate=orders.reduce((total,x)=>total+Math.floor(book.cash*Math.max(0,x)/12),0);
   text('estimate',used>12?'买入预算超过可用现金，请降低比例。卖出所得下轮才能使用。':
     '买入预算 '+fmt(estimate)+' 元。买入按当前现金分配，卖出按持股数计算。次日开盘模拟成交。');
   $('estimate').classList.toggle('over',used>12);
   for(const e of ticket)e.className=shade(Number(e.value));
 }
 function renderStocks(){
   const host=$('stocks'),dist=document.querySelector('.distribution');
   host.replaceChildren();dist.replaceChildren();ticket=[];
   book.positions.forEach((p,j)=>{
     const stripe=node('i','','hue'+j);stripe.style.width=p.weight+'%';dist.append(stripe);
     const box=node('div','','stock'),label=button('',()=>{
       focus=j;plot();if(innerWidth<=860)$('analysis').scrollIntoView({block:'start'});
     });
     label.append(node('i','','hue'+j),name(p.code),node('span','›'));
     label.setAttribute('aria-label','查看'+name(p.code)+'的日线');
     const prev=bars[p.code][book.start[j]+session.actions.length-1][4],move=Chase.pct(p.close,prev);
     const price=node('div',fmt(p.close),'quote '+shade(move));price.append(node('small',rate(move)));
     const sel=node('select');sel.id='order'+j;sel.setAttribute('aria-label',name(p.code)+'的操作');
     for(const [value,title] of P.orders){
       const item=new Option(title,value);
       item.disabled=value<0&&!p.shares||value>0&&!book.cash;
       sel.add(item);
     }
     ticket.push(sel);sel.onchange=estimate;
     const top=row(label,price);
     if(!book.done)top.append(sel);
     else top.append(node('small','市值 '+fmt(p.value)));
     box.append(top,row(node('small',p.code+' · '+p.shares+' 股 · '+p.weight.toFixed(1)+'%'),
       node('small','累计 '+amount(p.pnl)+' 元',shade(p.pnl))));
     host.append(box);
   });
 }
 function plot(){
   const code=session.codes[focus],barsForStock=bars[code],i=book.start[focus]+session.actions.length;
   $('switch').value=focus;
   text('company',name(code)+' 日线');
   document.querySelectorAll('.stock button').forEach((e,j)=>e.setAttribute('aria-pressed',String(j===focus)));
   drawEventK($('chart'),barsForStock.slice(0,i+1),i,1,true);
   const x=Chase.trigger(barsForStock,i);
   const position=book.positions[focus].value;
   const scenario=position?'假设其他股票不变，若它回落 10%，按当前持仓组合会少 '+fmt(Math.round(position/10))+' 元。':'假设把资产的 25% 投在它身上，若它回落 10%，其他股票不变，组合会少 2.5%。';
   text('signal','近 5 日 '+rate(x.move)+'，距 20 日最高价 '+rate(x.gap)+'。'+
     (x.hit?'达到追高研究条件。'+scenario:'未达到追高研究条件。这个判断只描述历史位置。'));
 }
 function graph(){
   const host=$('curve'),curve=book.curve,base=book.initial;
   const values=curve.flatMap(d=>[d.own,d.hold]),lo=Math.min(...values),hi=Math.max(...values);
   const range=Math.max(hi-lo,base*.005),mid=(hi+lo)/2;
   const x=j=>4+Math.round(j*390/Math.max(1,curve.length-1)),y=v=>63-(v-mid)*100/range;
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 400 128');svg.setAttribute('role','img');
   svg.setAttribute('aria-label','练习起点至当前，组合收益 '+rate(book.gain)+'，等额持有 '+rate(book.baseline));
   function add(tag,attrs){
     const el=document.createElementNS(svg.namespaceURI,tag);
     for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
     svg.append(el);return el;
   }
   add('line',{x1:4,x2:394,y1:y(base),y2:y(base),stroke:'var(--muted)','stroke-width':1,opacity:.45,'stroke-dasharray':'3 5'});
   for(const [field,tone] of [['own','var(--cool)'],['hold','var(--lilac)']]){
     add('polyline',{points:curve.map((d,j)=>x(j)+','+y(d[field])).join(' '),stroke:tone,'stroke-dasharray':field==='hold'?'5 4':'none'});
     add('circle',{cx:x(curve.length-1),cy:y(curve.at(-1)[field]),r:3,fill:tone,stroke:'none'});
   }
   const caption=row(node('small',curve[0].date),node('small',curve.length>1?curve.at(-1).date:'推进后显示走势'));
   host.replaceChildren(svg,caption);
   if(curve.length<2)return;
   let index=curve.length-1;
   const mark=add('line',{x1:x(index),x2:x(index),y1:4,y2:121,stroke:'var(--muted)','stroke-width':1,opacity:.65});
   const readout=node('div','','curveInfo');
   host.append(readout);
   svg.setAttribute('role','slider');svg.setAttribute('tabindex','0');
   svg.setAttribute('aria-label','沿资产曲线移动或用方向键查看每日表现');
   svg.setAttribute('aria-valuemin',0);svg.setAttribute('aria-valuemax',index);
   function inspect(j){
     index=Math.max(0,Math.min(curve.length-1,j));
     const c=curve[index];
     mark.setAttribute('x1',x(index));mark.setAttribute('x2',x(index));
     readout.replaceChildren(node('small',c.date),node('b','组合 '+fmt(c.own),'own'),node('b','等额 '+fmt(c.hold),'hold'));
     svg.setAttribute('aria-valuenow',index);svg.setAttribute('aria-valuetext',c.date+'，组合 '+fmt(c.own)+' 元，等额持有 '+fmt(c.hold)+' 元');
   }
   svg.onpointerdown=svg.onpointermove=e=>{
     const rect=svg.getBoundingClientRect();
     inspect(Math.round(((e.clientX-rect.left)*400/rect.width-4)*(curve.length-1)/390));
   };
   svg.onkeydown=e=>{
     if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
     e.preventDefault();
     inspect(e.key==='Home'?0:e.key==='End'?curve.length-1:index+(e.key==='ArrowLeft'?-1:1));
   };
   inspect(index);
 }
 function review(){
   const b=book,gap=b.gain-b.baseline;
   text('mine','组合 '+rate(b.gain));text('hold','等额持有 '+rate(b.baseline));
   text('relative',(gap>0?'领先 ':gap<0?'落后 ':'相差 ')+Math.abs(gap).toFixed(2)+' 个百分点');
   graph();
   const host=$('stats');host.replaceChildren();
   for(const [title,val] of [['最大回撤',rate(b.drawdown)],['单股最高仓位',b.highCode?name(b.highCode)+' '+b.maxWeight.toFixed(1)+'% · '+b.highDate:'暂无持仓'],
     ['追高买入',b.chases+' / '+b.buys+' 次买入'],['卖出成交 / 未成交指令',b.sells+' 次 / '+b.missed+' 次'],['模拟费用',fmt(b.fees)+' 元']]){
     host.append(row(node('span',title),node('b',val)));
   }
   if(b.done){
     const worst=b.positions.slice().sort((a,b)=>a.pnl-b.pnl)[0];
     text('verdict','相较等额持有，'+$('relative').textContent+'。'+
      (worst.pnl<0?name(worst.code)+'对组合拖累最大，累计 '+amount(worst.pnl)+' 元。回看交易日记，当时的仓位是否符合预期？':
       b.buys?'回看成交时的判断，哪一次操作对你的组合影响最大？':'本次一直持有现金。重练一次，观察不同仓位对回撤的影响。'));
   }
 }
 function fillLabel(f){
   return name(f.code)+'　'+(f.qty?f.status+' '+Math.abs(f.qty)+' 股 × '+fmt(f.open)+' 元'+(f.chase?' · 追高':''):f.status);
 }
 function records(){
   const host=$('entries'),last=book.ledger.at(-1);
   host.replaceChildren();
   const traded=item=>item.fills.filter(f=>f.order);
   text('report',last?[...traded(last).map(fillLabel),(!traded(last).length?'未操作。':'')+'当日盈亏 '+amount(last.daily)+' 元。'].join('\n'):
    '点股票名称查看 K 线，分别选好操作，再一起推进。后续行情暂时隐藏。');
   $('download').disabled=!last;
   if(!last)host.append(node('p','每次推进后，这里会保留你的判断、成交记录和当日盈亏。'));
   for(const item of book.ledger.slice().reverse()){
     const el=node('article');
     el.append(row(node('b',item.day+' 决策'),node('span',amount(item.daily)+' 元',shade(item.daily))),
       node('p',item.reason+(item.note?' · '+item.note:'')),node('small',item.next+' 模拟　收盘资产 '+fmt(item.own)+' 元'));
     for(const f of traded(item))el.append(node('small',P.orders.get(f.order)+'　'+fillLabel(f)+(f.qty?' · 费用 '+fmt(f.fee)+' 元':'')));
     if(!traded(item).length)el.append(node('small','本轮不操作'));
     host.append(el);
   }
 }
 function render(){
   $('loading').hidden=true;$('board').hidden=false;
   const b=book,n=session.actions.length;
   text('asof',b.date+' 收盘');text('day','已过 '+n+' / '+session.term+' 日');
   $('progress').replaceChildren(...Array.from({length:session.term},(_,i)=>node('i','',i<n?'past':'')));
   text('net',fmt(b.own));color('gain',b.gain,rate(b.gain));color('pnl',b.own-b.initial,amount(b.own-b.initial)+' 元');
   text('cash','可用现金 '+fmt(b.cash));text('weight','总仓位 '+(100-100*b.cash/b.own).toFixed(1)+'%');
   $('ticket').hidden=b.done;$('finish').hidden=!b.done;$('equal').hidden=b.done;$('equal').disabled=!b.cash;
   $('reason').selectedIndex=0;$('note').value='';
   renderStocks();plot();estimate();review();records();storage();
 }
 async function init(){
   meta=await load('../lab/data/index.json');
   bars=Object.assign({},...await Promise.all(meta.sectors.map((_,i)=>load('../lab/data/bars'+i+'.bin',true))));
   picker();read();
   addEventListener('storage',e=>{
     if(e.key!==key&&e.key!==null)return;
     read();if($('journal').open)journal();
     if(session.actions.length&&!games.some(g=>g.id===session.id))text('storage','本机记录有更新，当前练习继续操作时会重新保存。');
   });
   const match=location.hash.match(/^#(\d{6})(?:\/(\d{4}-\d{2}-\d{2}))?$/);
   if(match&&meta.stocks[match[1]]){
     const chosen={...home,codes:[...new Set([match[1],...home.codes])].slice(0,3),date:match[2]||home.date};
     if(P.windows(bars,meta.days,chosen.codes,chosen.term).has(chosen.date))start(from(chosen));
     else{start(from(home));choose(chosen);}
   }else start(games[0]||from(home));
 }
 init().catch(()=>{
   $('board').hidden=true;$('loading').hidden=false;
   text('loading','组合数据没有完整载入，请联网后重试。');
   $('loading').append(button('重新加载',()=>location.reload()));
 });
})();
