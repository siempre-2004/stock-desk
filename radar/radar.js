(()=>{
 'use strict';
 const R=Radar,C=Chase,$=id=>document.getElementById(id);
 const money=n=>(n/100).toFixed(2),pct=n=>(n>0?'+':'')+n.toFixed(2)+'%',rate=n=>(n*100).toFixed(1)+'%';
 const el=(tag,txt='',cls='')=>{const n=document.createElement(tag);n.textContent=txt;n.className=cls;return n;};
 let db,data,menu,current,match,step=0,expanded=false;
 function displayCases(){
  const host=$('matches'),labels=el('div','','labels');
  for(const t of ['点开看日线','5 日涨幅','量倍数','最低涨跌'])labels.append(el('span',t));
  host.replaceChildren(labels);
  for(const c of match.nearest.slice(0,expanded?R.k:5)){
   const a=el('a'),title=el('div');
   title.append(el('b',c.name+' ›'),el('small',c.date));
   a.href='../lab/#case/'+c.code+'/day-'+c.date;
   a.append(title,el('span',pct(c.move)),el('span',c.volume.toFixed(2)),el('span',pct(c.dip),c.first?'touched':''));
   host.append(a);
  }
  $('more').setAttribute('aria-expanded',String(expanded));
  $('more').textContent=expanded?'收起 ↑':'展开其余 15 次 ↓';
 }
 function plot(n){
  step=Math.min(20,n);
  const r=current,neighbors=match.nearest;
  const relative=c=>c.closes.map(x=>C.pct(x,c.base));
  const rows=neighbors.map(relative);
  const mine=relative(r).slice(0,step+1);
  const values=[...rows.flat(),...mine];
  // Do not let unrevealed prices move either axis.
  const hi=Math.ceil(Math.max(10,...values)/5)*5,lo=Math.floor(Math.min(-15,...values)/5)*5;
  const x=i=>43+i*13.4,y=p=>14+140*(hi-p)/(hi-lo);
  const shape=a=>a.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)).join('');
  const lines=[hi,0,-10,lo].map((v,i)=>{
   const line='<path d="M43 '+y(v)+'H311" stroke="'+(i===2?'#f8bf7a':'#afc1db4a')+'" stroke-width=".9" stroke-dasharray="'+(i===2?'4 3':'0')+'"/>';
   return line+(i===3&&y(lo)-y(-10)<12?'':'<text x="38" text-anchor="end" y="'+(y(v)+3.5)+'">'+v+'%</text>');
  }).join('');
  const marks=[0,5,10,15,20].map(i=>'<text x="'+x(i)+'" y="173" text-anchor="middle">'+(i?'+'+i:'起点')+'</text>').join('');
  const highlight=$('trace').value;
  const selected=highlight===''?'':'<path d="'+shape(rows[Number(highlight)])+'" stroke="#72f3dd" stroke-width="2.4"/>';
  const actual='<path d="'+shape(mine)+'" stroke="#ffd387" stroke-width="2.7"/><circle cx="'+x(step)+'" cy="'+y(mine[step])+'" r="3.4" stroke="#172235" fill="#ffd387"/>';
  $('lines').innerHTML='<svg viewBox="0 0 326 181" role="img" aria-label="相似样本之后 20 日收盘涨跌幅与当前个股已揭晓部分">'+lines+marks+
    rows.map(a=>'<path d="'+shape(a)+'" stroke="#72b9ff" opacity=".36" stroke-width="1.25"/>').join('')+selected+actual+'</svg>';
  $('caption').textContent=r.name+' · '+(step?'第 '+step+' 日':'等待揭晓');
  for(const id of ['next','week','all'])$(id).disabled=step===20;
  $('again').disabled=!step;
  const note=$('report');
  if(!step){
   note.replaceChildren(el('p','蓝线代表往年样本，虚线标出 −10%。你觉得这次会碰到虚线吗？点「下一天」逐日核对。'));
   return;
  }
  const day=db.days[db.days.indexOf(r.date)+step],low=Math.min(...mine.slice(1)),crossed=low<=-10;
  const result=el('p'),change=el('b',money(r.closes[step])+' 元（'+pct(mine[step])+'）');
  result.append(day+' 收盘 ',change,'。'+(crossed?'第 '+r.first+' 日首次跌满 10%。':step===20?'20 日内没有触线。':'目前还没触线。'));
  if(step===20){
   result.append('这段时间最低收盘为 '+money(r.low)+' 元，相对起点 '+pct(r.dip)+'。');
   if(crossed)result.append('从该低点回到起点需要上涨 '+C.pct(r.base,r.low).toFixed(2)+'%。');
   else if(r.dd<=-10)result.append('期间从较早高点到随后低点仍回撤了 '+Math.abs(r.dd).toFixed(2)+'%。');
  }
  note.replaceChildren(result);
 }
 function show(){
  const [code,date]=location.hash.slice(1).split('/');
  if(code&&!menu.has(code)){
   $('layout').hidden=true;$('load').hidden=false;
   const a=el('a','查看湖北广电 ›');a.href='#000665';
   $('load').replaceChildren('这只股票暂无完整的六年案例。',a);return;
  }
  const key=code||'000665',options=menu.get(key);
  $('code').value=key;
  $('date').replaceChildren(...options.map(r=>new Option(r.date,r.date)));
  current=options.find(r=>r.date===date)||options[0];
  const r=current;
  $('date').value=r.date;
  match=R.compare(data.records,r);
  if(!match)throw Error('这天没有足够的历史对照');
  $('load').hidden=true;$('layout').hidden=false;
  $('kind').textContent=r.code+' · '+r.sector+' · 历史日线';
  $('close').textContent=money(r.base);
  $('modelLink').href='../models/#'+key+'/'+r.date;
  $('chartLink').href='../lab/#case/'+key+'/day-'+r.date+'/practice';
  // A simulation needs 43 clean warm-up bars including the start, longer than this study.
  const rows=db.stocks.find(s=>s.code===key).rows;
  const eligible=rows[r.i-42]?.[0]===db.days[db.days.indexOf(r.date)-42]&&!rows.slice(r.i-42,r.i+1).some(day=>day[6]);
  $('sim').href=$('simlink').href='../sim/#'+key+'/'+r.date;
  $('sim').textContent=eligible?'模拟这一段 ›':'另选模拟日 ›';
  $('study').href='../market/#research/'+key;
  const values=[['5 日涨幅',pct(r.move)],['距 20 日高点',pct(r.gap)],['量 / 前 5 日',r.volume.toFixed(2)+' 倍'],['同行 5 日',pct(r.peer)]];
  const group=$('factors');group.replaceChildren();
  for(const [label,v] of values){const cell=el('div');cell.append(el('small',label),el('b',v));group.append(cell);}
  const diff=r.move-r.peer;
  $('explain').textContent='近 5 日，'+r.name+' 比同组其余 '+r.count+' 只股票的平均涨幅'+(diff>=0?'高 ':'低 ')+Math.abs(diff).toFixed(2)+' 个百分点。'+(r.loud?'当日成交量达到前 5 日均量的 1.5 倍，但放量本身不能说明谁在买。':'量倍数用当日成交量除以前 5 日的平均成交量。');
  $('extra').textContent=(eligible?'':'模拟练习要多看 23 天历史，这段不够连续，请在模拟页另选日期。')+(date&&date!==r.date?'该日未入选，已显示最近案例。':'')+(r.extra?'此日与 3 月 10 日案例重叠，只供单独练习，不重复计入验证。':'');
  $('extra').hidden=!$('extra').textContent;
  const m=match.rate,b=match.base;
  $('count').replaceChildren('在往年最相似的 20 次里，',el('b',m.hits+' 次（'+rate(m.rate)+'）'),'在随后 20 个交易日内，至少有一天收盘较起点跌了 10% 或更多。');
  $('reference').textContent='按四项指标从近到远列出。最低涨跌按起点之后 20 次收盘相对起点计算。2021 至 '+(Number(r.year)-1)+' 年全部可比记录中有 '+b.hits+' / '+b.n+' 次触线（'+rate(b.rate)+'）。';
  $('trace').replaceChildren(new Option('往年走势 · 全部',''),...match.nearest.map((c,i)=>new Option(c.name+' '+c.date.slice(2),String(i))));
  expanded=false;displayCases();plot(0);
  const stories=$('stories');stories.replaceChildren();
  for(const p of R.context(db.papers,r.date)){
   const a=el('a');a.href=p.url;a.target='_blank';a.rel='noopener noreferrer';
   a.append(el('small',p.date+' · '+p.source),p.title+' ↗');stories.append(a);
  }
  if(!stories.childElementCount)stories.append(el('p','这段时间没有收录的外部消息。'));
  document.title=r.name+' · 追高对照 · Stock Desk';
  window.scrollTo(0,0);
 }
 function validate(){
  const body=$('test').tBodies[0];
  for(const year of ['2024','2025','2026','合计']){
   const s=R.scores(data.valid.filter(r=>r.year===year||year==='合计'));
   const row=body.insertRow();for(const v of [year,s.hits+' / '+s.n,s.model.toFixed(4),s.base.toFixed(4)])row.insertCell().textContent=v;
  }
  const s=R.scores(data.valid);
  $('verdict').textContent=(s.model>=s.base?'没有。跨年检验中，相似法的概率误差更大。':'本组跨年检验中，相似法的平均误差较小。')+'这 20 次能帮助理解不同走法，不能直接当成个股未来的下跌概率。';
 }
 async function init(){
  const get=p=>readDeskArchive('../lab/'+p,p.endsWith('.bin'));
  const [meta,...papers]=await Promise.all(['data/index.json','fed.json','oil.json','context.json'].map(get));
  const bars=await Promise.all(meta.sectors.map((_,i)=>get('data/bars'+i+'.bin')));
  db=LabEngine.prepare(meta,Object.assign({},...bars),papers.flat());
  data=R.study(db);
  menu=new Map([...data.byCode].map(([c,rows])=>[c,rows.filter(x=>x.year>='2024'&&x.factors)]).filter(pair=>pair[1].length));
  for(const sector of meta.sectors){
   const group=el('optgroup');group.label=sector;
   for(const [code,rows] of menu)if(rows[0].sector===sector)group.append(new Option(rows[0].name,code));
   $('code').append(group);
  }
  $('code').onchange=()=>{location.hash=$('code').value;};
  $('date').onchange=()=>{location.hash=$('code').value+'/'+$('date').value;};
  $('random').onclick=()=>{
   const opts=data.valid.filter(v=>v.code!==current.code||v.date!==current.date);
   const v=opts[Math.floor(Math.random()*opts.length)];
   location.hash=v.code+'/'+v.date;
  };
  $('more').onclick=()=>{expanded=!expanded;displayCases();if(!expanded)$('reference').scrollIntoView();};
  $('trace').onchange=()=>plot(step);
  $('again').onclick=()=>plot(0);$('next').onclick=()=>plot(step+1);$('week').onclick=()=>plot(step+5);$('all').onclick=()=>plot(20);
  validate();addEventListener('hashchange',show);show();
 }
 init().catch(()=>{
  $('layout').hidden=true;$('load').hidden=false;
  const retry=el('button','重新载入');retry.onclick=()=>location.reload();
  $('load').replaceChildren('未能完整读取历史案例，请联网重试。',retry);
 });
})();
