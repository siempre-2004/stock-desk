(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const make=(tag,text='',cls='')=>{
   const el=document.createElement(tag);
   if(text!=='')el.textContent=text;
   if(cls)el.className=cls;
   return el;
 };
 const anchor=(url,text)=>{const a=make('a',text);a.href=url;return a;};
 const unique=rows=>new Set(rows.map(r=>r.code)).size;
 const finite=Number.isFinite;
 const money=n=>!finite(n)?'—':Math.abs(n)>=1e8?(n/1e8).toFixed(2)+' 亿':Math.abs(n)>=1e4?(n/1e4).toFixed(2)+' 万':n.toFixed(2)+' 元';
 const exact=n=>finite(n)?n.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})+' 元':'—';
 const tone=n=>n>0?'positive':n<0?'negative':'';
 const dayOnly=r=>!/(?:连续|累计|期间|异常|交易日内)/.test(r.reason)&&/(?:日(?:涨幅|跌幅|价格|振幅|换手率|收盘)|当日)/.test(r.reason);
 // A stock can meet two or more one-day thresholds with identical seats.
 // Preserve every reason, but display such figures only once in a ranking.
 function combine(rows){
   const seen=new Map(),entries=[];
   for(const row of rows){
     if(!dayOnly(row)){entries.push(row);continue;}
     const key=JSON.stringify([row.day,row.code,row.buy,row.sell,row.net,row.inst]);
     const current=seen.get(key);
     if(current)current.reasons.push(row.reason);
     else {
       const copy={...row,reasons:[row.reason]};
       seen.set(key,copy);entries.push(copy);
     }
   }
   return entries;
 }
 const net=r=>$('party').value?r.inst?.[2]:r.net;
 const mini=d=>d.slice(5).replace('-','/');
 let tape,day,result=[],offset=0;
 const industry=new Map();
 function numbers(title,buy,sell,n){
   const group=make('div','','numbers');
   const pair=(label,value)=>{
     const line=make('div');line.append(make('small',label),value);group.append(line);
   };
   pair(title,make('b',finite(n)?(n>0?'+':'')+exact(n):'待核对',tone(n)));
   pair('买入',make('span',exact(buy)));
   pair('卖出',make('span',exact(sell)));
   if([buy,sell,n].every(finite)&&buy+sell>0){
     const bar=make('div','','barpair');
     for(const value of [buy,sell]){
       const i=make('i');i.style.width=(value/(buy+sell)*100)+'%';bar.append(i);
     }
     bar.setAttribute('aria-hidden','true');group.append(bar);
   }
   if(!finite(n))group.append(make('p','买卖数据缺项或与公布净额不符，暂不比较净额。','note'));
   return group;
 }
 function entry(r){
   const n=net(r),detail=make('details','','entry'),summary=make('summary');
   const title=make('div','','identity');
   title.append(make('b',r.name),make('small',r.code+' · '+mini(r.day)),make('strong',finite(n)?(n>0?'+':'')+money(n):'待核对',tone(n)));
   const why=make('div','','why');
   const reasons=r.reasons||[r.reason];
   why.append(make('span',dayOnly(r)?'单日'+(reasons.length>1?' · '+reasons.length+' 项':''):'区间 / 其他'),reasons[0]);
   summary.append(title,why);
   detail.append(summary);
   detail.ontoggle=()=>{
     if(!detail.open||detail.childElementCount>1)return;
     detail.append(make('p',r.day+' 披露　'+(industry.get(r.code)||'行业待核对'),'note'));
     if(reasons.length>1){
       detail.append(make('p','同日同股、席位数据完全相同，已合并展示。其他上榜原因如下。','note'));
       for(const item of reasons.slice(1))detail.append(make('p','· '+item,'note'));
     }
     const overall=numbers('披露席位净额',r.buy,r.sell,r.net);
     const inst=r.inst?numbers('其中机构席位净额',...r.inst):make('p','未匹配机构记录，无法据此判断机构是否参与交易。','note');
     if($('party').value)detail.append(inst,overall);
     else detail.append(overall,inst);
     if(!dayOnly(r))detail.append(make('p','请核对披露周期。这笔数据不参与单日净额排序。','note'));
     const actions=make('div','','actions');
     actions.append(anchor('../stock/#'+r.code,'看 K 线与公告 ›'),anchor('../market/#research/'+r.code,'查财报 ›'));
     detail.append(actions);
   };
   return detail;
 }
 function append(){
   const page=result.slice(offset,offset+15);
   $('list').append(...page.map(entry));offset+=page.length;
   $('more').hidden=offset>=result.length;
 }
 function filter(){
   const q=$('query').value.trim().normalize('NFKC').toUpperCase();
   const scope=$('scope').value,party=$('party').value,sign=$('sign').value,order=$('order').value;
   const period=tape.rows.filter(r=>!day||r.day===day);
   $('all').textContent=day?'查看五日 ›':'回到最新日 ›';
   $('totals').textContent=(day?mini(day):'五日去重')+' · '+unique(period)+' 只，'+period.length+' 条原因';
   for(const d of $('dates').children)d.setAttribute('aria-pressed',String(d.dataset.day===day));
   const groups=new Map();
   for(const r of period){
     const label=industry.get(r.code);
     if(!label)continue;
     if(!groups.has(label))groups.set(label,new Set());
     groups.get(label).add(r.code);
   }
   const most=[...groups].sort((a,b)=>b[1].size-a[1].size||a[0].localeCompare(b[0],'zh-CN')).slice(0,5);
   $('related').hidden=!most.length;
   $('sectors').replaceChildren(...most.map(([label,codes])=>{
     const button=make('button'),bar=make('i'),v=make('span');
     v.style.width=(codes.size/most[0][1].size*100)+'%';bar.append(v);
     button.append(make('b',label),bar,make('small',codes.size+' 只'));
     button.onclick=()=>{clearControls();$('query').value=label;filter();};return button;
   }));
   const matched=period.filter(r=>{
     if(q&&![r.code,r.name,r.reason,industry.get(r.code)||''].some(s=>s.toUpperCase().includes(q)))return false;
     if(scope&&dayOnly(r)!==(scope==='日'))return false;
     if(party&&!r.inst)return false;
     const n=net(r);
     if(sign==='buy'&&!(n>0)||sign==='sell'&&!(n<0))return false;
     if(order!=='code'&&(!dayOnly(r)||!finite(n)))return false;
     return true;
   }).sort((a,b)=>(order==='code'?0:(net(a)-net(b))*(order==='sell'?1:-1))||b.day.localeCompare(a.day)||a.code.localeCompare(b.code));
   result=combine(matched);
   $('count').textContent=unique(matched)+' 只 · '+matched.length+' 条 · '+(party?'机构':'席位')+'净额';
   $('list').replaceChildren();
   if(matched.length>result.length)$('list').append(make('p','同股同日相同的单日席位数据已合并，展开可看所有匹配原因。','note'));
   offset=0;append();
   if(!result.length){
     const note=make('p','当前范围没有匹配的披露。','note');
     if(day)note.append('可以查看五天的记录，或重置筛选。');
     else note.append('未上榜不能说明没有资金进出。');
     $('list').append(note);
     if(/^\d{6}$/.test(q)&&industry.has(q))$('list').append(anchor('../stock/#'+q,'查看 '+q+' 的 K 线与公告 ›'));
   }
 }
 function clearControls(){
   for(const key of ['scope','party','sign','order'])$(key).selectedIndex=0;
   $('query').value='';
 }
 function launch(){
   clearControls();
   const code=location.hash.slice(1);
   day=tape.day;
   if(/^\d{6}$/.test(code)){$('query').value=code;day='';}
   filter();
 }
 async function start(){
   const load=async(url)=>{
     const r=await fetch(url,{cache:'no-cache'});
     if(!r.ok)throw Error('source unavailable');
     return r.json();
   };
   const feed=await load('../data/feed.json').catch(()=>({}));
   const hasTape=feed.tape?.rows?.length&&feed.tape?.days?.length===5&&feed.tape.day===feed.tape.days.at(-1);
   tape=hasTape?feed.tape:await load('seed.json');
   const sectorMap=feed.market?.groups||await load('../kit/sectors.json').catch(()=>({}));
   for(const [label,codes] of Object.entries(sectorMap))for(const c of codes)industry.set(c,label);
   $('asof').textContent='截至 '+tape.day;
   const latest=feed.indices?.days?.at(-1);
   const stale=latest>tape.day||Date.now()-Date.parse(tape.day+'T17:30:00+08:00')>72*3600000;
   $('status').hidden=hasTape&&!stale;
   $('status').textContent=stale?'最新披露尚未核对，当前显示 '+tape.day+' 的存档。':'当前显示 '+tape.day+' 的备用存档。';
   const dates=tape.days.map(d=>[d,unique(tape.rows.filter(r=>r.day===d))]);
   const max=Math.max(...dates.map(d=>d[1]));
   for(const [d,n] of dates){
     const button=make('button'),bar=make('i'),fill=make('span');
     fill.style.height=(n/max*100)+'%';bar.append(fill);
     button.dataset.day=d;button.setAttribute('aria-label',d+' 上榜 '+n+' 只');
     button.append(make('b',n),bar,make('span',mini(d)));
     button.onclick=()=>{day=d;filter();};$('dates').append(button);
   }
   $('all').onclick=()=>{day=day?'':tape.day;filter();};
   $('reset').onclick=()=>{history.replaceState(null,'',location.pathname+location.search);launch();};
   $('query').oninput=()=>{
     if(location.hash)history.replaceState(null,'',location.pathname+location.search);
     filter();
   };
   $('scope').onchange=()=>{if($('scope').value!=='日')$('order').selectedIndex=0;filter();};
   $('order').onchange=()=>{if($('order').value!=='code')$('scope').value='日';filter();};
   $('party').onchange=$('sign').onchange=filter;
   $('more').onclick=append;
   addEventListener('hashchange',launch);
   $('desk').hidden=false;launch();
 }
 start().catch(()=>{$('status').hidden=false;$('status').textContent='披露资料加载失败，请检查网络后刷新。';});
})();
