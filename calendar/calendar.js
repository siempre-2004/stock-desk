(()=>{
'use strict';
const {events,filter,ics}=DeskCalendar;
const $=id=>document.getElementById(id);
const el=(tag,text='',cls='')=>{const x=document.createElement(tag);x.className=cls;x.textContent=text;return x;};
const row=(cls,...children)=>{const d=el('div','',cls);d.append(...children);return d;};
const link=(text,url,cls='')=>{
 const a=el('a',text,cls);a.href=url;
 if(url.startsWith('https://')){a.target='_blank';a.rel='noopener noreferrer';}
 return a;
};
const button=(label,fn,cls='')=>{const b=el('button',label,cls);b.onclick=fn;return b;};
const fmtMonth=m=>m.slice(0,4)+' 年 '+Number(m.slice(5,7))+' 月';
const dayOf=d=>'周'+'日一二三四五六'[new Date(d+'T00:00:00Z').getUTCDay()];
const dim=t=>el('small',t);
const download=(items)=>{
 const file=new Blob([ics(items)],{type:'text/calendar;charset=utf-8'});
 const url=URL.createObjectURL(file),a=link('',url);
 a.download='StockDesk-'+(items.length===1?items[0].id:'events')+'.ics';
 document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
};
const cases={
 oil:{label:'石油与航空',route:['产量计划','油价与航油','成本与售价'],group:'oil',date:'2025-05-03',codes:['601857','601111','600115'],
 ask:'预期供应增加，石油生产商和航空公司一定会反向走吗？',
 read:'这次中国石油和中国国航同期上涨，两家航司反而一涨一跌。再去核对油价实际变化、燃油套保和客座率，判断仅靠这条消息能解释多少。'},
 rates:{label:'美元利率',route:['美联储决议','汇率与利率','融资成本'],group:'fed',date:'2024-09-19',codes:['000665','300750','002594'],
 ask:'假如美国利率下降，哪些公司的融资成本可能先变？',
 read:'先查美元债务、利率重定价日和外币收入。三只股票的涨幅并不相同，还要和同期 A 股市场及国内政策消息对照。'},
 chips:{label:'芯片限制',route:['出口许可','供应商与客户','交付周期'],group:'context',date:'2024-12-02',codes:['688981','002371','300604'],
 ask:'一家卖设备的公司，和一家使用设备的公司，会受到同样的影响吗？',
 read:'核对受限设备、产品规格、客户与许可证范围。板块里的股票有涨有跌，行业标签无法说明一家公司是否被直接限制。'},
 shipping:{label:'航运受阻',route:['航道受阻','航程与周转','运价与成本'],group:'context',date:'2021-03-24',codes:['600798','600428','601975'],
 ask:'船舶需要绕路，运费上涨会让所有航运公司都受益吗？',
 read:'先查实际航线、船型和合同期限，再核对燃油与租船成本。部分公司的航线可能根本不经过苏伊士运河。'}
};
const fields=['region','topic','month','when'];
for(const id of fields.slice(0,3)){
 const values=new Set(events.map(e=>id==='month'?e.date.slice(0,7):e[id]));
 for(const s of values)$(id).add(new Option(id==='month'?s.replace('-','.') :s,s));
}
const controls=()=>Object.fromEntries(fields.map(k=>[k,$(k).value]));
let chosen,visible=[],limit=12,session=0,lastCheck=0;
function select(e,jump=false){
 chosen=e.id;
 for(const b of $('rows').querySelectorAll('button'))b.setAttribute('aria-pressed',String(chosen===b.dataset.event));
 const panel=$('selection');
 const date=e.allDay?'会议日期 · 时间待定':dayOf(e.date)+' · 北京时间';
 const dateRow=row('datebar',el('span',e.date.replaceAll('-','.')),el('span',date));
 const when=el('div',e.time,'time');
 if(!e.allDay){
  const zone=e.city==='北京'?'':e.city+' '+e.day.slice(5).replace('-','/')+' '+e.clock;
  when.append(el('span',zone));
 }
 const label=row('lineup',el('span',e.period),el('span',e.until<=Date.now()?'计划时间已过':e.topic));
 const actions=row('links',link(e.agency+' ↗',e.url),button('添加到日历 ↓',()=>download([e])));
 panel.replaceChildren(row('clock',dateRow,when,el('h2',e.title),label,actions),el('h3',e.ask),el('p',e.guide),
   link('看历史案例 · '+cases[e.caseId].label+' ›','#cases/'+e.caseId,'recheck'));
 if(e.timing)panel.append(document.createTextNode('　'),link('发布时间 ↗',e.timing,'clocklink'));
 if(e.key==='fed')panel.append(el('p','按修订日程和纽约 14:00 换算。2027 年 10 月仅讨论策略，不列为利率决议。','note'));
 if(jump&&matchMedia('(max-width:840px)').matches){
  const selected=$('rows').querySelector('[aria-pressed=true]');
  if(selected?.getBoundingClientRect().top>innerHeight*.8){
   panel.append(button('回到所选日程 ↓',()=>{selected.scrollIntoView({block:'center'});selected.focus({preventScroll:true});},'clocklink return'));
  }
  window.scrollTo(0,0);
 }
}
function draw(){
 const now=Date.now();lastCheck=now;
 const state=controls();
 visible=filter(state,now);
 fields.forEach(k=>$(k).classList.toggle('active',!!$(k).value));
 const n=visible.length;
 $('count').textContent=n+' 项 · 北京时间';
 $('bulk').hidden=!n;
 $('bulk').textContent='导出 '+n+' 项 .ics ↓';
 $('bulk').onclick=()=>download(visible);
 $('more').hidden=n<=limit;
 const items=$('rows');items.replaceChildren();
 if(!n){
  const msg=state.region==='中国'?'中国大陆仅收录 2026 年 12 月底已核对的两次预告。':'这个范围没有已收录的日程。';
  $('selection').replaceChildren(el('h2','暂无匹配项'),el('p',msg,'note'),
   button('查看全部日程 ›',()=>{fields.forEach(k=>$(k).selectedIndex=0);$('when').value='all';limit=12;draw();},'clocklink'));
  return;
 }
 let current='';
 for(const e of visible.slice(0,limit)){
  const m=e.date.slice(0,7);
  if(current!==m){items.append(el('h3',fmtMonth(m)));current=m;}
  const b=button('',()=>select(e,true),'event');
  const info=el('span');
  info.append(el('b',e.title),dim(e.period));
  const hour=el('time',e.time);hour.dateTime=e.allDay?e.date:new Date(e.at).toISOString();
  b.append(row('day',el('b',e.date.slice(-2)),dim(dayOf(e.date))),info,hour);
  b.dataset.event=e.id;
  b.setAttribute('aria-label',e.date+' '+e.time+' '+e.title);
  items.append(b);
 }
 select(visible.slice(0,limit).find(e=>e.id===chosen)||visible[0]);
}
fields.forEach(k=>$(k).onchange=()=>{limit=12;chosen=null;draw();});
$('more').onclick=()=>{limit+=12;draw();};
function refresh(){
 const now=Date.now();
 if(!$('agenda').hidden&&events.some(e=>e.until>lastCheck&&e.until<=now))draw();
}
setInterval(refresh,30000);
window.addEventListener('pageshow',refresh);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
const get=(path,raw=false)=>window.readDeskArchive('../lab/'+path,raw);
function percent(v){return (v>0?'+':'')+v.toFixed(2)+'%';}
const colors=['var(--cool)','var(--warm)','var(--sky)'];
function plot(lines,days){
 const canvas=el('div','', 'chart');
 const values=lines.flatMap(x=>x.diff),hi=Math.ceil(Math.max(...values)+.2),lo=Math.floor(Math.min(...values)-.2);
 const x=i=>34+55*i,y=p=>10+125*(hi-p)/(hi-lo);
 const labels=[hi,0,lo].map(z=>'<text x="27" y="'+(y(z)+3)+'" text-anchor="end">'+z+'%</text><path d="M34 '+y(z)+'H312" stroke="var(--line)" stroke-dasharray="'+(z===0?'3 3':'0')+'"/>');
 const curves=lines.map((l,j)=>'<polyline stroke="'+colors[j]+'" stroke-width="2" points="'+l.diff.map((v,i)=>x(i)+','+y(v)).join(' ')+'"/><circle cx="'+x(5)+'" cy="'+y(l.diff[5])+'" class="trace" r="3" fill="'+colors[j]+'"/>');
 const dates=days.map((d,i)=>'<text x="'+x(i)+'" y="154" text-anchor="middle">'+d.slice(5).replace('-','/')+'</text>');
 canvas.innerHTML='<svg role="img" aria-label="三只股票基准日收盘到第五日的累计涨跌幅" viewBox="0 0 338 159">'+[...labels,...curves,...dates].join('')+'</svg>';
 const guide=el('div','','scrub');
 guide.setAttribute('aria-label','切换收盘日');
 const pick=i=>{
  for(const [j,b] of [...guide.children].entries())b.setAttribute('aria-pressed',String(i===j));
  const svg=canvas.querySelector('svg');
  svg.querySelectorAll('.trace').forEach(el=>el.remove());
  const marker='<path class="trace" d="M'+x(i)+' 10 V135" stroke="var(--muted)" stroke-dasharray="3 3"/>';
  const dots=lines.map((l,j)=>'<circle class="trace" cx="'+x(i)+'" cy="'+y(l.diff[i])+'" r="3.6" fill="'+colors[j]+'"/>').join('');
  svg.insertAdjacentHTML('beforeend',marker+dots);
  const rows=$('compare').querySelectorAll('.co');
  lines.forEach((line,j)=>{
   const v=line.diff[i],r=rows[j].querySelector('.ret');
   r.textContent=percent(v);r.className='ret '+(v>0?'up':v<0?'down':'');
   rows[j].querySelector('small').textContent=line.price[0]+' → '+line.price[i]+' 元';
  });
 };
 days.forEach((date,i)=>{
  const b=button(i?'第 '+i+' 日':'起点',()=>pick(i));
  b.setAttribute('aria-pressed',String(i===5));b.setAttribute('aria-label',date+' 收盘');
  guide.append(b);
 });
 canvas.append(guide);
 return canvas;
}
async function compare(id){
 const selected=cases[id],key=++session;
 const {date,codes,group}=selected;
 const intro=$('explain'),host=$('compare');
 const route=row('route',el('b',selected.route[0]),el('span','→'),el('b',selected.route[1]),el('span','→'),el('b',selected.route[2]));
 intro.replaceChildren(dim(date+' · 历史对照'),el('h2',selected.ask),route);
 host.replaceChildren(el('p','正在读取同一窗口的三组历史日线…','note'));
 try{
  const [meta,papers]=await Promise.all([get('data/index.json'),get(group+'.json')]);
  if(key!==session)return;
  const news=papers.find(r=>r.date===date);
  intro.append(el('p',news.title+'。'),el('p',selected.read),row('links',link(news.source+' ↗',news.url),link('查更多国际事件 ›','../lab/#events')));
  const start=meta.days.findIndex(d=>d>date),days=meta.days.slice(start,start+6);
  if(start<0||days.length!==6||days.some(d=>!/^\d{4}-\d{2}-\d{2}$/.test(d)))throw Error('日期缺失');
  const part=c=>meta.sectors.indexOf(meta.stocks[c].sector);
  const chunks=[...new Set(codes.map(part))];
  const map=Object.assign({},...await Promise.all(chunks.map(k=>get('data/bars'+k+'.bin',true))));
  if(key!==session)return;
  const lines=codes.map(code=>{
   const bars=map[code].filter(b=>b[0]>=days[0]&&b[0]<=days[5]);
   if(bars.length!==6||bars.some((b,i)=>b[0]!==days[i]||b[6]||!(b[4]>0)))throw Error('区间不完整');
   return {code,name:meta.stocks[code].name,diff:bars.map(b=>100*(b[4]/bars[0][4]-1)),price:bars.map(b=>(b[4]/100).toFixed(2))};
  });
  host.replaceChildren(el('h2','同一消息，五日后表现如何？'),dim(days[0]+' 至 '+days[5]+'　未复权收盘'),plot(lines,days));
  for(const [j,line] of lines.entries()){
   const swatch=el('span','','swatch');swatch.style.background=colors[j];
   const company=link('','../stock/#'+line.code);
   company.append(el('b',line.name+' ›'),dim(line.price[0]+' → '+line.price[5]+' 元'));
   const value=line.diff[5];
   host.append(row('co',swatch,company,el('span',percent(value),'ret '+(value>0?'up':value<0?'down':'')),
    link('逐日回放 ›','../lab/#case/'+line.code+'/'+group+'-'+date+'/practice','inspect')));
  }
  host.append(el('p','以消息记录日之后首个交易日收盘为起点，比较再过 5 个交易日的变化。价格由新浪与腾讯核对。所选公司仅用于练习，涨跌可能受其他因素影响，不能解释为单条消息的效果。','note'));
 }catch{
  if(key===session)host.replaceChildren(el('p','未能读取完整的历史对照。'),button('重新加载',()=>compare(id),'clocklink'),link('　打开回测 ›','../lab/#events','clocklink'));
 }
}
for(const [id,item] of Object.entries(cases)){
 const b=button(item.label,()=>{location.hash='cases/'+id;});
 b.dataset.key=id;$('topics').append(b);
}
function route(){
 const [,key]=location.hash.split('/');
 const focus=location.hash.split('/')[0]==='#cases';
 const id=Object.hasOwn(cases,key)?key:'oil';
 $('agenda').hidden=focus;$('cases').hidden=!focus;
 for(const a of document.querySelectorAll('nav a[href^="#"]')){
  if(a.hash===(focus?'#cases':'#agenda'))a.setAttribute('aria-current','page');
  else a.removeAttribute('aria-current');
 }
 if(focus){
  for(const b of $('topics').children)b.setAttribute('aria-pressed',String(id===b.dataset.key));
  compare(id);
 }else draw();
 window.scrollTo(0,0);
}
addEventListener('hashchange',route);route();
})();
