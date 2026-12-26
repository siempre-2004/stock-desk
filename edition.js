// Daily edition. Compare closes over the very same dates, never same-length
// arrays from mismatched sessions. Missing prices must not appear as flat returns.
((root)=>{
 'use strict';
 const benchmarks={sh000001:'上证指数',sz399001:'深证成指',sz399006:'创业板指'};
 const positive=v=>Number.isFinite(v)&&v>0;
 const change=(v,b)=>100*(v/b-1);
 const valid=q=>positive(q?.[0])&&Number.isFinite(q[1]);
 const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
 function summary(m){
   const changes=Object.values(m.quotes||{}).filter(valid).map(q=>q[1]).sort((a,b)=>a-b);
   const n=changes.length;
   if(!n)return null;
   const up=changes.filter(x=>x>0).length,down=changes.filter(x=>x<0).length;
   const median=(changes[Math.floor((n-1)/2)]+changes[Math.floor(n/2)])/2;
   return headline({n,median,up,down});
 }
 function headline({n,median,up,down}){
   const major=Math.max(up,down);
   const share=major/n,unit=Math.floor(share*10);
   const word=up>down?'收涨':'收跌';
   const head=unit===10?'全部成交股'+word:unit>=6?(major*10===n*unit?'':'超')+'〇一二三四五六七八九'[unit]+'成个股'+word
     :up>down?'上涨家数多于下跌':down>up?'下跌家数多于上涨':'涨跌家数持平';
   return {n,median,up,down,head};
 }
 function aligned(idx,m,code,span){
   if(!Number.isInteger(span)||span<1||idx?.days?.length<=span||!Array.isArray(idx?.days))return null;
   const days=idx.days.slice(-span-1);
   if(!days.every((d,i)=>/^\d{4}-\d\d-\d\d$/.test(d)&&(!i||d>days[i-1])))return null;
   const tracks=[];
   for(const [k,name] of Object.entries(benchmarks)){
     const all=idx.closes?.[k];
     if(!Array.isArray(all)||all.length!==idx.days.length)return null;
     const a=all.slice(-span-1);
     if(!a.every(positive))return null;
     tracks.push({name,levels:a.map(v=>change(v,a[0]))});
   }
   if(code){
     const t=m?.traces?.[code],q=m?.quotes?.[code];
     if(!valid(q)||m.day!==days.at(-1)||!Array.isArray(t)||!Array.isArray(m.days)||m.days.length!==t.length||t.length<=span||q[0]!==t.at(-1))return null;
     const a=t.slice(-span-1);
     if(!a.every(positive)||!m.days.slice(-span-1).every((d,i)=>d===days[i]))return null;
     tracks.push({name:m.names[code],levels:a.map(v=>change(v,a[0]))});
   }
   return {days,tracks};
 }
 function search(entries,query,initials,limit=5){
   const term=normalize(query);
   if(!term)return [];
   const out=[];
   for(const [code,name] of entries){
     const a=normalize(name),p=initials[code]?.[1]||'';
     const priority=term===code||term===a?0:p===term?1:code.startsWith(term)||a.startsWith(term)||p.startsWith(term)?2:a.includes(term)||code.includes(term)?3:4;
     if(priority<4)out.push({code,name,priority});
   }
   return out.sort((a,b)=>a.priority-b.priority||a.code.localeCompare(b.code)).slice(0,limit);
 }
 root.EditionMath={aligned,summary,search};
 if(!root.document)return;
 const $=id=>document.getElementById(id),{sheet,node}=Desk;
 const link=(url,label,cls='')=>{const a=node('a',cls,label);a.href=url;return a;};
 const pct=x=>(x>=.005?'+':'')+(Math.abs(x)<.005?0:x).toFixed(2)+'%';
 const short=d=>d.slice(5).replace('-','/');
 const modal=sheet('compareSheet','对比走势');
 let idx,market,entries=[],initials={},pending,rankBy='day',groups=[],universe,relative;
 function names(){
   if(!pending)pending=fetch('./kit/issuers.json').then(r=>r.ok?r.json():{}).then(list=>{initials=list||{};}).catch(()=>{pending=null;});
   return pending;
 }
 function rank(){
   const host=$('rankRows');
   const sorted=groups.filter(r=>Number.isFinite(r[rankBy])&&(rankBy==='day'?r.trades.length:r.n5)>=5)
     .sort((a,b)=>b[rankBy]-a[rankBy]||a.name.localeCompare(b.name,'zh-CN'));
   $('viewRanks').hidden=$('rankingDesk').hidden=sorted.length<6;
   if(sorted.length<6)return;
   const visible=sorted.slice(0,3).concat(sorted.slice(-3));
   const extreme=Math.max(.01,...visible.map(g=>Math.abs(g[rankBy])));
   const as=visible.map((g,i)=>{
     const v=g[rankBy],n=rankBy==='day'?g.trades.length:g.n5;
     const a=link('./market/#map/'+encodeURIComponent(g.name)+'/'+rankBy,'',v<0?'negative':v>0?'positive':'');
     const meter=node('i'),bar=node('i');bar.style.width=(Math.abs(v)/extreme*50)+'%';meter.append(bar);
     a.append(node('small','',String(i<3?i+1:sorted.length-5+i)),node('span','',g.name),meter,node('b','',pct(v)));
     a.title=g.name+' · '+n+' 只股票的平均涨跌幅 · 打开行业热力图';return a;
   });
   host.replaceChildren(...as);
   $('rankBase').nextElementSibling.href='./atlas/#sectors/all/'+rankBy;
   $('rankBase').textContent=short(market.day)+' · '+sorted.length+' 个行业，各≥ 5 只等权';
   for(const a of document.querySelectorAll('[data-frame]'))a.setAttribute('aria-pressed',String(a.dataset.frame===rankBy));
 }
 for(const b of document.querySelectorAll('[data-frame]'))b.onclick=()=>{rankBy=b.dataset.frame;rank();};
 $('viewRanks').onclick=()=>{
   const open=$('rankingDesk').classList.toggle('expanded');
   $('viewRanks').setAttribute('aria-expanded',String(open));
 };
 function preview(data){
   const s=data.opening;
   if(!s||!/^\d{4}-\d{2}-\d{2}$/.test(s.day)||!Number.isFinite(s.median)||
    ![s.up,s.down,s.n].every(v=>Number.isInteger(v)&&v>=0)||s.n<=0||s.up+s.down>s.n)return;
   drawLead(data.indices,s.day,headline(s));
   root.DeskHome?.preview(s);
 }
 function publish(data){
   idx=data.indices;market=data.market;
   entries=Object.entries(market?.names||{});
   $('compare').hidden=!aligned(idx,null,null,5);
   const s=market&&summary(market);
   $('editionDay').textContent='';$('viewRanks').hidden=$('rankingDesk').hidden=true;
   universe=relative=null;
   if(!s){
     $('leadTitle').textContent='A 股市场速览';$('leadIntro').textContent='本期缺少完整收盘数据，可继续查阅资讯。';return;
   }
   drawLead(idx,market.day,s);
   $('companyPage').href='./tear/';
   const first=root.DeskAlerts?.rows(market)?.[0];
   if(first)$('companyPage').href='./tear/#'+first.code;
   if(market.groups&&market.traces){universe=DeskMarket.build(market);groups=universe.groups;rank();
    relative=DeskRelative.create(universe,market.days);}
 }
 function drawLead(idx,date,s){
   $('leadTitle').textContent=s.head;
   $('editionDay').dateTime=date;
   $('editionDay').textContent=date.replaceAll('-','.')+'  周'+'日一二三四五六'[new Date(date+'T00:00:00Z').getUTCDay()];
   const compare=aligned(idx,null,null,1),same=compare?.days.at(-1)===date;
   const sh=same?compare.tracks[0].levels[1]:null;
   const main=same?'上证指数'+(Math.abs(sh)<.005?'持平':(sh<0?'跌 ':'涨 ')+Math.abs(sh).toFixed(2)+'%'):s.n.toLocaleString('zh-CN')+' 只有效成交';
   const note=node('span','',main),mid=node('span','','个股涨跌幅中位数 '+pct(s.median));
   $('leadIntro').replaceChildren(note,mid);
   $('leadIntro').title=date+' · '+s.n+' 只有效个股，涨 '+s.up+' 只，跌 '+s.down+' 只';
 }
 function lookup(value){
   const area=$('matches');area.hidden=true;area.replaceChildren();
   if(!value.trim()||!entries.length)return;
   if(!pending&&/[a-z]/i.test(value))names().then(()=>{if(pending&&$('findNews').value===value)lookup(value);});
   const list=search(entries,value,initials,4);
   if(!list.length)return;
   area.hidden=false;
   area.append(node('small','','公司与行情 · '+market.day+' 收盘'));
   for(const {code,name} of list){
     const line=node('div','hitRow'),q=market.quotes[code];
     const a=link('./stock/#'+code,'','hitName');
     a.append(node('b','',name),node('small','',code));
     const detail=link('./tear/#'+code,'公司速览 ›');
     const move=node('span',valid(q)?q[1]<0?'negative':q[1]>0?'positive':'':'',valid(q)?pct(q[1]):'—');
     line.append(a,move,detail);
     if(aligned(idx,market,code,5)){
       const add=node('button','','对比');add.onclick=()=>open(code);
       add.setAttribute('aria-label',name+'与指数对比');line.append(add);
     }
     area.append(line);
   }
 }
 function open(code=''){
   if(!aligned(idx,null,null,5)){modal.body.textContent='尚无连续的指数收盘价。';modal.open();return;}
   let span=code&&!aligned(idx,market,code,10)?5:10;
   if(!aligned(idx,null,null,span))span=5;
   const data=idx,m=market,comparePeers=relative,db=universe;
   const body=modal.body;
   body.innerHTML='<div class="compareHead"><input id="compareQuery" type="search" placeholder="添加个股，搜名称、代码或首字母" maxlength="30" autocomplete="off" aria-label="选择一只股票与指数对比"><button id="detach">移除</button></div><div id="compareResults"></div><div id="spans" class="channels"></div><div id="compareWindow"></div><div id="compareChart" tabindex="0" role="slider" aria-label="逐日查看累计涨跌幅"></div><div id="compareNumbers"></div><p id="compareNote"></p><a id="openPeers" hidden></a><p class="fine">按住图表左右拖动，或用方向键逐日查看。起点收盘设为 0%，每条线都是相对起点的累计涨跌幅。个股采用未复权参考价，除权、分红及停牌前值可能影响结果。</p>';
   const input=$('compareQuery'),results=$('compareResults'),host=$('compareChart'),readout=$('compareNumbers');
   function pick(){
     const q=input.value.trim();results.replaceChildren();if(!q)return;
     const hits=search(entries,q,initials,5);
     if(!hits.length){results.append(node('p','fine','名册中没有找到这只股票。'));return;}
     for(const r of hits){
       const ok=aligned(data,m,r.code,5);
       const b=node('button','',r.name+'　'+r.code+(ok?'':' · 缺同期数据'));
       b.disabled=!ok;b.onclick=()=>{
         code=r.code;input.blur();input.value='';results.replaceChildren();
         if(!aligned(data,m,code,span))span=aligned(data,m,code,10)?10:5;
         paint();
       };results.append(b);
     }
   }
   input.oninput=()=>{pick();if(!pending)names().then(pick);};
   input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)results.querySelector('button:not([disabled])')?.click();};
   $('detach').onclick=()=>{code='';if(![5,10,20,30].includes(span))span=10;input.value='';results.replaceChildren();paint();};
   function paint(){
     $('detach').hidden=!code;
     input.placeholder=code?m.names[code]+' · '+code+'，搜索切换':'添加个股，搜名称、代码或首字母';
     const periods=(code?[5,10,15,19]:[5,10,20,30]).filter(n=>aligned(data,m,code,n));
     $('spans').replaceChildren(...periods.map(n=>{
       const b=node('button','',n+' 日');b.setAttribute('aria-pressed',String(span===n));b.onclick=()=>{span=n;paint();};return b;
     }));
     // Keep the same unadjusted close window when moving from indices to peers.
     const {days,tracks}=aligned(data,m,code,span);
     const drill=$('openPeers'),row=db?.byCode.get(code);
     drill.hidden=!code;
     if(code){
       const gap=row&&comparePeers?.(row,span).gaps?.at(-1);
       const label=Number.isFinite(gap)?(Math.abs(gap)<.005?'与同行持平':(gap>0?'高于':'低于')+'同行 '+Math.abs(gap).toFixed(2)+' 个百分点'):'同行与市场对照';
       drill.href='./tear/#'+code+'/'+span;
       drill.textContent='近 '+span+' 日'+label+'　查看对照 ›';
     }
     const w=340,h=170,l=49,r=326;
     const limits=tracks.flatMap(t=>t.levels);
     const lo=Math.min(...limits),hi=Math.max(...limits);
     const step=[.1,.2,.5,1,2,2.5,5,10,15,20,30,50,100,200,500].find(v=>Math.ceil(hi/v)-Math.floor(lo/v)<=4)||Math.ceil((hi-lo)/3);
     const min=lo===hi?-1:Math.floor(lo/step),max=lo===hi?1:Math.ceil(hi/step);
     const x=i=>l+(r-l)*i/span,y=v=>10+(max-v/step)/(max-min)*(h-20);
     const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 '+w+' '+h);
     const draw=(kind,props,txt)=>{
       const el=document.createElementNS(svg.namespaceURI,kind);
       for(const [k,v] of Object.entries(props))el.setAttribute(k,v);
       if(txt)el.textContent=txt;svg.append(el);return el;
     };
     for(let i=min;i<=max;i++){
       draw('path',{d:'M'+l+' '+y(i*step)+'H'+r,stroke:i?'var(--rule)':'var(--muted)','stroke-width':.85,'stroke-dasharray':i?'3 3':'0'});
       draw('text',{x:l-7,y:y(i*step)+4,'text-anchor':'end'},Number((i*step).toFixed(2))+'%');
     }
     const cursor=draw('path',{stroke:'var(--muted)','stroke-width':1,'stroke-dasharray':'3 2'});
     readout.replaceChildren();
     const pins=tracks.map(({name,levels},i)=>{
       const c='var(--series'+i+')';
       draw('polyline',{points:levels.map((v,j)=>x(j)+','+y(v)).join(' '),stroke:c,'stroke-width':i===3?2.7:1.95,'stroke-dasharray':['','6 2','2 3',''][i]});
       const row=node('div'),key=node('i'),n=node('b');key.style.color=c;
       row.append(key,node('span','',name),n);readout.append(row);
       return {point:draw('circle',{fill:c,stroke:'var(--card)','stroke-width':1.2,r:3.6}),n};
     });
     const axis=node('div','axis');axis.append(node('span','',short(days[0])),node('span','',short(days[Math.floor(span/2)])),node('span','',short(days[span])));
     host.replaceChildren(svg,axis);host.setAttribute('aria-valuemin','0');host.setAttribute('aria-valuemax',span);
     let at;
     function move(i){
       at=Math.min(span,Math.max(0,i));cursor.setAttribute('d','M'+x(at)+' 6V'+(h-6));
       const desc=tracks.map(({name,levels},j)=>{
         const v=levels[at],{n,point}=pins[j];n.textContent=pct(v);point.setAttribute('cx',x(at));point.setAttribute('cy',y(v));return name+pct(v);
       });
       $('compareWindow').textContent=days[0]+' 至 '+days[at]+' · 累计涨跌';
       const gap=tracks.at(-1).levels[at]-tracks[0].levels[at];
       $('compareNote').textContent=tracks.at(-1).name+'相比上证指数'+(Math.abs(gap)<.005?'持平。':(gap>0?'高 ':'低 ')+Math.abs(gap).toFixed(2)+' 个百分点。');
       host.setAttribute('aria-valuenow',at);host.setAttribute('aria-valuetext',days[at]+' '+desc.join('，'));
     }
     const scrub=e=>{const box=svg.getBoundingClientRect();move(Math.round(((e.clientX-box.left)/box.width*w-l)*span/(r-l)));};
     host.onpointerdown=e=>{if(e.isPrimary&&e.button===0){host.setPointerCapture(e.pointerId);scrub(e);}};
     host.onpointermove=e=>{if(host.hasPointerCapture(e.pointerId)||e.pointerType==='mouse')scrub(e);};
     host.onkeydown=e=>{
       const atKey={ArrowLeft:at-1,ArrowRight:at+1,Home:0,End:span};
       if(Object.hasOwn(atKey,e.key)){e.preventDefault();move(atKey[e.key]);}
     };
     move(span);
   }
   paint();modal.open();
 }
 $('compare').onclick=()=>open();
 root.Edition={
   preview,
   publish(data){try{publish(data);}catch{ $('rankingDesk').hidden=true; }},
   lookup(value){try{lookup(value);}catch{ $('matches').hidden=true; }}
 };
})(globalThis);
