// Personal shortcuts and watch summaries stay on this device.
(()=>{
 'use strict';
 const $=id=>document.getElementById(id),{sheet,node}=window.Desk;
 const key='stockdesk.shortcuts.v1',defaults=['watch','scan','capital','chains'];
 const catalog=[
  ['收盘研究',[
   ['brief','报告','收盘报告','brief/','M5 3h11l3 3v15H5zM9 8h4M9 12h6m-6 4h6'],
   ['atlas','图册','市场图册','atlas/','M3 4v16h18M7 16v-4m4 4V6m4 10V9m4 7V5'],
   ['tear','公司','公司速览','tear/','M2 21h20M5 21V7l9-4v18M14 9h5v12M9 9v2m0 3v2'],
   ['compare','对比','对比走势','#compare','M2 7l6 4 5-7 9 6M2 18l6-3 5 5 9-7']
  ]],
  ['市场与自选',[
   ['watch','自选','我的自选','market/#watch','m12 3 2.8 5.7 6.4 1-4.6 4.4 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.4 6.4-1Z'],
   ['scan','异动','异动扫描','scan/','M2 12h5l3-9 4 18 3-9h5'],
   ['map','热力图','热力图','market/','M3 3h18v18H3zM13 3v18M13 11h8M3 15h10'],
   ['screen','选股','条件选股','market/#screen','M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11M9 4v4h4V4zM14 10v4h4v-4zM6 16v4h4v-4z']
  ]],
  ['资金与行业',[
   ['capital','资金','两融大宗','capital/','M3 8h18l-9-5zM5 11v6m5-6v6m4-6v6m5-6v6M3 21h18'],
   ['tape','龙虎榜','龙虎榜','tape/','M3 20v-9h5v9zm6 0V4h6v16zm7 0v-6h5v6z'],
   ['rotation','轮动','行业轮动','market/#rotation','M3 10a9 9 0 0 1 16-4l2 3M16 9h5V4M21 14a9 9 0 0 1-16 4l-2-3M8 15H3v5'],
   ['research','财务','公司研究','market/#research','M4 3h16v18H4zM8 7h8M8 17v-3m4 3v-6m4 6v-4']
  ]],
  ['全球与事件',[
   ['chains','产业链','产业链','chains/','M10 13a4 4 0 0 0 6 .5l4-4A4 4 0 0 0 14.4 4L12 6.4M14 11a4 4 0 0 0-6-.5l-4 4A4 4 0 0 0 9.6 20l2.4-2.4'],
   ['pulse','全球','全球观察','pulse/','M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20Z'],
   ['calendar','日历','财经日历','calendar/','M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1'],
   ['stock','个股','个股详情','stock/','M3 9h4v8H3zM5 5v4m0 8v3M10 5h4v9h-4zM12 2v3m0 9v4M17 10h4v8h-4zM19 7v3m0 8v4']
  ]],
  ['研究与回测',[
   ['radar','追高','追高对照','radar/','M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9'],
   ['models','模型','模型检验','models/','M4 3v17h17M7 16l4-5 4 3 6-9M8 7h.1M16 6h.1M20 16h.1'],
   ['lab','回测','六年回测','lab/','M9 3h6M10 3v7L4 20q0 1 1 1h14q1 0 1-1l-6-10V3M8 14h8'],
   ['learn','学堂','新手学堂','learn/','M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14']
  ]],
  ['练习与工具',[
   ['sim','模拟','模拟交易','sim/','M3 12a9 9 0 1 1 3 6.7M3 6v6h6M11 8l5 4-5 4z'],
   ['book','组合','组合练习','book/','M10 3a9 9 0 1 0 11 11H10ZM14 3v7h7a8.6 8.6 0 0 0-7-7Z'],
   ['kit','工具','工具区','kit/','M3 7h18v13H3zM9 7V4h6v3M3 12h18M10 12v2h4v-2'],
   ['pocket','提醒','提醒设备','pocket/','M5 10a7 7 0 1 1 14 0v4l2 3H3l2-3ZM10 20q2 3 4 0']
  ]]
 ];
 const apps=new Map(catalog.flatMap(([,group])=>group.map(row=>[row[0],row])));
 const read=()=>{
   try{
     const ids=JSON.parse(localStorage.getItem(key));
     if(Array.isArray(ids)&&ids.length===4&&new Set(ids).size===4&&ids.every(i=>apps.has(i)))return ids;
   }catch{}
   return defaults.slice();
 };
 const app=(id,small,editing=false)=>{
   const [,name,full,url,path]=apps.get(id),a=node(editing?'button':'a');
   a.dataset.app=id;a.title=full;
   if(!editing){
     if(id==='compare'){
       a.href='#compare';a.setAttribute('aria-haspopup','dialog');
       a.onclick=e=>{
         e.preventDefault();
         if(panel.dialog.open)panel.close();
         $('compare').click();
       };
     }else a.href='./'+url;
   }
   a.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
   a.append(small?name:full);return a;
 };
 const panel=sheet('launchpad','全部功能',$('allApps'));
 const edit=node('button','editApps','编辑'),top=node('div','pinHead'),pins=node('div','appGrid pins');
 const reset=node('button','','恢复默认'),help=node('span'),tools=node('div','pinTools');
 const note=node('div','pinNote','仅在本机保存。');
 note.setAttribute('role','status');
 top.append(node('b','','首页常用'),edit);
 tools.append(help,reset);
 panel.body.before(top,pins,tools);panel.body.after(note);
 let saved=read(),draft,slot=0,editing=false;
 function place(){ $('shortcuts').replaceChildren(...saved.map(id=>app(id,true))); }
 function refresh(){
   pins.replaceChildren(...draft.map((id,i)=>{
     const b=app(id,true,true);b.dataset.slot=i;
     b.setAttribute('aria-pressed',String(i===slot));
     b.onclick=()=>{slot=i;refresh();pins.children[i].focus({preventScroll:true});};
     return b;
   }));
   help.textContent='先选位置，再点下方功能替换';
   for(const b of panel.body.querySelectorAll('[data-app]')){
     const i=draft.indexOf(b.dataset.app);
     b.setAttribute('aria-pressed',String(i>=0));
     b.dataset.place=i<0?'':String(i+1);
   }
 }
 function draw(){
   edit.textContent=editing?'保存':'编辑';
   top.firstChild.textContent=editing?'编辑常用功能':'首页常用';
   note.textContent=editing?'选中已有功能可交换位置。仅在本机保存。':'点「编辑」可更换首页的四个入口。';
   pins.hidden=tools.hidden=!editing;
   panel.body.replaceChildren();
   if(!editing){
     const current=node('div','appGrid favorites');
     current.append(...saved.map(id=>app(id,false)));panel.body.append(current);
   }
   for(const [name,group] of catalog){
     const grid=node('div','appGrid');
     for(const [id] of group){
       const b=app(id,false,editing);
       if(editing)b.onclick=()=>{
         const prior=draft.indexOf(id);
         if(prior>=0)draft[prior]=draft[slot];
         draft[slot]=id;slot=(slot+1)%4;refresh();
       };
       grid.append(b);
     }
     panel.body.append(node('h3','',name),grid);
   }
   if(editing)refresh();
   panel.body.scrollTop=0;
 }
 edit.onclick=()=>{
   if(!editing){editing=true;draft=saved.slice();slot=0;draw();return;}
   try{localStorage.setItem(key,JSON.stringify(draft));}
   catch{note.textContent='本机存储不可用，无法保存。';return;}
   saved=draft;place();panel.close();
 };
 reset.onclick=()=>{draft=defaults.slice();slot=0;refresh();};
 panel.dialog.addEventListener('close',()=>{editing=false;draw();});
 $('customize').onclick=()=>{panel.open();edit.click();};
 place();draw();

 let latest;
 const tone=n=>n>0?'rise':n<0?'fall':'';
 function preview({day,n,up,down}){
   const box=$('closingLine');
   breadth(day.slice(5).replace('-','/'),[up,n-up-down,down],box,node('div','miniSummary'));
   box.hidden=false;
 }
 function breadth(date,counts,box,line){
     const a=node('a','breadth'),meter=node('div','breadthRule');
     a.href='./market/';a.title=date+'　涨跌分布与行业热力图';
     line.append(node('span','asDate',date+' 涨跌'));
     counts.forEach((v,i)=>{
       line.append(node('b',tone(1-i),['涨 ','平 ','跌 '][i]+v.toLocaleString('zh-CN')));
       if(v){const part=node('i',tone(1-i));part.style.flexGrow=v;meter.append(part);}
     });
     a.append(line,meter);box.replaceChildren(a);
 }
 function render(m){
   const box=$('closingLine');
   latest=m;
   box.hidden=true;
   if(!m?.day||!m.quotes||!m.groups)return;
   const rows=DeskAlerts.rows(m),date=m.day.slice(5).replace('-','/');
   const line=node('div','miniSummary');
   if(!rows.length){
     const counts=[0,0,0];
     for(const q of Object.values(m.quotes)){
       if(q?.[0]>0&&Number.isFinite(q[1]))counts[1-Math.sign(q[1])]++;
     }
     if(!counts.some(Boolean))return;
     breadth(date,counts,box,line);
   }else{
     const codes=new Set(rows.map(w=>w.code));
     const byCode=DeskScan.compute(DeskMarket.build(m),codes).codes;
     const labels=new Map(DeskScan.rules),ticker=node('div','watchStrip');
     const head=node('a','watchHead');
     head.append(node('span','asDate',date+'　'),node('b','','自选 · '+rows.length));
     head.setAttribute('aria-label',date+' 自选 '+rows.length+' 只');
     const signals=node('a','','异动'),review=node('a','watchReview','自选复盘 ›');
     signals.setAttribute('aria-label','查看自选异动');review.href='./brief/#watch';
     head.href='./market/#watch';signals.href='./scan/#watch';
     line.append(head,signals,review);
     const priority=r=>r.hits.length?2:byCode.get(r.code)?.tags.length?1:0;
     rows.sort((a,b)=>priority(b)-priority(a));
     for(const r of rows){
       const x=byCode.get(r.code),cell=node('a','watchCell');
       const change=x?(x.day>0?'+':'')+x.day.toFixed(2)+'%':'—';
       cell.href=x?'./scan/#'+r.code:'./stock/#'+r.code;
       const label=!x?'暂无有效报价':r.hits[0]||labels.get(x.tags[0])||'未触发异动';
       cell.append(node('b','',r.name),node('strong',tone(x?.day),change),node('small',r.hits[0]?'triggered':'',label));
       if(rows.length===1&&x?.full){
         const t=x.trace.slice(-20),lo=Math.min(...t),range=Math.max(...t)-lo;
         const points=t.map((v,i)=>[2+4*i,range?2+22*(1-(v-lo)/range):13].join(',')).join(' ');
         const trend=node('span','watchTrend '+tone(t.at(-1)-t[0]));
         trend.innerHTML='<svg aria-hidden="true" viewBox="0 0 80 26"><polyline points="'+points+'"/></svg>';
         trend.append(node('small','','近 20 日收盘'));
         cell.classList.add('solo');cell.append(trend);
       }
       ticker.append(cell);
     }
     box.replaceChildren(line,ticker);
   }
   box.hidden=false;
 }
 function update(m){
   try{render(m);}catch{$('closingLine').hidden=true;}
 }
 function sync(){
   saved=read();place();if(!editing)draw();
   if(latest)update(latest);
 }
 addEventListener('storage',e=>{if([key,'stockdesk.feed.follow.v1','stockdesk.market.v1',null].includes(e.key))sync();});
 addEventListener('pageshow',e=>{if(e.persisted)sync();});
 window.DeskHome={update,preview};
})();
