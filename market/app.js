(()=>{
 'use strict';
 const $=id=>document.getElementById(id),K=DeskMarket,view=$('view'),sheet=$('sheet'),panel=$('panel');
 const watchKey='stockdesk.feed.follow.v1',configKey='stockdesk.market.v1';
 const node=(tag,cls='',txt='')=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=='')e.textContent=txt;return e;};
 const box=(cls,...nodes)=>{const e=node('div',cls);e.append(...nodes);return e;};
 const btn=(label,fn,cls='')=>{const b=node('button',cls,label);b.type='button';b.onclick=fn;return b;};
 const link=(path,label,cls='')=>{const a=node('a',cls,label);a.href=path;return a;};
 const note=s=>node('p','note',s),head=(s,x)=>box('line',node('h2','',s),x||'');
 const choose=(label,items,value,fn)=>{
   const s=node('select');s.setAttribute('aria-label',label);
   for(const item of items)s.add(Array.isArray(item)?new Option(item[1],item[0]):new Option(item,item));
   s.value=value;s.onchange=()=>fn(s.value);return s;
 };
 const safe=n=>Number.isFinite(n),tone=n=>n>0?'rise':n<0?'fall':'';
 const fmt=(v,p=2)=>safe(v)?v.toFixed(p):'—',pct=n=>safe(n)?(n>0?'+':'')+fmt(n)+'%':'—';
 const money=n=>!safe(n)?'—':Math.abs(n)>=1e12?fmt(n/1e12)+' 万亿':Math.abs(n)>=1e8?fmt(n/1e8)+' 亿':fmt(n/1e4,0)+' 万';
 const count=v=>v.toLocaleString('zh-CN'),cny=v=>safe(v)?money(v*1e4):'—';
 const stock=r=>'../stock/#'+r.code,lab=r=>'../lab/#case/'+r.code,research=r=>'#research/'+r.code;
 const show=(title,...nodes)=>{panel.replaceChildren(...nodes);$('subject').textContent=title;if(!sheet.open)sheet.showModal();panel.scrollTop=0;};
 $('done').onclick=()=>sheet.close();
 sheet.onclick=e=>{if(e.target===sheet&&e.clientY<sheet.getBoundingClientRect().top)sheet.close();};
 let timer;
 function tell(s){
   const toast=$('toast');
   (sheet.open?sheet:document.body).append(toast);
   toast.textContent=s;toast.hidden=false;clearTimeout(timer);timer=setTimeout(()=>toast.hidden=true,2600);
 }
 sheet.onclose=()=>{if(sheet.contains($('toast')))$('toast').hidden=true;};
 function read(key,alt){try{return JSON.parse(localStorage.getItem(key))??alt;}catch{return alt;}}
 function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{tell('当前浏览器无法保存，请检查存储权限。');return false;}}
 const follow=()=>{const a=read(watchKey,[]);return Array.isArray(a)?a.filter(s=>typeof s==='string').slice(0,40):[];};
 function prefs(){
   const settings=read(configKey,{});
   return {tags:settings.tags||{},rules:settings.rules||{},scans:Array.isArray(settings.scans)?settings.scans:[]};
 }
 let tape,db,feed,initials,companyIndex,groupNames,years=new Map(),epoch=0;
 let group='',weight='cap',range='day',sortBy='day',selected='',scan={},order='amount',sortDesc=true;
 const symbols=()=>new Set(follow().map(v=>db.byCode.has(v)?v:companyIndex.get(v)).filter(Boolean));
 const names=s=>s.name+' '+s.code;
 const sorted=(rows,key,desc=true)=>[...rows].sort((a,b)=>safe(a[key])&&safe(b[key])?(desc?b[key]-a[key]:a[key]-b[key]):Number(safe(b[key]))-Number(safe(a[key])));
 function toggle(r,cb){
   let list=follow(),was=symbols().has(r.code);
   if(was)list=list.filter(v=>v!==r.code&&v!==r.name);
   else if(list.length>=40){tell('已满 40 项，请先在每日速览里管理关注。');return;}
   else list.push(r.code);
   if(write(watchKey,list)){tell(r.name+(was?' 已移出自选':' 已加入自选'));cb?.();}
 }
 function timeline(values){
   const e=node('span','spark'),arr=values.filter(v=>v>0);if(arr.length<2)return e;
   const top=Math.max(...arr),bottom=Math.min(...arr);
   const points=values.map((v,i)=>v>0?((i&&values[i-1]>0?'L':'M')+(2+i*88/(values.length-1)).toFixed(1)+' '+(top===bottom?16:3+25*(top-v)/(top-bottom)).toFixed(1)):'').join('');
   e.innerHTML='<svg viewBox="0 0 92 32" aria-hidden="true"><path d="'+points+'"/></svg>';return e;
 }
 function row(r,mode='star',refresh){
   const primary=link(stock(r),'','ticker');
   primary.append(box('who',node('b','',r.name),node('small','',r.code+' · '+r.sector)),timeline(r.trace),
      node('span','',fmt(r.close)),node('strong',tone(r.day),r.traded?pct(r.day):'—'));
   primary.children[1].classList.add(tone(r.day)||'flat');
   const line=box('stockline',primary);
   if(mode==='star'){
     const star=btn('',()=>toggle(r,()=>{paint();refresh?.();}),'star');
     const paint=()=>{
       const has=symbols().has(r.code);
       star.textContent=has?'★':'☆';star.setAttribute('aria-label',(has?'移出自选 ':'加入自选 ')+names(r));star.setAttribute('aria-pressed',String(has));
     };paint();line.append(star);
   }else line.append(btn('设置',()=>edit(r),'edit'));
   return line;
 }
 function paged(rows,render,n=15){
   const list=box('list');let offset=0;
   function add(){
     more.remove();const part=rows.slice(offset,offset+n);
     for(const v of part)list.append(render(v));
     offset+=part.length;
     if(offset<rows.length){more.textContent='再看 '+Math.min(n,rows.length-offset)+' 条 ↓';list.append(more);}
   }
   const more=btn('',add,'more');add();
   if(!rows.length)list.append(note('当前没有匹配项。'));return list;
 }
 function lookup(label,onPick,exclude){
   const input=node('input');input.type='search';input.placeholder=label;input.setAttribute('aria-label',label);input.maxLength=32;
   const hits=box('matches');
   function search(){
     const key=input.value.normalize('NFKC').toLowerCase().trim();
     hits.replaceChildren();if(!key)return;
     const matches=db.all.filter(r=>r.code!==exclude&&(r.code.includes(key)||r.name.toLowerCase().includes(key)||initials[r.code]?.[1]?.startsWith(key)||r.sector.includes(key)));
     matches.sort((a,b)=>Number(b.code===key||b.name===key)-Number(a.code===key||a.name===key));
     for(const r of matches.slice(0,8))hits.append(btn(names(r)+'　'+r.sector,()=>{input.value='';hits.replaceChildren();onPick(r);}));
     if(!matches.length)hits.append(note('没有找到，试试股票简称或代码。'));
   }
   input.oninput=search;
   input.onkeydown=e=>{if(e.isComposing)return;if(e.key==='Enter')hits.querySelector('button')?.click();if(e.key==='Escape'){hits.replaceChildren();input.value='';}};
   return box('searchbox',input,hits);
 }
 function breadth(){
   const n=db.traded.length,flat=n-db.up-db.down;
   const b=box('breadth');
   for(const [label,num,cls] of [['上涨',db.up,'rise'],['平盘',flat,'flat'],['下跌',db.down,'fall']]){
      const part=node('div',cls);part.style.width=(num/n)*100+'%';b.append(part);
   }
   return box('overview',box('turn',node('small','','名册成交额'),node('strong','',money(db.amount))),
     box('ranges',box('line',node('b','rise','上涨 '+count(db.up)),node('small','','平 '+flat),node('b','fall','下跌 '+count(db.down))),b));
 }
 function mapPage(){
   const g=db.groups.find(r=>r.name===selected);
   const left=box('mapcol'),right=box('rankcol');
   const canvas=box('tiles'),legend=box('legend');
   const title=g?g.name:'行业热力图';
   const options=box('toolbar',choose('切换行业',[['','全市场'],...groupNames],selected,v=>{selected=v;mapPage();}),
    choose('热力图面积',[['cap','按市值'],['amount','按成交额']],weight,v=>{weight=v;mapPage();}),
    choose('涨跌区间',[['day','当日涨跌'],['week','近 5 日']],range,v=>{range=v;mapPage();}));
   const data=g?g.trades:db.groups,ranking=g?g.rows:db.groups;
   const heatColor=v=>{
     const colors=v>=0?['#65333c','#82353c','#aa333b','#cc343a','#eb4046','#fa5348']:['#254d46','#1e6451','#167458','#108462','#07966e','#00a679'];
     return safe(v)&&v!==0?colors[Math.min(5,Math.floor(Math.abs(v)*(range==='day'?1.4:.62)))]:safe(v)?'#444854':'#32333c';
   };
   for(const p of [-4,-2,-1,0,1,2,4]){const t=node('span','',pct(p*(range==='day'?1:2)).replace('.00',''));t.style.background=heatColor(p*(range==='day'?1:2));legend.append(t);}
   function paint(){
     const W=canvas.clientWidth,H=canvas.clientHeight;
     if(!W||!canvas.isConnected)return;
     const frag=document.createDocumentFragment();
     for(const {item,x,y,w,h} of K.tiles(data,weight,W,H)){
       const val=item[range],body=g?link(stock(item),'','tile'):btn('',()=>{selected=item.name;mapPage();},'tile');
       const name=item.name;
       const title=name+' · '+pct(val)+' · '+money(item[weight]);
       body.title=title;body.setAttribute('aria-label',title);
       Object.assign(body.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px',backgroundColor:heatColor(val)});
       const size=Math.min(20,Math.floor((w-4)/Math.max(3,name.length)),Math.floor(h/1.65));
       if(size>=10)body.append(node('b','',name));
       if(h>=size+23&&w>=52)body.append(node('span','',pct(val)));
       if(size>=10)body.style.fontSize=size+'px';
       if(size<10)body.tabIndex=-1;frag.append(body);
     }
     canvas.replaceChildren(frag);
   }
   left.append(head(title,g?btn('返回全市场',()=>{selected='';mapPage();}):link('#screen','条件选股 ›')),options,canvas,legend,
    box('line quicklinks',link('../atlas/#sectors','市场图册 ›'),link('#rotation','行业轮动 ›'),link('../tape/','龙虎榜 ›'),link('../radar/','追高对照 ›')),
    note((g?'每格一只股票。':'每格一个行业，颜色取有数据个股涨跌幅的算术平均。')+'面积按有成交且数据齐全的股票'+(weight==='cap'?'总市值':'成交额')+'分配。'+(range==='week'?'近 5 日未复权。':'')+'点击方格可继续查看。'));
   const sort=choose('排行顺序',[['day','涨幅优先'],['loss','跌幅优先'],['amount','成交额'],['cap','总市值']],sortBy,v=>{sortBy=v;mapPage();});
   const key=['day','loss'].includes(sortBy)?range:sortBy;
   right.append(head(g?'板块个股 · '+g.rows.length:'行业排行 · '+data.length,sort));
   if(g){
     right.append(box('line subhead',node('span','',g.up+' 只上涨 · '+(g.rows.length-g.trades.length)+' 只无有效报价'),
       btn('在本行业筛选',()=>{scan={sector:g.name};location.hash='screen';})));
     right.append(paged(sorted(ranking,key,sortBy!=='loss'),r=>{
       const elem=row(r);
       const metric=key==='amount'||key==='cap'?key:weight;
       elem.querySelector('small').textContent=r.code+' · '+(metric==='amount'?'成交 ':'市值 ')+money(r[metric]);
       if(range==='week'){
         elem.querySelector('strong').textContent=pct(r.week);elem.querySelector('strong').className=tone(r.week);
       }
       return elem;
     }));
   }else{
     right.append(box('rank names',node('small','','行业 / 有效家数'),node('small','',key==='cap'?'总市值':'成交额'),node('small','',range==='day'?'平均涨跌':'5 日平均')));
     right.append(paged(sorted(ranking,key,sortBy!=='loss'),s=>{
       const el=btn('',()=>{selected=s.name;mapPage();window.scrollTo(0,0);},'rank');
       el.append(box('pair',node('b','',s.name),node('small','',range==='day'?s.trades.length:s.n5)),node('span','',money(s[key==='cap'?'cap':'amount'])),node('b',tone(s[range]),pct(s[range])));return el;
     },14));
   }
   view.replaceChildren(breadth(),box('cols',left,right));watchResize(canvas,paint);
 }
 let observer;
 function watchResize(el,fn){observer?.disconnect();observer=new ResizeObserver(fn);observer.observe(el);fn();}
 function edit(r){
   const p=prefs(),old=p.rules[r.code]||{},form=node('form','editor'),inputs={};
   for(const [k,label] of [['tag','分组'],['above','收盘价 ≥ 元'],['below','收盘价 ≤ 元'],['move','日涨跌绝对值 ≥ %']]){
     const lab=node('label','',label),i=node('input');
     if(k==='tag'){i.maxLength=12;i.placeholder='如 航空、观察中';i.value=p.tags[r.code]||'';}
     else {i.type='number';i.min='0.01';i.step='0.01';i.inputMode='decimal';i.placeholder='留空不提醒';i.value=old[k]||'';}
     inputs[k]=i;lab.append(i);form.append(lab);
   }
   const save=node('button','primary','保存分组与提醒');save.type='submit';
   form.append(note('在自选页按最新收盘检查条件，清空数字可关闭提醒。仅在本机显示，不会在后台推送。'),save);
   form.onsubmit=e=>{
     e.preventDefault();
     const rule=Object.fromEntries(['above','below','move'].map(k=>[k,Number(inputs[k].value)]));
     if(rule.above&&rule.below&&rule.above<=rule.below){tell('上限需要大于下限');return;}
     p.tags[r.code]=inputs.tag.value.trim();p.rules[r.code]=rule;
     if(write(configKey,p)){sheet.close();group='';watchPage();}
   };
   const del=btn('移出自选',()=>toggle(r,()=>{sheet.close();group='';delete p.rules[r.code];delete p.tags[r.code];write(configKey,p);watchPage();}),'remove');
   show(names(r),form,del);
 }
 function watchPage(){
   const p=prefs(),picked=[...symbols()].map(c=>db.byCode.get(c)).filter(Boolean);
   const tags=[...new Set(picked.map(r=>p.tags[r.code]||'未分组'))];
   if(!tags.includes(group))group='';
   const shown=picked.filter(r=>!group||(p.tags[r.code]||'未分组')===group);
   const left=box('watchcol'),right=box('rankcol');
   const picker=lookup('添加股票、代码或首字母',r=>{
     if(symbols().has(r.code)){edit(r);return;}
     toggle(r,()=>{group='';watchPage();});
   });
   left.append(head('我的自选 · '+picked.length,choose('自选分组',[['','全部分组'],...tags],group,v=>{group=v;watchPage();})),picker);
   const alerts=box('alerts');
   for(const r of shown){
     const hits=K.hits(r,p.rules[r.code]);
     if(hits.length)alerts.append(btn(r.name+'　'+hits.join('、')+'　›',()=>edit(r)));
   }
   if(alerts.childElementCount)left.append(alerts);
   if(!picked.length){
     left.append(note('搜索添加，或点 ☆ 加入自选。已有关注的股票会自动出现在这里。以下为分行业示例。'));
     for(const c of ['000665','601857','601111','920047','300604','603066'])if(db.byCode.has(c))left.append(row(db.byCode.get(c),'star',watchPage));
   }else{
     left.append(...shown.map(r=>{
       const wrap=box('tracked',row(r,'settings'));
       const rule=p.rules[r.code]||{},parts=[p.tags[r.code]||'未分组',rule.above?'收盘 ≥ '+rule.above:'',rule.below?'收盘 ≤ '+rule.below:'',rule.move?'涨跌幅绝对值 ≥ '+rule.move+'%':'',!r.traded?tape.missing[r.code]:''].filter(Boolean);
       wrap.append(node('small','',parts.join('　')),link(research(r),'研究 ›'));return wrap;
     }));
   }
   left.append(note('点「设置」分组或配置收盘提醒。仅保存在当前浏览器，与每日速览共用 40 项关注，关键词不计入股票数。'),box('links',link('../pocket/','提醒与换机 ›','jump'),link('../#homePage','管理资讯关注 ›','jump')));
   right.append(head('自选动态',link('../calendar/','经济日历 ›')));
   const news=stories(shown);right.append(news);
   view.replaceChildren(box('cols',left,right));
 }
 function stories(rows){
   const ids=new Set(),lines=[];
   for(const item of [...(feed.items||[]),...(feed.companyItems||[])].sort((a,b)=>b.date.localeCompare(a.date))){
    if(ids.has(item.url)||!/^https?:\/\//.test(item.url)||!rows.some(r=>r.code===item.code||(!item.code&&item.title.includes(r.name))))continue;
    ids.add(item.url);lines.push(item);
   }
   if(!lines.length)return note(rows.length?'暂未收录匹配的新闻和公告。可到个股详情核对公司披露。':'加入自选后，这里会显示收录到的新闻和公告。');
   return paged(lines,item=>{
     const a=link(item.url,'','news');a.target='_blank';a.rel='noopener noreferrer';
     a.append(node('small','',item.date+' · '+item.source),node('b','',item.title+' ↗'));
     if(item.summary&&item.kind!=='notice')a.append(note(item.summary.slice(0,140)));return a;
   },5);
 }
 async function annual(y){
   if(!years.has(y))years.set(y,readDeskArchive(y+'.bin',true).catch(e=>{years.delete(y);throw e;}));
   return years.get(y);
 }
 function saveFile(text,name){
   const a=link(URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'})),'');
   a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 }
 function csv(rows){
   const cell=v=>{
     let s=String(v??'');
     if(typeof v==='string'&&/^[=+@\-\t\r]/.test(s))s="'"+s;
     return '"'+s.replaceAll('"','""')+'"';
   };
   saveFile([['代码','简称','行业','日期','收盘元','涨跌%','5日涨跌%','成交额元','总市值元','PE TTM','PB MRQ','2025年营收同比%','2025年加权ROE%','2025年负债率%','2025年经营净现金流万元'],
    ...rows.map(r=>[(r.code.startsWith('6')?'SH':r.code.startsWith('9')?'BJ':'SZ')+r.code,r.name,r.sector,db.day,r.close,r.day,safe(r.week)?fmt(r.week):'',r.amount,r.cap,r.pe,r.pb,r.growth,r.roe,r.debt,r.flow])]
    .map(r=>r.map(cell).join(',')).join('\r\n'),'StockDesk-screen-'+db.day+'.csv');
 }
 function screenPage(){
   let rows=[];
   const left=box('filters'),right=box('results'),list=box('stocklist'),form=node('form','conditions');
   const countTitle=node('h2'),csvButton=btn('导出 CSV',()=>csv(rows));
   const opt=choose('结果排序',[['amount','成交额'],['cap','市值'],['day','日涨跌'],['week','5 日涨跌'],['close','收盘价'],['pe','市盈率'],['roe','加权 ROE'],['growth','营收同比'],['debt','负债率'],['flow','经营现金流']],order,v=>{order=v;refresh();});
   const dir=btn(sortDesc?'降序 ↓':'升序 ↑',()=>{sortDesc=!sortDesc;dir.textContent=sortDesc?'降序 ↓':'升序 ↑';refresh();});
   function refresh(){
     rows=sorted(db.traded.filter(r=>K.screen(r,scan)),order,sortDesc);
     countTitle.textContent=count(rows.length)+' 只符合';csvButton.disabled=!rows.length;
     const dataLabel={amount:'成交额',cap:'总市值',pe:'PE',growth:'营收同比',debt:'负债率',roe:'ROE',flow:'经营净现金流',week:'5日'};
     list.replaceChildren(paged(rows,r=>{
       const line=row(r);
       if(dataLabel[order]){
         const value=['amount','cap'].includes(order)?money(r[order]):order==='flow'?cny(r.flow):order==='pe'?fmt(r.pe):pct(r[order]);
         line.querySelector('small').textContent=r.code+' · '+dataLabel[order]+' '+value;
       }
       const ticker=line.querySelector('.ticker'),wrapper=box('ticker screened');
       const other=link(research(r),'研究 ›','inspect');
       ticker.querySelector('.spark').remove();
       ticker.replaceWith(wrapper);wrapper.append(ticker,other);return line;
     },15));
   }
   const checks=box('checks'),normal=node('input');normal.type='checkbox';normal.checked=!!scan.normal;
   const lab=node('label','','排除名称含 ST 或退的股票');lab.prepend(normal);checks.append(lab);
   normal.onchange=()=>{scan.normal=normal.checked;refresh();};
   const set=(k,v)=>{scan[k]=v;refresh();};
   form.append(choose('行业',[['','全部行业'],...groupNames],scan.sector||'',v=>set('sector',v)),
     choose('上市板块',[['','全部板块'],'沪市主板','深市主板','科创板','创业板','北交所'],scan.board||'',v=>set('board',v)));
   for(const [k,,,,label] of K.limits){
     if(k==='minGrowth')form.append(node('h3','','2025 年报'));
     const field=node('label','',label),input=node('input');
     input.type='number';input.step='any';input.name=k;input.placeholder='不限';
     input.inputMode=['minDay','minWeek','maxDay','maxWeek','minGrowth','minROE','minFlow'].includes(k)?'text':'decimal';
     input.value=scan[k]??'';input.oninput=()=>set(k,input.value);
     field.append(input);form.append(field);
   }
   form.onsubmit=e=>{e.preventDefault();right.scrollIntoView({block:'start'});};
   function saveScan(){
     const text=node('input');text.type='text';text.maxLength=24;text.placeholder='为这组条件起名';text.setAttribute('aria-label','筛选名称');
     const accept=btn('保存到本机',()=>{
       const p=prefs(),name=text.value.trim();
       if(!name){text.focus();return;}
       if(p.scans.some(q=>q.name===name)){tell('名称已存在，请换一个');return;}
       p.scans.unshift({name,scan,order,sortDesc});
       if(write(configKey,p)){sheet.close();screenPage();}
     },'primary');
     show('保存筛选',text,accept);text.focus();
   }
   const presets=box('presets');
   for(const [i,s] of prefs().scans.entries()){
     const del=btn('×',()=>{const p=prefs();p.scans.splice(i,1);if(write(configKey,p))screenPage();});
     del.setAttribute('aria-label','移除 '+s.name);
     presets.append(box('savedscan',btn(s.name,()=>{scan={...s.scan};order=s.order;sortDesc=s.sortDesc;screenPage();}),del));
   }
   left.append(head('条件选股',btn('重置',()=>{scan={};order='amount';sortDesc=true;screenPage();})),presets,form,checks,
     box('line',btn('保存筛选',saveScan),btn('查看结果 ↓',()=>right.scrollIntoView({block:'start'}),'tiny')),
     note('只看有成交且所选项目齐全的股票。涨跌可输入负数，市盈率筛选只含正值。财报来自固定存档。'));
   right.append(box('line',countTitle,csvButton),box('line sorting',opt,dir),list);
   view.replaceChildren(box('cols screener',left,right));refresh();
 }
 const metricNames=['营业总收入','归母净利润','经营净现金流','加权 ROE','资产负债率','营收同比','销售毛利率','总资产','总负债'];
 const metricValue=(value,k)=>[3,4,5,6].includes(k)?fmt(value)+(safe(value)?'%':''):cny(value);
 const yearIds=Array.from({length:10},(_,i)=>2016+i);
 async function researchPage(code,peerId,token){
   const r=db.byCode.get(code||[...symbols()][0]||'000665');
   if(!r){view.replaceChildren(note('当前名册未收入这个代码。'),link('#research','返回公司研究'));return;}
   const sector=db.groups.find(g=>g.name===r.sector);
   const peer=db.byCode.get(peerId);
   const namesInGroup=sorted(sector.rows.filter(m=>m.code!==r.code),'cap');
   const comp=peer&&peer.code!==r.code?peer:namesInGroup[0];
   const compareTo=b=>{location.hash=research(r)+'/'+b.code;};
   const left=box('company'),right=box('rankcol'),dual=box('cols',left,right);
   const followButton=btn('',()=>toggle(r,()=>{followButton.textContent=symbols().has(r.code)?'已自选':'＋ 自选';}));
   followButton.textContent=symbols().has(r.code)?'已自选':'＋ 自选';
   left.append(lookup('切换公司、代码或首字母',v=>{location.hash=research(v);}),
     box('line',link(stock(r),r.name+' ›','companylink'),link('../tear/#'+r.code,'公司速览 ›'),followButton),node('small','',r.board+' '+r.code+'　'+r.sector),
     box('headline',node('strong','',fmt(r.close)),node('b',tone(r.day),r.traded?pct(r.day):tape.missing[r.code])));
   const values=box('facts');
   for(const [k,v] of [['总市值',money(r.cap)],['成交额',money(r.amount)],['近 5 日',pct(r.week)],['PE · TTM',fmt(r.pe)],['PB · MRQ',fmt(r.pb)],['行业当日均值',pct(sector.day)]])values.append(box('datum',node('small','',k),node('b','',v)));
   const org=initials[r.code]?.[0];
   const report=/^[a-z0-9]+$/i.test(org||'')?'https://www.cninfo.com.cn/new/disclosure/stock?stockCode='+r.code+'&orgId='+org+'#periodicReports':'https://www.cninfo.com.cn/new/fulltextSearch?notautosubmit=&keyWord='+r.code;
   const actions=box('links',link(stock(r),'K 线与公告 ›'),link('../kit/#stock/'+r.code,'历史日线 ›'),link(report,'财报原文 ↗'));
   actions.append(link('../tape/#'+r.code,'龙虎榜 ›'));
   left.append(values,actions);
   const history=box('history',note('按年载入财报…'));left.append(history);
   const choices=choose('同行对照',namesInGroup.map(q=>[q.code,q.name]),comp?.code||'',v=>compareTo(db.byCode.get(v)));
   if(comp&&r.sector!==comp.sector){choices.add(new Option(comp.name,comp.code));choices.value=comp.code;}
   right.append(head('公司对照',choices),lookup('加入其他公司对照',compareTo,r.code));
   const all=[r,comp].filter(Boolean),comparison=box('comparison');right.append(comparison);
   const chat=box('ask');right.append(chat);
   right.append(head('相关新闻与公告',link('../?q='+r.code+'#homePage','更多 ›')),stories([r]));
   view.replaceChildren(dual);
   function compare(label,set,format){
     const line=box('compare',node('small','',label));
     for(const v of all)line.append(format(v));comparison.append(line);
   }
   function textCompare(label,fn){compare(label,all,v=>node('span','',fn(v)));}
   compare('股票',all,v=>link(stock(v),v.name+' ›'));
   textCompare('行业',v=>v.sector);textCompare('市值',v=>money(v.cap));
   textCompare('近 5 日',v=>pct(v.week));textCompare('市盈率 TTM',v=>fmt(v.pe));textCompare('市净率',v=>fmt(v.pb));
   comparison.append(node('h3','','2025 年报'));
   const current=await annual(2025);if(token!==epoch)return;
   for(const k of [0,1,2,3,4,5,6])textCompare(metricNames[k],v=>metricValue(current[v.code]?.[k],k));
   comparison.append(note('默认与同业中市值最大的另一家公司比较。不同业务的估值和负债率不能直接类比。'));
   assistant(chat,r,comp,current,sector);
   let field=0;
   const reports=await Promise.all(yearIds.map(y=>annual(y).catch(()=>null)));
   if(token!==epoch)return;
   function plot(){
     const data=reports.map((year,i)=>({y:yearIds[i],row:year?.[r.code],a:year?.[r.code]?.[field],b:year?.[comp?.code]?.[field]}));
     const xs=data.flatMap(d=>[d.a,d.b]).filter(safe),max=Math.max(0,...xs),min=Math.min(0,...xs);
     const scale=100/(max-min||1),zero=max*scale;
     const chart=box('bars'),line=node('i','zero');
     line.style.top=zero+'%';chart.append(line);
     const key=box('legendline',node('b','keyA',r.name),node('b','keyB',comp?.name||''));
     const hover=box('line readout'),list=node('table','years');
     const header=list.createTHead().insertRow();
     for(const k of ['年度',r.name,comp?.name||''])header.append(node('th','',k));
     const body=list.createTBody();
     function inspect(d){
       hover.replaceChildren(node('small','',d.y+' 年'),node('b','keyA',metricValue(d.a,field)),node('b','keyB',metricValue(d.b,field)));
       for(const b of chart.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.year===String(d.y)));
     }
     for(const d of data){
       const b=btn('',()=>inspect(d),'bar');b.dataset.year=d.y;b.setAttribute('aria-label',d.y+' 年 '+metricNames[field]+' '+metricValue(d.a,field));
       for(const [key,value] of [['A',d.a],['B',d.b]]){
         if(!safe(value))continue;
         const part=node('span','key'+key);part.style.top=(zero-Math.max(0,value)*scale)+'%';part.style.height=Math.abs(value)*scale+'%';b.append(part);
       }
       b.append(node('small','',String(d.y).slice(2)));b.onpointerenter=()=>inspect(d);b.onfocus=()=>inspect(d);chart.append(b);
       const tr=body.insertRow(0);for(const txt of [d.y,metricValue(d.a,field),metricValue(d.b,field)])tr.insertCell().textContent=txt;
     }
     const detail=node('details');detail.append(node('summary','','查看逐年数字'),list);
     history.replaceChildren(head('十年财务',choose('财务指标',metricNames.map((m,i)=>[i,m]),field,k=>{field=+k;plot();})),key,hover,chart,detail,
       note('2016–2025 年报，金额按万元取整后换算。横线表示缺项，未补零。东方财富单源汇总可能包含历史修订、上市前报表和重组影响，不参与历史预测检验。'));
     if(reports.some(q=>!q))history.append(note('部分年度文件未载入，请联网后刷新。'));
     inspect(data.at(-1));
   }
   plot();
 }
 function assistant(host,r,peer,records,sector){
   const form=node('form','askform'),input=node('input'),button=node('button','','查询'),reply=node('p','reply');
   input.placeholder='问这家公司，如 现金流怎么样';input.maxLength=80;input.setAttribute('aria-label','向本地研究助手提问');button.type='submit';
   function answer(q){
     const f=records[r.code],g=records[peer?.code],label=r.name+' 2025 年';
     if(/公告|新闻|消息|原因|为什么/.test(q))reply.textContent='可在下方按披露日期核对收录的新闻和公告。价格和新闻同时变化，仍无法据此确认涨跌原因。';
     else if(/现金|利润|赚|财报|经营|营收|收入|毛利/.test(q)){
       reply.textContent=f?label+'营收 '+cny(f[0])+'元，归母净利润 '+cny(f[1])+'元，经营净现金流 '+metricValue(f[2],2)+'。'+(safe(f[2])&&safe(f[1])&&f[1]*f[2]<0?'两者符号不同，可先核对应收款、存货和非现金损益。':'经营净现金流反映实际收付，和归母利润的统计口径不同。'):label+'未收录完整年报。';
     }else if(/风险|负债|回撤|追高|跌/.test(q)){
       reply.textContent=label+'资产负债率 '+metricValue(f?.[4],4)+'。截至 '+db.day+'，最近 5 日涨跌 '+pct(r.week)+'。'+(r.week>=8?'已触及追高研究中的涨幅门槛，还需要核对 20 日最高价。':'仅凭这组数字无法判断未来回撤。');
     }else if(/同行|对比|比较|差距|估值|市盈|表现/.test(q)){
       reply.textContent=r.sector+' 本日有效样本 '+sector.trades.length+' 只，等权平均 '+pct(sector.day)+'。'+(r.traded?'该股相差 '+fmt(r.day-sector.day)+' 个百分点。':'该股暂无有效日涨跌。')+(peer?' 2025 年加权 ROE 为 '+metricValue(f?.[3],3)+'，'+peer.name+'为 '+metricValue(g?.[3],3)+'。':'');
     }else reply.textContent='可以问当前公司的现金流、同行表现、负债风险或公告。我只核对本站数据，不预测涨跌。';
   }
   form.onsubmit=e=>{e.preventDefault();answer(input.value);};form.append(input,button);
   const prompts=box('links');
   for(const s of ['现金流','同行表现','负债风险'])prompts.append(btn(s,()=>{input.value=s;answer(s);}));
   const copy=btn('复制给 ChatGPT',async()=>{
     const text='请用初学者能理解的话核对以下数据的口径、缺失项与可能的风险，区分事实和假设，不作买卖推荐。只根据我提供的数据回答。'+r.name+' '+r.code+'。'+db.day+' 收盘价 '+fmt(r.close)+' 元，5日涨跌 '+pct(r.week)+'，市盈率 TTM '+fmt(r.pe)+'。东方财富 2025 年报汇总　'+metricNames.map((s,k)=>s+' '+metricValue(records[r.code]?.[k],k)).join('，')+'。横线表示缺失。问题　'+input.value;
     try{await navigator.clipboard.writeText(text);tell('已复制。可粘贴到 ChatGPT。');}catch{const t=node('textarea');t.value=text;show('长按复制',t);t.select();}
   });
   host.append(head('本地研究助手',copy),form,prompts,reply,note('按关键词核对本页数字。未连接 AI，不会自动发送数据。'));answer('同行');
 }
 async function route(){
   const t=++epoch;observer?.disconnect();if(sheet.open)sheet.close();
   const [where,code,peer]=location.hash.slice(1).split('/');
   const page=['watch','screen','research','rotation'].includes(where)?where:'map';
   for(const a of document.querySelectorAll('nav a')){if(a.hash==='#'+page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
   window.scrollTo(0,0);document.title=({map:'A 股市场',rotation:'行业轮动',watch:'我的自选',screen:'条件选股',research:'公司研究'})[page]+' · Stock Desk';
   try{
     if(where==='map'&&code){
       let group;try{group=decodeURIComponent(code);}catch{}
       selected=groupNames.includes(group)?group:'';
       range=peer==='week'?'week':'day';
       if(selected)history.replaceState(history.state,'','#map');
     }
     if(page==='rotation')DeskRotation.render(view,db,tape,name=>{selected=name;range='week';location.hash='map';});
     else if(page==='watch')watchPage();
     else if(page==='screen'){
       view.replaceChildren(note('正在加载选股指标…'));
       const facts=await annual(2025);if(t!==epoch)return;
       for(const r of db.traded){const f=facts[r.code];r.roe=f?.[3];r.debt=f?.[4];r.growth=f?.[5];r.flow=f?.[2];}
       screenPage();
     }else if(page==='research')await researchPage(code,peer,t);
     else mapPage();
   }catch(error){if(t===epoch)view.replaceChildren(note('数据未能完整载入，请检查网络。'),btn('重新加载',()=>location.reload()));}
 }
 async function start(){
   const local=(p,cache='default')=>fetch(p,{cache}).then(r=>{if(!r.ok)throw Error('数据不可用');return r.json();}).catch(()=>({}));
   [feed,initials]=await Promise.all([local('../data/feed.json','no-cache'),local('../kit/issuers.json')]);
   tape=await readMarket(feed);db=K.build(tape);companyIndex=new Map(db.all.map(r=>[r.name,r.code]));
   groupNames=db.groups.map(v=>v.name).sort((a,b)=>a.localeCompare(b,'zh-CN'));
   $('stamp').textContent=db.day+' 收盘';
   const asOf=feed.indices?.days?.at(-1);
   const stale=(asOf&&asOf>db.day)||Date.now()-Date.parse(db.day+'T15:00:00+08:00')>72*3600000;
   if(stale||!feed.updated){$('msg').hidden=false;$('msg').textContent='当前为 '+db.day+' 收盘存档，请核对日期。';}
   const missing=db.all.length-db.traded.length;
   $('coverage').textContent=db.day+' 收盘，沪深京名册 '+count(db.all.length)+' 只，核对通过 '+count(db.traded.length)+' 只，无成交或待核对 '+missing+' 只。只统计名册内有成交且报价通过核对的股票。';
   addEventListener('hashchange',route);addEventListener('storage',e=>{if([watchKey,configKey].includes(e.key))route();});
   addEventListener('pageshow',e=>{if(e.persisted)route();});route();
 }
 start().catch(()=>{view.replaceChildren(note('行情暂时无法载入，请联网重试。'),btn('重试',()=>location.reload()));});
})();
