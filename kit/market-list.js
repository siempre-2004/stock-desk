'use strict';
// Directory and end-of-day tape. Prices are integer fen, returns are percentage points.
window.stockBrowser=function(host,{snapshot,names,abbr,open,selected,focus}) {
 const el=(tag,cls='',txt='')=>{const v=document.createElement(tag);v.className=cls;v.textContent=txt;return v;};
 function button(label,action,cls=''){
  const b=el('button',cls,label);b.type='button';b.onclick=action;return b;
 }
 const board=c=>c.startsWith('68')?'科创板':c.startsWith('6')?'沪市主板':c.startsWith('3')?'创业板':c.startsWith('0')?'深市主板':'北交所';
 const region=c=>c.startsWith('6')?'SH':/^[03]/.test(c)?'SZ':'BJ';
 const color=r=>r>0?'up':r<0?'down':'';
 const fmt=n=>n.toLocaleString('zh-CN');
 let industry={},quotes={},history={},codes=[],pool=[],core=new Set(),words='',page=0;
 const per=()=>innerWidth>=1000?12:innerWidth>=730?8:6;
 const fold=button('收起',()=>collapse(!body.hidden),'fold');
 const body=el('div','market-body'),header=el('div','market-head'),count=el('span','market-count');
 function collapse(v){
  body.hidden=v;fold.setAttribute('aria-expanded',String(!v));fold.textContent=v?'展开选股':'收起';
 }
 const day=snapshot?.day||'2026-12-25';
 const date=el('small','',day.replaceAll('-','.')+' 收盘');
 header.append(el('h2','','A 股一览'),count,date,fold);
 const filters=el('div','market-filters');
 function picker(label,values){
  const node=el('select');
  node.setAttribute('aria-label',label);
  values.forEach((v,i)=>node.add(new Option(v,i?v:'')));
  node.onchange=()=>redraw();filters.append(node);return node;
 }
 const section=picker('按行业选股',['全部行业']);
 const market=picker('按板块选股',['全部板块','沪市主板','深市主板','创业板','科创板','北交所']);
 const sort=picker('排序方式',['分行业展示','涨幅最高','跌幅最大','股价从低到高','股价从高到低','代码顺序']);
 const coreOnly=button('回测样本',()=>{coreOnly.setAttribute('aria-pressed',String(coreOnly.getAttribute('aria-pressed')!=='true'));redraw();});
 coreOnly.setAttribute('aria-pressed','false');filters.append(coreOnly);
 const list=el('div','ticker-list');
 const controls=el('div','shelf-actions');
 const previous=button('‹ 上一页',()=>{page--;draw();}),next=button('下一页 ›',()=>{page++;draw();});
 const pager=el('input');pager.type='number';pager.min=1;pager.setAttribute('aria-label','跳至页码');
 const max=el('span');
 pager.onchange=()=>{page=Math.trunc(Number(pager.value)||1)-1;draw();};
 pager.onkeydown=e=>{if(e.key==='Enter')pager.blur();};
 const reset=button('重置',()=>{
  section.value=market.value=sort.value='';coreOnly.setAttribute('aria-pressed','false');
  focus.value='';focus.dispatchEvent(new Event('input'));words='';redraw();
 });
 const where=el('div','pages');where.append(previous,pager,max,next);
 const source=el('small','',day+' · 非实时');
 controls.append(source,reset,where);body.append(filters,list,controls);host.replaceChildren(header,body);
 function spark(c){
  const a=history[c]||[],v=a.filter(x=>x>0);
  const s=el('span','tiny-line');
  if(v.length<2)return s;
  const lo=Math.min(...v),hi=Math.max(...v),w=a.length-1;
  const path=a.map((value,i)=>value>0?((i&&a[i-1]>0?'L':'M')+(i/w*85+2).toFixed(1)+' '+(hi===lo?15:26-22*(value-lo)/(hi-lo)).toFixed(1)):'').join('');
  s.innerHTML='<svg viewBox="0 0 90 30" aria-hidden="true"><path d="'+path+'"/></svg>';
  s.title='最近 '+a.length+' 个交易日收盘走势，未复权';return s;
 }
 function item(c){
  const q=quotes[c],b=button('',()=>open(c),'ticker-row');
  b.dataset.code=c;b.setAttribute('aria-pressed',String(c===selected()));
  const col=el('span','ticker-name');
  col.append(el('strong','',names[c]),el('small','',c+' · '+industry[c]));
  const pct=q?(q[1]>0?'+':'')+q[1].toFixed(2)+'%':'—';
  const price=q?(q[0]/100).toFixed(2):'—';
  b.append(col,spark(c),el('span','t-price',price),el('span','t-change',pct));
  if(q)b.classList.add(color(q[1])||'flat');
  b.title=names[c]+' '+region(c)+c+' · '+industry[c]+' · '+board(c)+(core.has(c)?' · 六年回测':'')+(q?'':' · '+(snapshot?.missing?.[c]||'无有效报价'));
  return b;
 }
 function draw(){
  count.textContent=fmt(pool.length)+' 只';
  const size=per(),pages=Math.max(1,Math.ceil(pool.length/size));
  page=Math.max(0,Math.min(pages-1,page));list.replaceChildren(...pool.slice(size*page,size*(page+1)).map(item));
  if(!pool.length)list.append(el('p','note','没有匹配的股票，请调整筛选条件或重置。'));
  pager.value=page+1;pager.max=pages;max.textContent='/ '+pages;
  previous.disabled=!page;next.disabled=page>=pages-1;
  where.hidden=pages===1;
 }
 function redraw(){
  page=0;const sorted=sort.selectedIndex;
  pool=codes.filter(c=>(!section.value||section.value===industry[c])&&(!market.value||market.value===board(c))
   &&(coreOnly.getAttribute('aria-pressed')!=='true'||core.has(c))
   &&(!words||c.includes(words)||names[c].toLowerCase().includes(words)||abbr[c]?.[1]?.startsWith(words)||industry[c].includes(words)));
  if(sorted&&sorted!==5){
   const ix=sorted<=2?1:0,sgn=sorted===1||sorted===4?-1:1;
   pool.sort((a,b)=>!quotes[a]||!quotes[b]?Number(!!quotes[b])-Number(!!quotes[a]):(quotes[a][ix]-quotes[b][ix])*sgn||a.localeCompare(b));
  }else if(sorted===5)pool.sort();
  draw();
 }
 const get=window.readDeskArchive;
 const ready=Promise.all([snapshot?.groups||get('sectors.json'),snapshot?.quotes||get('quotes.json').catch(()=>({})),get('../lab/universe.json')]).then(([groups,q,basket])=>{
  quotes=q;core=new Set(Object.values(basket).flat());
  const categories=Object.keys(groups).sort((a,b)=>a.localeCompare(b,'zh-CN'));
  for(const s of categories){
   section.add(new Option(s+' · '+groups[s].length,s));
   for(const c of groups[s])if(names[c])industry[c]=s;
  }
  // Interleave industries. The first page is a selection of examples, not a ranking.
  const mix=['000665','002828','920047','600798','688017','300604','601857','601111','600036','603066','603558','300730','600519','002594','603348','000811'];
  for(let i=0;i<Math.max(...Object.values(groups).map(a=>a.length));i++)for(const s of categories)if(groups[s][i])mix.push(groups[s][i]);
  codes=[...new Set(mix)].filter(c=>industry[c]);
  if(!codes.length)throw Error('empty');
  if(!Object.keys(q).length){date.textContent='暂缺价格';sort.disabled=true;}
  coreOnly.textContent='回测 '+core.size;
  words=focus.value.trim().toLowerCase();collapse(false);redraw();
  const mq=[matchMedia('(min-width:1000px)'),matchMedia('(min-width:730px)')];
  for(const m of mq)m.addEventListener('change',draw);
  if(snapshot?.traces){history=snapshot.traces;draw();}else get('traces.bin',true).then(x=>{
   if(x.days.at(-1)==='2026-12-25'){history=x.data;draw();}
  }).catch(()=>{});
 }).catch(()=>{host.textContent='行业名册未能载入，仍可用上方搜索查询。';});
 return {ready,day,quotes:()=>quotes,collapse,
  search(s){words=s;collapse(false);redraw();return pool.length;},
  mark(c){if(words){words='';redraw();}for(const b of list.querySelectorAll('[data-code]'))b.setAttribute('aria-pressed',String(c===b.dataset.code));}
 };
};
