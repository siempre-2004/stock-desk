(()=>{
 'use strict';
 const M=ModelCheck,$=id=>document.getElementById(id);
 const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;};
 const names={base:'往年基准',split:'放量分组',near:'相似走势',logit:'逻辑回归',policy:'逐年选用'};
 const percent=x=>(100*x).toFixed(1)+'%',pct=x=>(x>0?'+':'')+x.toFixed(2)+'%',yuan=x=>(x/100).toFixed(2)+' 元';
 let verified,menu,test,current,fit,estimate,method;
 function track(r){
   const parent=el('span','','track'),bar=el('i');
   bar.style.width=(r*100)+'%';parent.append(bar);return parent;
 }
 function reveal(show){
   $('reveal').setAttribute('aria-expanded',String(show));
   $('reveal').textContent=show?'收起实际结果 ↑':'揭晓 20 日结果 ↓';
   $('actual').hidden=!show;
   if(!show){$('actual').replaceChildren();return;}
   const r=current;
   const trend=r.first?'第 '+r.first+' 日收盘首次触线':'20 日内未触线';
   const text='最低收盘为 '+yuan(r.low)+'（'+pct(r.dip)+'），第 20 日收盘较起点 '+pct(r.d20)+'。'+(r.dip<0?'从最低收盘回到起点需上涨 '+Chase.pct(r.base,r.low).toFixed(2)+'%。':'');
   const p=estimate[method],out=r.first?1:0;
   const score=names[method]+'估计 '+percent(p)+'。本次记 '+out+'，误差为 ('+p.toFixed(4)+' − '+out+')² ≈ '+((p-out)**2).toFixed(4)+'。单次结果不能说明方法好坏。';
   $('actual').replaceChildren(el('b',trend),el('p',text),el('p',score));
 }
 function choose(key){
   method=key;
   for(const btn of $('estimates').children)btn.setAttribute('aria-pressed',String(btn.dataset.key===method));
   const r=current,group=fit.groups[+r.loud],train=fit.training;
   const descriptions={
    base:'以此前完整年份为参考，'+train.n+' 次可比记录里有 '+train.hits+' 次触线。同一年的不同个股都会得到这个估计。',
    split:'当天成交量为此前 5 日均量的 '+r.volume.toFixed(2)+' 倍。往年同样'+(r.loud?'达到':'低于')+' 1.5 倍的 '+group.n+' 次里，有 '+group.hits+' 次触线。',
    near:'从涨幅、高点距离、量倍数和同行表现找往年最相似的 20 次，其中 '+Math.round(estimate.near*Radar.k)+' 次触线。样本很小，相差 1 次就会变化 5 个百分点。',
    logit:'用往年 '+train.n+' 例拟合四个指标的权重，得到这次的估计。遇到极端涨幅，结果可能与其他方法相差很大。'
   };
   $('reason').textContent=descriptions[method];if(!$('actual').hidden)reveal(true);
 }
 function cells(section,values,style=''){
   const tr=section.insertRow();tr.className=style;
   for(const v of values)tr.append(el(section.tagName==='THEAD'?'th':'td',v));
 }
 function prior(){
   const year=+current.year,prev=[year-2,year-1],key=fit.winner;
   $('picked').textContent=year+' 年为什么选'+names[key]+'？';
   const wins=M.methods.slice(1).filter(k=>prev.every(y=>test.annual[y].model[k].loss<test.annual[y].model.base.loss));
   const previous=test.fits[year-1].winner;
   const demoted=previous!=='base'&&previous!==key&&!wins.includes(previous)?names[previous]+'上年没有胜过基准，本年暂停使用。':'';
   $('why').textContent=demoted+(wins.length?'前两年都比基准误差小的有'+wins.map(k=>names[k]).join('、')+'。':'三种候选方法中没有一项在前两年都胜过基准。');
   const table=$('prior'),head=table.tHead,body=table.tBodies[0];
   head.replaceChildren();body.replaceChildren();
   cells(head,['方法',...prev.map(y=>y+' 年'),'本年']);
   for(const k of M.methods)cells(body,[names[k],...prev.map(y=>test.annual[y].model[k].loss.toFixed(4)),k===key?'选用':k==='base'?'对照':wins.includes(k)?'候补':'暂停'],k===key?'selected':'');
 }
 function rank(){
   const period=$('period').value,stats=period==='all'?test.total:test.annual[period];
   const label=period==='all'?'2024 至 2026 年':period+' 年',result=stats.model;
   $('observation').textContent=label+'共 '+stats.n+' 例，'+stats.hits+' 次触线（'+percent(stats.mean)+'）。同一批案例上，概率误差越低越好。';
   const ranking=$('ranking'),labelRow=el('div','','scale label');
   labelRow.append(el('span','方法'),el('span','平均估计'),el('span','误差'));
   ranking.replaceChildren(labelRow);
   for(const k of [...M.ids].sort((a,b)=>result[a].loss-result[b].loss)){
     const row=el('div','','scale '+k);
     const mean=el('div','','avg');mean.append(track(result[k].avg),el('span',percent(result[k].avg)));
     row.append(el('span',names[k]),mean,el('b',result[k].loss.toFixed(4)));ranking.append(row);
   }
   const diff=result.policy.loss-result.base.loss;
   const finding=Math.abs(diff)<1e-12?'逐年选用规则与基准误差相同。':'逐年选用规则的误差比基准'+(diff<0?'低 ':'高 ')+Math.abs(diff).toFixed(4)+'。';
   const none=M.methods.slice(1).every(k=>result[k].loss>=result.base.loss);
   $('takeaway').textContent=finding+(period==='all'?(none?'这三年合起来，三种候选方法也都没有胜过基准。':''):'本年成绩在年底汇总，不能用它重新挑选当年的方法。');
   const misses=$('misses');
   misses.replaceChildren(el('p','事后挑出两个逐年选用规则误差最大的例子，各看一次低估与高估。极端例子不代表整体水平。','note'));
   const subset=test.valid.filter(r=>period==='all'||r.year===+period);
   for(const y of [1,0]){
     const worst=subset.filter(r=>r.y===y).sort((a,b)=>Math.abs(b.policy-y)-Math.abs(a.policy-y))[0];
     if(!worst)continue;
     const link=el('a',(y?'低估':'高估')+' · '+menu.get(worst.code)[0].name+'　'+worst.date+' ›');
     link.href='#'+worst.code+'/'+worst.date;
     link.onclick=()=>{if(location.hash===link.hash)show();};
     misses.append(link);
   }
 }
 function show(){
   const [code,date]=location.hash.slice(1).split('/'),opts=menu.get(code||'000665');
   $('load').hidden=!!opts;$('layout').hidden=!opts;
   if(!opts){
     const back=el('a','查看湖北广电 ›');back.href='#000665';
     $('load').replaceChildren('该代码没有符合条件的追高案例。',back);return;
   }
   current=opts.find(r=>r.date===date)||opts[0];
   const r=current;
   fit=test.fits[r.year];estimate=fit.predict(r);
   $('code').value=r.code;
   $('date').replaceChildren(...opts.map(x=>new Option(x.date,x.date)));$('date').value=r.date;
   $('price').textContent=r.code+' · 起点收盘 '+yuan(r.base);
   $('extra').textContent=r.extra?'该日与 3 月 10 日样本重叠，仅作演示，不进入训练和检验。':date&&date!==r.date?'指定日期无合格记录，已切换到最近一例。':'';
   $('extra').hidden=!$('extra').textContent;
   $('practice').href=$('radar').href='../radar/#'+r.code+'/'+r.date;
   $('candles').href='../lab/#case/'+r.code+'/day-'+r.date+'/practice';
   $('focus').textContent=r.year+' 年初选用 · '+names[fit.winner];
   $('estimates').replaceChildren(...M.methods.map(k=>{
     const b=el('button');b.dataset.key=k;b.append(el('span',names[k]),track(estimate[k]),el('span',percent(estimate[k])));
     b.onclick=()=>choose(k);return b;
   }));
   $('summary').textContent='起点前 5 日涨幅 '+pct(r.move)+'，距 20 日高点 '+pct(r.gap)+'，成交量是前 5 日均量的 '+r.volume.toFixed(2)+' 倍，同行同期 '+pct(r.peer)+'。';
   $('clue').textContent='点各行看计算依据。以上结果用起点当天及以前的数据估算，不能当成未来股价预测。';
   reveal(false);choose(fit.winner);prior();
   document.title=r.name+' · 模型检验 · Stock Desk';
   window.scrollTo(0,0);
 }
 async function start(){
   const meta=await readDeskArchive('../lab/data/index.json');
   const bars=await Promise.all(meta.sectors.map((v,i)=>readDeskArchive('../lab/data/bars'+i+'.bin',true)));
   const db=LabEngine.prepare(meta,Object.assign({},...bars),[]);
   const {records,byCode}=Radar.study(db);
   verified=records.filter(r=>r.factors&&r.year>='2024');
   menu=new Map([...byCode].map(([c,rows])=>[c,rows.filter(x=>x.year>='2024'&&x.factors)]).filter(pair=>pair[1].length));
   test=M.run(records);
   for(const sector of meta.sectors){
     const group=el('optgroup');group.label=sector;
     for(const [c,rows] of menu)if(rows[0].sector===sector)group.append(new Option(rows[0].name,c));
     $('code').append(group);
   }
   $('code').onchange=()=>{location.hash=$('code').value;};
   $('date').onchange=()=>{location.hash=$('code').value+'/'+$('date').value;};
   $('random').onclick=()=>{
     const others=verified.filter(r=>r.code!==current.code||r.date!==current.date),r=others[Math.floor(Math.random()*others.length)];
     location.hash=r.code+'/'+r.date;
   };
   $('period').onchange=rank;
   $('reveal').onclick=()=>reveal($('actual').hidden);
   for(const year of [2024,2025,2026]){
     const s=test.annual[year];cells($('annual').tBodies[0],[year,names[test.fits[year].winner],s.hits+' / '+s.n,s.model.policy.loss.toFixed(4)]);
   }
   rank();addEventListener('hashchange',show);show();
 }
 start().catch(()=>{
    const retry=el('button','重新载入');retry.onclick=()=>location.reload();
    $('layout').hidden=true;$('load').hidden=false;
    $('load').replaceChildren('历史行情未完全载入，请联网重试。',retry);
 });
})();
