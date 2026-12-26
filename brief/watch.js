// Read an existing watchlist only on demand. No writes, remote lookups, tracking,
// per-company URLs or notifications on this page. Open single-company routes by click.
((root)=>{
 'use strict';
 const valid=Number.isFinite,positive=x=>valid(x)&&x>0;
 const quote=q=>Array.isArray(q)&&positive(q[0])&&valid(q[1])&&positive(q[2]);
 function observe(m,code){
   const q=m.quotes[code],t=m.traces?.[code];
   if(!quote(q))return {day:null,week:null,close:null};
   const complete=Array.isArray(t)&&t.length===m.days.length&&t.length>=6&&t.at(-1)===q[0]&&
     t.slice(-6).every(x=>Number.isSafeInteger(x)&&x>0);
   return {day:q[1],week:complete?root.DeskMarket.change(t,5):null,close:q[0]/100};
 }
 function comparison(base,values){
   const usable=values.filter(valid),n=usable.length;
   const mean=n>=3?usable.reduce((s,v)=>s+v,0)/n:null;
   return {n,mean,gap:valid(mean)&&valid(base)?base-mean:null};
 }
 function stories(feed,code,until){
   const list=[feed.items,feed.companyItems].flatMap(source=>Array.isArray(source)?source:[]);
   const found=[],seen=new Set(),titles=new Set();
   for(const r of list){
     if(r?.code!==code||!['news','notice'].includes(r.kind)||typeof r.title!=='string'||!r.title.trim()||
        typeof r.source!=='string'||!r.source.trim()||typeof r.url!=='string'||!/^https?:\/\//i.test(r.url)||
        typeof r.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!valid(Date.parse(r.date))||
        new Date(r.date).toISOString().slice(0,10)!==r.date||r.date>until.slice(0,10))continue;
     const key=r.kind+'|'+r.date+'|'+r.title.trim();
     if(seen.has(r.url)||titles.has(key))continue;
     const clock=root.DeskBrief.posted(r);
     if(clock&&clock>until)continue;
     const {label}=root.DeskBrief.timing({clock,date:r.date},feed.market.day);
     seen.add(r.url);titles.add(key);
     const summary=typeof r.summary==='string'?r.summary.replace(/^正文摘录\s*·\s*/,'')
       .replace(/(?:[沪深]市|北交所) \d{6}\s*·.+$/,'').trim():'';
     found.push({date:r.date,title:r.title.trim(),source:r.source,kind:r.kind,clock,label,
       summary:summary&&summary!==r.title?(summary.length>132?summary.slice(0,132)+'…':summary):''});
   }
   return found.sort((a,b)=>b.date.localeCompare(a.date)||b.clock.localeCompare(a.clock));
 }
 function build(feed,until,alerts){
   const m=feed.market,rows=[],seen=new Set();
   for(const alert of alerts.slice(0,40)){
     const code=alert.code;
     if(typeof code!=='string'||!/^\d{6}$/.test(code)||seen.has(code))continue;
     const group=Object.entries(m.groups).find(([,members])=>members.includes(code));
     if(!group)continue;
     seen.add(code);
     const [sector,members]=group,base=observe(m,code);
     const peers=members.filter(id=>id!==code).map(id=>observe(m,id));
     rows.push({...base,code,name:m.names[code],sector,
       dayPeers:comparison(base.day,peers.map(x=>x.day)),weekPeers:comparison(base.week,peers.map(x=>x.week)),
       hits:valid(base.day)?alert.hits:[],rules:alert.count,
       stories:stories(feed,code,until||m.day+' 23:59')});
   }
   return {date:m.day,start:m.days.at(-6),rows,up:rows.filter(x=>x.day>0).length,
     down:rows.filter(x=>x.day<0).length,flat:rows.filter(x=>x.day===0).length,
     missing:rows.filter(x=>!valid(x.day)).length,signals:rows.filter(x=>x.hits.length).length};
 }
 const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
 const box=(cls,...items)=>{const n=el('div','',cls);n.append(...items);return n;};
 const text=(x,unit='%')=>valid(x)?(x>=.005?'+':'')+(Math.abs(x)<.005?0:x).toFixed(2)+unit:'—';
 const tone=n=>n>=.005?'rise':n<=-.005?'fall':'level';
 function action(label,route){
   const button=el('button',label+' ›');
   button.onclick=()=>{
     // Attach only for the click so the packaged app's capture listener rewrites
     // /section/ to /section/index.html without storing a list of company URLs.
     const a=document.createElement('a');
     a.hidden=true;a.href=route();document.body.append(a);
     try{a.click();}finally{a.remove();}
   };
   return button;
 }
 const manage=()=>{const a=el('a','管理自选与提醒 ›');a.href='../market/#watch';return a;};
 function storiesView(x){
   const panel=box('clips');
   for(const kind of ['notice','news']){
     const list=x.stories.filter(s=>s.kind===kind).slice(0,3);
     if(!list.length)continue;
     for(const s of list){
       const item=el('details'),summary=el('summary');
       const meta=(kind==='notice'?'公告':'新闻')+' · '+s.date+'　'+s.label;
       summary.append(el('small',meta),el('span',s.title));
       const source=s.source+(s.clock?' · 页面发布于 '+s.clock:'');
       item.append(summary,el('p',s.summary||'本条未收录正文摘录，可到个股详情核对原文。'),el('small',source));
       panel.append(item);
     }
   }
   if(!x.stories.length)panel.append(el('p','当前资料中没有匹配的公告或新闻。','small'));
   return panel;
 }
 function entry(x){
   const card=el('details','','pick'),title=el('summary');
   const caption=box('issuer',el('b',x.name),el('small',x.code));
   const quoteColumn=(label,n,suffix)=>box('metric',el('small',label),el('b',text(n,suffix),tone(n)));
   title.append(caption,quoteColumn('当日',x.day),quoteColumn('近 5 日',x.week),quoteColumn('日差值',x.dayPeers.gap,' 点'));
   const line=!valid(x.day)?'暂无有效收盘报价':x.hits.length?'触发提醒 · '+x.hits.join('、'):x.rules?'未触发收盘提醒':'未设置收盘提醒';
   const heading=el('div','',x.hits.length?'flag triggered':'flag');
   heading.append(el('span',x.sector+(valid(x.close)?' · 收盘 '+x.close.toFixed(2)+' 元':'')),el('span',line));
   title.append(heading);
   card.append(title);
   const detail=box('pickDetail');
   for(const [period,p] of [['当日',x.dayPeers],['近 5 日',x.weekPeers]]){
     const a=el('span',period+'同行 '+p.n+'只');
     const m=el('span',p.n>=3?'均值 '+text(p.mean):'样本不足');
     const d=el('span','相差 '+text(p.gap,' 点'),tone(p.gap));
     detail.append(box('peerLine',a,m,d));
   }
   const links=box('deepLinks',action('同行深度对照',()=>'../tear/#'+x.code+'/5'),action('K 线与公告',()=>'../stock/#'+x.code));
   detail.append(links,storiesView(x));card.append(detail);
   return card;
 }
 function paint(target,result,updated,open){
   target.replaceChildren();
   const r=result;
   if(!r.rows.length){
     target.append(el('p','尚未匹配到自选股票。请在「我的自选」搜索股票，点星号添加。'),manage());return;
   }
   const title=box('watchHead',el('b',r.date+' 收盘 · '+r.rows.length+' 只自选'),manage());
   const counts=box('watchCounts');
   for(const [name,n,cls] of [['上涨',r.up,'rise'],['平盘',r.flat,'level'],['下跌',r.down,'fall'],['触发提醒',r.signals,'alertCount']]){
     counts.append(box('',el('span',name),el('b',n,cls)));
   }
   target.append(title,counts);
   const missing=r.missing?r.missing+' 只缺报价，未计入涨跌与提醒。':'';
   target.append(el('p',missing+'日差值为本股当日涨跌幅减同行均值，单位为百分点。各期剔除本股，满 3 只同行后等权计算。'+
     (r.start?'近 5 日以 '+r.start+' 收盘为基准，采用未复权价格。':''),'small'));
   const items=box('picks');
   for(const x of r.rows){
     const d=entry(x);d.open=open.has(x.code);
     items.append(d);
   }
   target.append(items,el('p',(updated?'资料更新于 '+updated+'（北京时间）。':'')+'点选股票查看同行样本与最多各 3 条公告、新闻。按页面发布时间或来源日期区分先后，同日无确切时刻的消息不能视为收盘前已知。自选复盘仅在本机生成，不进入打印和离线版。','small'));
 }
 function mount(feed,updated){
   const host=document.getElementById('watch'),body=document.getElementById('watchBody');
   let last=[];
   function sync(){
     if(!host.open){body.replaceChildren();last=[];return;}
     try{
       const opened=new Set(Array.from(body.querySelectorAll('.pick')).flatMap((n,i)=>n.open?[last[i]]:[]));
       const result=build(feed,updated,root.DeskAlerts.rows(feed.market));
       paint(body,result,updated,opened);
       last=result.rows.map(x=>x.code);
     }catch{
       body.replaceChildren(el('p','暂时无法读取本机自选。'),manage());
     }
   }
   function route(){
     if(location.hash!=='#watch')return;
     host.open=true;
     requestAnimationFrame(()=>host.scrollIntoView({block:'start'}));
   }
   host.hidden=false;
   host.addEventListener('toggle',sync);
   addEventListener('hashchange',route);
   addEventListener('storage',e=>{if([null,'stockdesk.feed.follow.v1','stockdesk.market.v1'].includes(e.key))sync();});
   addEventListener('pageshow',e=>{if(e.persisted)sync();});
   addEventListener('beforeprint',()=>{host.hidden=true;});
   addEventListener('afterprint',()=>{host.hidden=false;});
   route();
 }
 root.BriefWatch={build,stories,observe,comparison,mount};
})(globalThis);
