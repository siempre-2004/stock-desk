(()=>{
 'use strict';
 const $=id=>document.getElementById(id),S=DeskScan,K=DeskMarket;
 const make=(tag,txt='',cls='')=>{const e=document.createElement(tag);e.textContent=txt;e.className=cls;return e;};
 const link=(href,t)=>{const e=make('a',t);e.href=href;return e;};
 const group=(cls,...items)=>{const e=make('div','',cls);e.append(...items);return e;};
 const valid=Number.isFinite,tone=n=>n>0?'rise':n<0?'fall':'';
 const pct=n=>valid(n)?(n>0?'+':'')+n.toFixed(2)+'%':'—';
 const format=n=>n.toLocaleString('zh-CN');
 const signed=n=>valid(n)?(n>0?'+':'')+n.toFixed(2):'—';
 const tag=id=>S.rules.find(a=>a[0]===id)[1];
 let warning='',syncWatch,active='all',feed,market,db,all,initials,shown=[],pts=[],current,selected,menu,limit=20,watched;
 const canvas=$('cloud'),modal=$('detail'),watchKey='stockdesk.feed.follow.v1';
 const toHash=name=>history.replaceState(null,'',location.pathname+location.search+'#'+name);
 function chart(){
   const width=canvas.clientWidth,height=canvas.clientHeight;
   if(width<50||height<100)return;
   const ratio=Math.min(3,devicePixelRatio||1);
   canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
   const c=canvas.getContext('2d');c.scale(ratio,ratio);
   const left=38,right=width-18,top=20,base=height-26;
   const dots=shown.filter(r=>valid(r.week));
   let X=10,Y=6;
   for(const r of dots){X=Math.max(X,Math.ceil(Math.abs(r.week)/10)*10);Y=Math.max(Y,Math.ceil(Math.abs(r.day)/5)*5);}
   const x=v=>left+(right-left)*(.5+v/(X*2)),y=v=>top+(base-top)*(.5-v/(Y*2));
   function line(ax,ay,bx,by,color){
     c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.strokeStyle=color;c.lineWidth=.8;c.stroke();
   }
   c.font='11px -apple-system, sans-serif';c.fillStyle='#9cbbd5';c.textAlign='right';
   for(const m of [-1,-.5,0,.5,1]){
     const col=m?'#97bae335':'#97bae38f';
     line(left,y(m*Y),right,y(m*Y),col);line(x(m*X),top,x(m*X),base,col);
     c.textAlign='right';c.fillText(m*Y+'%',left-6,y(m*Y)+4);
     c.textAlign='center';c.fillText(m*X+'%',x(m*X),base+17);
   }
   pts=[];
   for(const r of dots){
     const a=x(r.week),b=y(r.day);pts.push({r,a,b});
     c.beginPath();c.arc(a,b,dots.length>600?1.85:dots.length>160?2.35:3.15,0,Math.PI*2);
     c.fillStyle=r.day>0?'#ff7c79c9':r.day<0?'#32e1b6b7':'#c2ccdbbf';c.fill();
   }
   if(current&&valid(current.week)){
     const a=x(current.week),b=y(current.day);
     c.strokeStyle='#fff5cc';c.lineWidth=1.6;c.beginPath();c.arc(a,b,6,0,Math.PI*2);c.stroke();
     c.fillStyle='#f8ebac';c.beginPath();c.arc(a,b,2.5,0,Math.PI*2);c.fill();
   }
   if(!pts.length){c.fillStyle='#fff';c.fillText('暂无匹配的 5 日数据',x(0),y(0)-9);}
   $('scopeNote').replaceChildren(make('b',tag(active)),make('span',format(pts.length)+' 个点　横轴 5 日 · 纵轴当日'));
   const read=$('inspect');read.replaceChildren();read.disabled=!current;
   if(current)read.append(make('b',current.name),make('span','5 日 '+pct(current.week),tone(current.week)),make('span','当日 '+pct(current.day),tone(current.day)),make('i','›'));
   else read.textContent='试试调整条件或清空搜索';
 }
 function nearest(e){
   const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
   let hit=null,distance=28**2;
   for(const p of pts){const d=(x-p.a)**2+(y-p.b)**2;if(d<distance){hit=p.r;distance=d;}}
   return hit;
 }
 let queued=0;
 canvas.onpointermove=e=>{
   if(e.pointerType!=='mouse'||queued)return;
   queued=requestAnimationFrame(()=>{queued=0;const r=nearest(e);if(r&&r!==current){current=r;chart();}});
 };
 canvas.onclick=e=>{const r=nearest(e);if(r){current=r;chart();open(r);}};
 $('inspect').onclick=()=>{if(current)open(current);};
 function series(r){
   const data=r.trace.slice(-20),values=data.filter(v=>v>0),hi=Math.max(...values),lo=Math.min(...values);
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 332 94');svg.setAttribute('class','plotLine');
   const x=i=>6+320*(i+20-data.length)/19,y=v=>8+(hi-v)*76/(hi-lo||1);
   function draw(type,props){
     const e=document.createElementNS(svg.namespaceURI,type);
     for(const [k,v] of Object.entries(props))e.setAttribute(k,v);svg.append(e);
   }
   for(const line of [8,46,84])draw('path',{d:'M6 '+line+'h320',stroke:'var(--hair)'});
   draw('path',{d:data.map((v,i)=>v>0?((data[i-1]>0?'L':'M')+x(i)+' '+y(v)):'').join(''),stroke:'var(--cool)','stroke-width':2.5});
   data.forEach((v,i)=>{if(v>0)draw('circle',{cx:x(i),cy:y(v),r:i===r.top||i===data.length-1?4:1.8,fill:i===r.top?'var(--warm)':'var(--cool)',stroke:'none'});});
   return svg;
 }
 function open(r){
   selected=r;const box=$('body');box.replaceChildren();
   $('company').textContent=r.name+'　'+r.code;
   const text=t=>make('p',t),info=(a,b)=>group('row',make('small',a),make('b',b));
   box.append(make('p',r.board+' · '+r.sector+' · '+market.day+' 收盘','title'),
     info('收盘价与当日涨跌',r.close.toFixed(2)+' 元　'+pct(r.day)),series(r),
     group('caption',make('span',market.days[0]),make('span','未复权收盘'),make('span',market.day)),
     info('近 5 日涨跌',pct(r.week)),info('20 日最高收盘',r.full?market.days[r.top]+'　'+(r.peak/100).toFixed(2)+' 元':'参考价不足'),
     info('距最高收盘',pct(r.draw)),info('同行当日均值（不含本股）',valid(r.others)?pct(r.others)+' · '+r.peerCount+' 只':'同行不足 5 只'),
     info('与同行相差',valid(r.gap)?signed(r.gap)+' 个百分点':'—'));
   if(r.tags.length){
     box.append(make('h3','为什么进入名单？'));
     for(const key of r.tags){
       const explanation=key==='draw'?'从窗口内更早的最低收盘到最高收盘上涨 '+pct(r.surge)+'，之后回落 '+Math.abs(r.draw).toFixed(2)+'%。':S.rules.find(a=>a[0]===key)[2];
       box.append(text(tag(key)+'　'+explanation));
     }
   }else box.append(text('没有命中本站的异动条件。'));
   const follow=make('button');
   const sync=()=>{follow.textContent=watched.has(r.code)?'已自选 ✓':'＋ 加自选';follow.setAttribute('aria-pressed',String(watched.has(r.code)));};
   const result=make('p','','note');result.setAttribute('role','status');
   syncWatch=()=>{sync();result.textContent='';};sync();follow.onclick=()=>{
     try{
       const old=JSON.parse(localStorage.getItem(watchKey)||'[]');
       if(!Array.isArray(old))throw Error();
       const was=old.includes(r.code)||old.includes(r.name);
       if(!was&&old.length>=40){result.textContent='关注已满 40 项，请先管理自选。';return;}
       localStorage.setItem(watchKey,JSON.stringify(was?old.filter(k=>k!==r.code&&k!==r.name):old.concat(r.code)));
       refresh();sync();result.textContent=was?'已移出自选。':'已加入自选。';
     }catch{result.textContent='无法保存，请检查本机存储。';}
   };
   box.append(group('goLinks',link('../stock/#'+r.code,'K 线与公告 ›'),link('../capital/#'+r.code,'两融与大宗 ›'),follow,
     link('../market/#research/'+r.code,'十年财务 ›'),link('../tape/#'+r.code,'龙虎榜 ›')),result);
   const ids=new Set(),news=[...(feed.items||[]),...(feed.companyItems||[])].sort((a,b)=>b.date.localeCompare(a.date)).filter(x=>{
     if(x.code!==r.code||ids.has(x.url)||!/^https?:\/\//i.test(x.url))return false;
     ids.add(x.url);return true;
   });
   if(news.length){box.append(make('h3','近期相关资料'));for(const a of news.slice(0,3)){
     const l=link(a.url,a.date+'　'+a.title+' ↗');l.className='story';l.target='_blank';l.rel='noopener noreferrer';box.append(l);
   }}
   if(!modal.open)modal.showModal();modal.scrollTop=0;
 }
 $('close').onclick=()=>modal.close();
 modal.onclose=()=>{if(location.hash==='#'+selected?.code)toHash(active);selected=null;syncWatch=null;};
 const secondary=()=>active==='draw'||$('order').value==='draw'?'draw':['lead','lag'].includes(active)||$('order').value==='gap'?'gap':'week';
 function addRows(){
   const target=$('list'),next=Math.min(shown.length,limit+25),key=secondary();
   for(const r of shown.slice(limit,next)){
     const btn=make('button','','item'),name=make('span');
     const label=r.tags.includes(active)?tag(active):r.tags.length?tag(r.tags[0]):r.sector;
     name.append(make('b',r.name),make('small',r.code+' · '+label));
     btn.append(name,make('span',r.close.toFixed(2)),make('span',key==='gap'?signed(r.gap):pct(r[key]),tone(r[key])),make('span',pct(r.day),tone(r.day)));
     btn.onclick=()=>{current=r;chart();open(r);};target.append(btn);
   }
   limit=next;$('more').hidden=next===shown.length;
 }
 function refresh(){
   if(!all)return;
   $('message').textContent=warning;
   watched=new Set(DeskAlerts.rows(market).map(x=>x.code));
   if(modal.open)syncWatch?.();
   const term=$('query').value.normalize('NFKC').trim().toLowerCase(),sector=$('sector').value,board=$('board').value;
   const base=all.list.filter(r=>(!sector||sector===r.sector)&&(!board||board===r.board)&&(!$('mine').checked||watched.has(r.code))&&(!term||r.code.includes(term)||r.name.toLowerCase().includes(term)||r.sector.includes(term)||initials[r.code]?.[1]?.startsWith(term)));
   const count=S.tally(base);
   for(const [id,,desc] of S.rules){
     const btn=menu.get(id);btn.setAttribute('aria-pressed',String(id===active));btn.lastChild.textContent=format(count[id]);
     if(id===active)$('definition').textContent=desc;
   }
   shown=S.order(base.filter(r=>S.matches(r,active)),$('order').value);current=shown.find(r=>valid(r.week))||shown[0];
   $('total').textContent=format(shown.length)+' 只符合';
   $('cmp').textContent={week:'近 5 日',draw:'距高点',gap:'差值(点)'}[secondary()];
   $('list').replaceChildren();$('csv').disabled=!shown.length;
   if(!shown.length){
     $('list').append(make('p',$('mine').checked?'当前自选内没有匹配项。':'没有匹配项。可选择「有成交」查阅其他股票。','note'));
     if($('mine').checked)$('list').append(link('../market/#watch','管理自选 ›'));
   }
   limit=0;addRows();chart();
 }
 function choose(key){
   active=key;toHash(key);
   $('order').value=({draw:'draw',hot:'week',lead:'gap',lag:'gap',gain:'day',drop:'drop',high:'week',low:'drop'})[key]||'abs';
   refresh();
 }
 function clear(){
   for(const id of ['sector','board','query'])$(id).value='';
   $('mine').checked=false;
 }
 function route(){
   const hash=location.hash.slice(1);
   clear();
   if(all.codes.has(hash)){
     active='any';$('query').value=hash;$('order').value='abs';refresh();open(all.codes.get(hash));return;
   }
   if(modal.open)modal.close();
   if(hash==='watch'){$('mine').checked=true;active='any';refresh();return;}
   choose(menu.has(hash)?hash:'all');
   if(/^\d{6}$/.test(hash)){
     $('message').textContent=hash+' '+(market.names[hash]?'当前无有效成交报价。':'不在当前名册。');
   }
 }
 $('csv').onclick=()=>{
   const cell=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,m=>typeof v==='string'?"'"+m:m).replaceAll('"','""')+'"';
   const data=[['日期','代码','股票','行业','收盘元','涨跌幅%','五日涨跌%','距20日最高收盘%','相对同行百分点','条件'],...shown.map(r=>[
     market.day,(r.code[0]==='6'?'SH':r.code[0]==='9'?'BJ':'SZ')+r.code,r.name,r.sector,r.close,r.day,...[r.week,r.draw,r.gap].map(n=>valid(n)?Number(n.toFixed(3)):''),r.tags.map(tag).join('、')])];
   const url=URL.createObjectURL(new Blob(['\ufeff'+data.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
   const a=link(url,'');a.download='StockDesk-'+market.day+'-'+active+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 async function start(){
   const local=p=>fetch(p,{cache:'no-cache'}).then(r=>r.json()).catch(()=>({}));
   [feed,initials]=await Promise.all([local('../data/feed.json'),local('../kit/issuers.json')]);
   market=await readMarket(feed);db=K.build(market);all=S.compute(db);
   $('desk').hidden=false;$('day').textContent=market.day+' 收盘';
   warning=!feed.market||Date.now()-Date.parse(market.day+'T15:00:00+08:00')>72*3600000?'当前显示 '+market.day+' 存档，请核对日期。':'';
   $('coverage').textContent='名册 '+format(db.all.length)+' 只，有效成交 '+format(all.list.length)+' 只。其中 '+format(all.list.filter(x=>x.full).length)+' 只有完整的 20 日参考价。';
   menu=new Map();
   for(const [id,name] of S.rules){
     const b=make('button','','row');b.append(make('span',name),make('b'));b.onclick=()=>choose(id);menu.set(id,b);$('signals').append(b);
   }
   for(const s of db.groups.map(g=>g.name).sort((a,b)=>a.localeCompare(b,'zh-CN')))$('sector').add(new Option(s,s));
   for(const id of ['sector','board','order','mine'])$(id).onchange=refresh;
   $('query').oninput=()=>{if($('query').value.trim()&&active!=='any'){active='any';toHash(active);}refresh();};
   $('more').onclick=addRows;
   $('clear').onclick=()=>{clear();choose('all');};
   addEventListener('hashchange',route);addEventListener('storage',e=>{if(e.key===watchKey||e.key===null)refresh();});
   addEventListener('pageshow',e=>{if(e.persisted)refresh();});
   route();new ResizeObserver(chart).observe(canvas);
 }
 start().catch(()=>{$('message').textContent='暂时无法加载收盘数据，请联网重试。';});
})();
