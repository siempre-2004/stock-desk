(()=>{
'use strict';
const $=id=>document.getElementById(id),C=Chains;
const el=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e;};
const box=(cls,...nodes)=>{const e=el('div','',cls);e.append(...nodes);return e;};
const link=(url,title,cls='')=>{
 const a=el('a',title,cls);a.href=url;
 if(/^https?:/.test(url)){a.target='_blank';a.rel='noopener noreferrer';}
 return a;
};
const btn=(text,fn,cls='')=>{const b=el('button',text,cls);b.onclick=fn;return b;};
const note=s=>el('p',s,'note');
const pct=v=>Number.isFinite(v)?(v>0?'+':'')+v.toFixed(2)+'%':'—';
const rate=v=>el('b',pct(v),v>0?'up':v<0?'down':'');
const option=(target,data)=>target.replaceChildren(...data.map(([key,label])=>new Option(label,key)));
const fetchData=(path)=>readDeskArchive(path);
let feed={},market,meta,papers,key,theme,route=0,code='',error=false,events=[],selection,chosen=[],token=0;
const files=new Map();
for(const [id,t] of Object.entries(C.themes))$('tabs').append(link('#'+id,t.name));
function story(r){
 const e=el('article');
 e.append(el('small',r.date+'　'+r.source),link(r.url,r.title+' ↗','headline'));
 if(r.summary)e.append(el('p',r.summary.slice(0,210)+(r.summary.length>210?'…':'')));
 return e;
}
function front(){
 const news=C.news(feed,key),now=DeskCalendar.filter().find(e=>theme.calendar.includes(e.key));
 const head=box('line',el('h2',theme.label));
 const map=box('pipes',el('strong',theme.flow));
 const fork=box('junction');
 const path=box('steps');
 for(const [i,r] of theme.routes.entries()){
   const b=btn('',()=>{route=i;front();companies();});
   b.append(el('b',r[0]),el('span',r[1]));
   b.setAttribute('aria-pressed',String(i===route));path.append(b);
 }
 map.append(fork,path);
 const r=theme.routes[route];
 $('route').replaceChildren(head);
 if(news.length)$('route').append(link(news[0].url,news[0].date.slice(5)+' · '+news[0].source+'　'+news[0].title+' ↗','latest'));
 else $('route').append(note('本期暂无匹配的海外标题，仍可查看历史案例。'));
 $('route').append(map,el('p',r[4]),box('against',el('b','还要看什么？'),document.createTextNode(r[5])));
 const links=box('line');
 if(r[6])links.append(link(r[7],r[6]+' ↗'));
 links.append(link('#history','看两家公司历史走势 ↓'));
 links.lastChild.onclick=e=>{e.preventDefault();$('study').scrollIntoView();};
 $('route').append(links);
 $('current').replaceChildren(box('line',el('h2','海外消息'),link('../pulse/','全球观察 ›')));
 if(now){
   $('current').append(link(now.url,'下次关注　'+now.date+' '+now.time+'　'+now.title+' ↗','schedule'),note('北京时间，日程可能调整。'+now.ask));
 }
 $('current').append(note(feed.updated?'按标题关键词匹配到 '+news.length+' 条。只说明主题相关，不能据此推断企业已受影响。':'暂无可用快照，请联网重试。'));
 $('current').append(...news.slice(0,3).map(story));
 if(news.length>3){
   const d=el('details');d.append(el('summary','其余 '+(news.length-3)+' 条'),...news.slice(3).map(story));$('current').append(d);
 }
}
function companies(){
 $('find').value='';
 option($('sector'),theme.routes[route][2].map(x=>[x,x]));
 selectSector();
}
function selectSector(){
 $('find').value='';
 const ids=C.stockList(market,$('sector').value,theme.routes[route][3]);
 $('coverage').textContent=market?market.day+' 收盘 · '+ids.length+' 只。示例在前，其余按代码排序。同行业务可能不同。':'暂时无法读取名册。';
 code=ids[0]?.code;updateList();company();
}
function updateList(){
 const all=C.stockList(market,$('sector').value,theme.routes[route][3],$('find').value),host=$('matches');
 host.replaceChildren();
 if(!all.length){host.append(note('暂无匹配，请切换行业或修改搜索。'));return;}
 let offset=0;
 const more=btn('查看更多 ↓',extend,'more');
 function extend(){
   more.remove();
   for(const r of all.slice(offset,offset+4)){
     const b=btn('',()=>{code=r.code;company();$('company').scrollIntoView({block:'nearest'});},'ticker');
     b.dataset.code=r.code;
     b.setAttribute('aria-pressed',String(r.code===code));
     b.append(el('b',r.name),el('small',r.code),el('span',r.quote?(r.quote[0]/100).toFixed(2):'—'),rate(r.quote?.[1]));host.append(b);
   }
   offset+=4;
   if(offset<all.length)host.append(more);
 }
 extend();
}
function company(){
 const target=$('company');target.replaceChildren();
 if(!code)return;
 for(const b of document.querySelectorAll('.ticker'))b.setAttribute('aria-pressed',String(b.dataset.code===code));
 target.append(box('line',el('h3',market.names[code]+' · 披露'),link('../stock/#'+code,'看 K 线 ›')));
 const notices=C.notices(feed,code);
 if(notices.length){
  target.append(note('收录的公司公告，不限当前主题。请查是否提及相关产品、地区或合同。'),...notices.slice(0,2).map(story));
 }else target.append(note('本期未收录该公司公告，请在巨潮资讯核对原始披露。'));
 target.append(box('line',link('../market/#research/'+code,'十年财务 ›'),link('https://www.cninfo.com.cn/new/fulltextSearch?notautosubmit=&keyWord='+code,'巨潮资讯 ↗')));
}
function historyPanel(){
 const host=$('past');host.replaceChildren();
 if(!meta||!papers){
  host.append(note(error?'历史文件未载入，请联网刷新。':'正在读取历史事件…'));return;
 }
 events=C.archive(papers,key);selection=events.find(e=>e.date===theme.example)||events[0];
 if(!selection){host.append(note('此主题暂无资料。'));return;}
 const picker=el('select','','events');picker.id='event';picker.setAttribute('aria-label','选择历史事件');
 option(picker,events.map((e,i)=>[i,e.date+'　'+e.title]));
 picker.value=String(events.indexOf(selection));picker.onchange=()=>{selection=events[+picker.value];plot();};
 chosen=theme.routes.slice(0,2).map(r=>r[3]);
 const switches=box('switches');
 for(const i of [0,1]){
  const s=el('select','','match'+i);s.setAttribute('aria-label','对照股票 '+(i+1));
  option(s,Object.entries(meta.stocks).map(([k,v])=>[k,v.name+' '+k]));
  s.value=chosen[i];s.onchange=()=>{
    const old=chosen[i];chosen[i]=s.value;
    if(chosen[i]===chosen[1-i]){chosen[1-i]=old;switches.children[1-i].value=old;}
    plot();
  };
  switches.append(s);
 }
 const selected=box('');selected.id='eventInfo';const visual=box('');visual.id='paths';
 host.append(picker,selected,switches,visual,note('独立的历史对照，可更换两家公司。取事件日期后首个 A 股交易日收盘为起点，按未复权收盘价计算。跨除权息、缺日或观察期不足时留空。'),
   box('line',link('../calendar/#cases','事件对照 ›'),link('../lab/#events','六年事件档案 ›')));
 plot();
}
function quotes(id){
 const file=meta.sectors.indexOf(meta.stocks[id].sector);
 if(!files.has(file))files.set(file,readDeskArchive('../lab/data/bars'+file+'.bin',true).catch(e=>{files.delete(file);throw e;}));
 return files.get(file).then(g=>g[id]);
}
async function plot(){
 const n=++token,e=selection,period=+$('period').value,target=$('paths');
 if(!target||!e)return;
 $('eventInfo').replaceChildren(link(e.url,e.title+' ↗','headline'),el('small',e.source+' · '+events.length+' 条存档可切换'));
 target.replaceChildren(note('正在核对日线…'));
 try{
  const groups=await Promise.all(chosen.map(quotes));if(n!==token)return;
  const traces=groups.map(r=>C.trace(meta,r,e.date,period));
  target.replaceChildren(box('line compare',...traces.map((t,i)=>t.error?el('small',t.error):rate(t.pct))));
  if(traces.some(t=>t.error)){target.append(note('缺少可比区间。可切换观察期或历史事件。'));return;}
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 350 166');svg.setAttribute('aria-label','两只股票相对起点收盘的涨跌幅');svg.setAttribute('role','img');
  function draw(tag,attrs,value=''){const v=document.createElementNS(ns,tag);for(const [k,val] of Object.entries(attrs))v.setAttribute(k,val);v.textContent=value;svg.append(v);}
  const values=traces.flatMap(t=>t.values),max=Math.max(0.01,...values),min=Math.min(-0.01,...values);
  const x=j=>50+j*285/period,y=v=>19+113*(max-v)/(max-min);
  for(const v of [max,0,min]){
   if(v&&(Math.abs(y(v)-y(0))<14))continue;
   draw('path',{d:'M47 '+y(v)+' H340',stroke:v?'#2c4158':'#5d7896','stroke-width':'1'});
   draw('text',{x:42,y:y(v)+4,'font-size':'11','text-anchor':'end',fill:'#b6cae6',stroke:'none'},v.toFixed(1)+'%');
  }
  traces.forEach((t,i)=>{
    const color=i?'#f8b767':'#70c3ff';
    draw('path',{d:t.values.map((v,j)=>(j?'L':'M')+x(j)+' '+y(v)).join(' '),stroke:color,'stroke-width':2.2,fill:'none'});
    draw('circle',{cx:x(period),cy:y(t.pct),r:3.5,fill:color,stroke:'none'});
  });
  for(const [date,j] of [[traces[0].base,0],[traces[0].end,period]])draw('text',{x:x(j),y:156,'font-size':12,'text-anchor':j?'end':'start',fill:'#b6cae6',stroke:'none'},date);
  target.append(svg);
  const relation=traces.some(t=>t.pct===0)?'有股票持平':traces[0].pct*traces[1].pct<0?'一涨一跌':traces[0].pct>0?'双双上涨':'双双下跌';
  target.append(el('p','这 '+period+' 个交易日两股'+relation+'。'+(key==='oil'&&chosen.join(',')==='601857,601111'?'开采和航油成本的影响可能不同，两只股票也未必反向走。':'行业、汇率、大盘和公司自身消息都可能改变结果。')+'这段走势不能证明消息造成了涨跌。'));
  target.append(box('line',...chosen.map(c=>link('../lab/#case/'+c+'/'+e.group+'-'+e.date,meta.stocks[c].name+' 日线 ›'))));
 }catch{if(n===token)target.replaceChildren(note('日线未能载入，请联网刷新。'));}
}
function change(){
 const id=location.hash.slice(1);
 key=Object.hasOwn(C.themes,id)?id:'oil';theme=C.themes[key];route=0;token++;
 for(const a of $('tabs').children){if(a.hash==='#'+key)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
 document.title=theme.name+' · 国际产业链 · Stock Desk';
 front();companies();historyPanel();window.scrollTo(0,0);
}
$('find').oninput=updateList;
$('find').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('matches').querySelector('.ticker')?.click();};
$('sector').onchange=selectSector;$('period').onchange=plot;
addEventListener('hashchange',change);change();
(async()=>{
 feed=await fetch('../data/feed.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>({}));
 market=await readMarket(feed).catch(()=>null);
 front();companies();
})();
(async()=>{
 try{
  const files=await Promise.all(['data/index','oil','fed','context'].map(k=>fetchData('../lab/'+k+'.json')));
  meta=files[0];papers=files.slice(1).flat();
 }catch{error=true;}
 historyPanel();
})();
})();
