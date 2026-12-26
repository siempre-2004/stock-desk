(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
  const svg=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`;
  const price=n=>Number.isFinite(n)?n.toFixed(2):'—';
  const signed=n=>!Number.isFinite(n)?'—':n===0?'0.00':(n>0?'+':'')+n.toFixed(Math.abs(n)<.005?3:2);
  const currency=(n,b)=>n===b||b==null?'':n>b?'up':'down';
  const date=d=>d.replaceAll('-','/');
  const market=c=>c.startsWith('6')?'SH':/^[03]/.test(c)?'SZ':'BJ';
  const origin='stockdesk.feed.follow.v1';
  const builtIn={'000665':'湖北广电','601857':'中国石油','601111':'中国国航'};
  let companies={...builtIn},catalog={},cases=[],feed={},code='',name='',items=[],rows=[],kind='all',basis='',stamp,view,timer,remoteRequest;
  const Clock=StockClock;
  let replayDay='',shownDay='',rawItems=[];
  const levels=[15,30,60,90,120];
  const follow=()=>{
    try{return JSON.parse(localStorage.getItem(origin)||'[]').filter(v=>typeof v==='string');}catch{return [];}
  };
  function updateFollow(){
    const saved=follow(),tracked=saved.includes(code)||saved.includes(name);
    $('follow').setAttribute('aria-pressed',String(tracked));
    $('follow').querySelector('span').textContent=tracked?'已关注':'加关注';
  }
  function inform(s){
    $('status').textContent=s;$('status').hidden=false;
    clearTimeout(timer);timer=setTimeout(()=>$('status').hidden=true,2600);
  }
  $('follow').onclick=()=>{
    const saved=follow(),n=saved.findIndex(x=>x===code||x===name);
    if(n===-1&&saved.length>=40){inform('已关注 40 项，请先在每日速览里移除一项。');return;}
    if(n<0)saved.push(code);
    try{localStorage.setItem(origin,JSON.stringify(n<0?saved:saved.filter(x=>x!==code&&x!==name)));}catch{inform('保存失败，请检查浏览器存储设置。');return;}
    inform(n>=0?'已移除代码 '+code:'已加入每日速览的「关注」');
    updateFollow();
  };
  window.addEventListener('storage',updateFollow);
  window.addEventListener('pageshow',updateFollow);

  function selection(attr,selected){
    for(const b of $('terminal').querySelectorAll('[data-'+attr+']'))b.setAttribute('aria-pressed',String(b.dataset[attr]===selected));
  }
  function showNumber(id,n,prev){
    $(id).textContent=price(n);$(id).className=currency(n,prev);
  }
  // Each snapshot uses only the daily bars through its own date, even in weekly
  // and monthly views. Compare integer fen to keep the thresholds inclusive.
  let scans=new Map();
  function prepareScans(){
    scans=new Map();
    $('chase').open=false;
    $('chase').hidden=true;
    let previous=null;
    rows.forEach(([day,,,,close,volume],i)=>{
      const start=i>=5?rows[i-5]:null;
      const peak=i>=19?rows.slice(i-19,i+1).reduce((a,b)=>a[2]>b[2]?a:b):null;
      const sum=start&&basis!=='online'?rows.slice(i-5,i).reduce((s,r)=>s+r[5],0):0;
      const fast=!!start&&close*100>=start[4]*108;
      const near=!!peak&&close*100>=peak[2]*97;
      const loud=sum>0&&volume*10>=sum*3;
      scans.set(day,{start,peak,close,volume,sum,fast,near,loud,previous});
      if(fast&&near)previous=day;
    });
  }
  function showScan(day){
    const scan=scans.get(day);
    $('chase').hidden=!scan;
    if(!scan)return;
    const {start,peak,close,volume,sum,fast,near,loud,previous}=scan;
    const fit=fast&&near;
    const state=!peak?'不足 20 日':fit?'已触发':'未触发';
    $('chase').classList.toggle('alert',fit);
    $('riskState').textContent=state+(loud?' · 放量':'');
    $('riskDate').textContent=day;
    $('riskDate').dateTime=day;
    $('move5').textContent=start?signed((close/start[4]-1)*100)+'%':'—';
    $('move5').className=currency(close,start?.[4]);
    $('fromPeak').textContent=peak?signed((close/peak[2]-1)*100)+'%':'—';
    $('times5').textContent=sum?price(volume*5/sum)+'×':'—';
    const how=[];
    if(view.period==='week'||view.period==='month')how.push('以这根 K 线最后一个已载入的交易日为准。');
    if(basis==='course')how.push('当前使用学堂历史样本。');
    if(start)how.push(start[0]+' 收盘 '+price(start[4]/100)+' 元，5 个交易日后收盘 '+price(close/100)+' 元。');
    if(peak)how.push('含当日在内的 20 个交易日，最高价是 '+peak[0]+' 的 '+price(peak[2]/100)+' 元。');
    if(!peak)how.push('截至这一天，载入的日线不足 20 根，暂不判断是否追高。');
    if(sum)how.push('当日成交 '+price(volume/10000)+' 万股，此前 5 日平均 '+price(sum/50000)+' 万股。');
    else if(basis==='online')how.push('单一来源暂不比较成交量。');
    $('riskHow').textContent=how.join('');
    $('riskRead').textContent=fit?'这 5 天涨得快，收盘又接近高点。假如跌回 5 个交易日前的收盘价，跌幅会是 '+price(100*(1-start[4]/close))+'%。价格也可能继续走高，可以查查同期的业绩和公告。':
      !peak?'切到较晚的交易日，看看对比窗口何时完整。':
      fast?'虽然涨得快，离区间高点还有一段距离。先看涨幅是否来自大跌后的反弹。':
      near?'接近高点，但近 5 日涨幅未达到门槛。横盘时也可能靠近区间上沿。':
      '没触发提醒也可能继续下跌。先对照公司的经营情况，别把价格回落当成估值便宜。';
    if(loud)$('riskRead').textContent+=' 放量只说明成交活跃，买卖双方都参与了交易。';
    $('reviewSignal').hidden=basis==='online'||day===rows.at(-1)[0];
    $('reviewSignal').href=basis==='archive'?'../lab/#case/'+code+'/day-'+day+'/practice':'../pulse/#test/day/'+code+'/'+day;
    $('prevSignal').hidden=!previous;
    if(previous){
      $('prevSignal').textContent='回看上次触发 · '+previous+' →';
      $('prevSignal').onclick=()=>jumpTo(previous);
    }
  }
  function inspect(b,meta){
    stamp=b;view=meta;
    const {index,total,period,study,limit}=meta;
    const newest=index===total-1,aggregate=period==='week'||period==='month';
    const label=aggregate?date(b.begin).slice(5)+'–'+date(b.date).slice(5):b.date;
    const title=aggregate?date(b.date).slice(0,4)+' · '+label:label;
    $('asof').textContent=title+' '+(newest?'收盘':'回看')+(basis==='course'?' · 课程样本':basis==='online'?' · 腾讯':basis==='archive'?' · 历史存档':'');
    $('close').textContent=price(b.c);
    $('current').className=currency(b.c,b.prev);
    $('change').textContent=signed(b.prev==null?null:b.c-b.prev);
    $('pct').textContent=b.change==null?'':signed(b.change)+'%';
    $('previous').textContent=aggregate?'前收':'昨收';
    for(const [id,n] of [['open',b.o],['high',b.h],['low',b.l]])showNumber(id,n,b.prev);
    showNumber('prev',b.prev);
    selection('period',period);selection('study',study);
    $('earlier').disabled=index===0;$('later').disabled=newest;$('reset').disabled=newest&&!replayDay;
    $('zoomIn').disabled=limit<=levels[0]||total<=levels[0];
    $('zoomOut').disabled=limit>=Math.min(total,levels.at(-1));
    const key=$('legend');key.replaceChildren();
    if(period==='line')key.textContent='每日收盘价 · '+meta.from+' 至 '+meta.to;
    else for(const n of [5,10,20])key.append(el('span','ma'+n,'MA'+n+' '+price(b['ma'+n])));
    if(study==='volume')$('indicatorText').textContent='量 '+(b.v>=10000?price(b.v/10000)+' 亿股':price(b.v)+' 万股');
    else if(study==='macd')$('indicatorText').textContent='DIF '+price(b.dif)+'  DEA '+price(b.dea)+'  柱 '+price(b.hist);
    else $('indicatorText').textContent='RSI 14   '+price(b.rsi);
    $('help').textContent=replayDay?(newest?'已到最后一根':'点右箭头揭晓下一根'):aggregate?'按已载入交易日汇总':'沿图拖动查价';
    showScan(b.date);
    if(replayDay&&replayDay!==b.date){
      replayDay=b.date;setPath();
    }
    if(shownDay!==replayDay)paintStories();else markEvents();
  }
  function matchesKind(r,k=kind){
    if(k==='report')return r.kind==='notice'&&/(?:年度|半年度|中期|第?[一二三四1234]季度)报告(?:摘要)?(?:[（(][^()（）]*[）)])?$/.test(r.title.trim());
    return k==='all'||r.kind===k;
  }
  function setPath(){
    const route='#'+code+(replayDay?'/'+replayDay:'');
    if(location.hash!==route)try{history.replaceState(null,'',route);}catch{}
  }
  function showEvents(){
    if(document.body.classList.contains('zoomed'))fullscreen(false);
    $('events').scrollIntoView({block:'start'});
  }
  function toggleDay(){
    if(replayDay){
      replayDay='';setPath();
      if(!stamp){useData(rows,basis);if(basis==='empty')fetchHistory(code);return;}
    }else if(stamp){
      replayDay=stamp.date;setPath();
    }
    chart.review(!!replayDay);
    paintStories();
  }
  $('scopeToggle').onclick=$('asOfToggle').onclick=toggleDay;
  $('toEvents').onclick=showEvents;
  function scope(){
    const day=replayDay||stamp?.date;
    const active=!!replayDay;
    const label=active?'退出回看':'仅看收盘前';
    const lessons=cases.filter(v=>v.symbol.slice(2)===code);
    const exact=lessons.some(v=>v.rows.findIndex(row=>row[0]===day)>=20);
    $('learn').href='../learn/#history'+(lessons.length?'/'+code+(exact?'/candle/'+day:''):'');
    $('learn').lastChild.nodeValue=exact?'当日看线课':'看线课';
    $('peerLink').lastChild.nodeValue=active?'近期同行对比':'与同行对比';
    $('later').setAttribute('aria-label',active?'揭晓后一根':'后一根');
    for(const id of ['asOfToggle','scopeToggle'])$(id).setAttribute('aria-pressed',String(active));
    $('scopeToggle').hidden=!day;$('scopeToggle').textContent=label;
    $('asOfToggle').querySelector('span').textContent=active?'截至 '+day+' · 退出回看':day?'仅看 '+day+' 收盘前':'暂无收盘日';
    $('scopeText').textContent=active?'收盘前可见 · ':stamp&&view.index!==view.total-1?'全部日期，含后续资料 · 所选 ':'全部日期';
    $('asOfDate').textContent=active||stamp&&view.index!==view.total-1?day:'';
    $('asOfDate').dateTime=day||'';
    for(const dot of $('plot').querySelectorAll('[data-session]'))dot.style.display=active&&dot.dataset.session>day?'none':'';
  }
  function markEvents(){
    scope();
    $('linkedTitle').hidden=true;
    if(!stamp||!rows.length){$('linked').hidden=true;return;}
    let matches=0;
    for(const story of $('timeline').children){
      const on=!!story.dataset.bar&&story.dataset.bar>=stamp.begin&&story.dataset.bar<=stamp.date;
      if(on)matches++;
      story.classList.toggle('marked',on);
    }
    const selected=view.index!==view.total-1||!!replayDay;
    const related=stamp.events.filter(r=>matchesKind(r)&&Clock.visible(r,replayDay));
    if(selected&&related.length){
      const notice=related[0].kind==='notice',preview=$('linkedTitle');
      preview.hidden=false;
      preview.replaceChildren(el('span','dot'+(notice?' filing':''),notice?'公告':'新闻'),
        el('span','picked-title',related[0].title));
      preview.insertAdjacentHTML('beforeend',svg('go'));
      preview.onclick=()=>{
        if(document.body.classList.contains('zoomed'))fullscreen(false);
        $('timeline').querySelector('.marked')?.scrollIntoView({block:'center'});
      };
    }
    $('linked').hidden=!matches&&!selected;
    const title=stamp.begin===stamp.date?stamp.date:stamp.begin.slice(5)+' 至 '+stamp.date.slice(5);
    $('linked').replaceChildren(el('span','',title+(matches?' · 新增 '+matches+' 条':' · 暂无新增')));
    const b=el('button','',matches?'查看对应动态':'回到最新');
    b.onclick=()=>matches?$('timeline').querySelector('.marked')?.scrollIntoView({block:'center'}):latest();
    $('linked').append(b);
  }
  const chart=equityChart($('plot'),inspect);
  function jumpTo(day,review=false){
    if(review){replayDay=day;setPath();}
    if(!stamp&&rows.length)useData(rows,basis);
    else {chart.period('day',day);chart.seek(day);chart.review(!!replayDay);}
    if(shownDay!==replayDay)paintStories();
    window.scrollTo(0,0);
    $('plot').focus({preventScroll:true});
  }
  for(const b of document.querySelectorAll('[data-period]'))b.onclick=()=>{
    const previous=replayDay;
    if(!chart.period(b.dataset.period,replayDay))inform('截至所选日期，该周期尚无完整 K 线。');
    else if(previous&&previous!==replayDay)inform('按已结束的周期回看至 '+replayDay+'。');
  };
  for(const b of document.querySelectorAll('[data-study]'))b.onclick=()=>chart.study(b.dataset.study);
  function latest(){
    if(replayDay)toggleDay();
    chart.latest();
  }
  $('earlier').onclick=()=>chart.step(-1);$('later').onclick=()=>chart.step(1);$('reset').onclick=latest;
  $('zoomIn').onclick=()=>chart.span(levels[levels.indexOf(view.limit)-1]);
  $('zoomOut').onclick=()=>chart.span(levels[levels.indexOf(view.limit)+1]);
  function fullscreen(open){
    document.body.classList.toggle('zoomed',open);
    $('expand').setAttribute('aria-pressed',String(open));
    $('expand').title=open?'退出放大':'放大图表';
    $('expand').setAttribute('aria-label',$('expand').title);
    $('expand').innerHTML=open?svg('x'):'<svg viewBox="0 0 24 24"><path d="M3 9V3h6m6 0h6v6m0 6v6H3v-6"/></svg>';
    if(open)window.scrollTo(0,0);
    chart.resize();
  }
  $('expand').onclick=()=>fullscreen(!document.body.classList.contains('zoomed'));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&document.body.classList.contains('zoomed'))fullscreen(false);});
  $('timeRule').onclick=attachSheet($('source'),$('provenance'));
  attachSheet($('research'),$('moreTools'));

  function validLink(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
  function outlook(){
    $('toPulse').href='../pulse/#stock/'+code;
    $('outlook').open=false;
    $('outlook').hidden=true;
    $('noMatch').hidden=false;
    const event=Array.isArray(feed?.items)&&window.PulseRules?.forStock?.(feed,code)?.find(r=>validLink(r.url)&&r.title&&r.theme&&r.effect&&r.check);
    if(!event)return;
    $('noMatch').hidden=true;
    $('outlook').hidden=false;
    $('worldTopic').textContent='推演 · '+event.theme;
    $('worldSource').href=event.url;
    $('worldSource').textContent=event.date+' · '+event.source+'　'+event.title+' ↗';
    $('worldEffect').textContent=event.effect;
    $('worldCheck').textContent=event.check;
    $('worldRefs').replaceChildren();
    for(const [label,url] of event.refs||[]){
      if(!validLink(url))continue;
      const a=el('a','',label+' ↗');
      a.href=url;a.target='_blank';a.rel='noopener noreferrer';
      $('worldRefs').append(a);
    }
  }
  function filingLink(){
    const org=catalog[code]?.[0];
    const url=org?'https://www.cninfo.com.cn/new/disclosure/stock?stockCode='+code+'&orgId='+encodeURIComponent(org)+'#':
      'https://www.cninfo.com.cn/new/fulltextSearch?notautosubmit=&keyWord='+code;
    $('official').href=org?url+'latestAnnouncement':url;
    $('periodic').href=org?url+'periodicReports':url;
  }
  function stories(){
    const seen=new Set(),titles=new Set();
    return [...(feed.companyItems||[]),...(feed.items||[])].filter(r=>{
      if(!['notice','news'].includes(r.kind)||!r.title||!validLink(r.url)||!Clock.valid(r.date))return false;
      if(r.code?r.code!==code:!(r.company===name||r.title.includes(code)))return false;
      if(seen.has(r.url)||titles.has(r.date+r.title))return false;
      seen.add(r.url);titles.add(r.date+r.title);return true;
    }).sort((a,b)=>b.date.localeCompare(a.date));
  }
  function syncSaved(){
    for(const b of document.querySelectorAll('[data-save]')){
      const on=window.isSaved(b.dataset.save);
      b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',on?'编辑已收藏资料':'存入资料夹');
    }
  }
  window.addEventListener('savedchange',syncSaved);
  function paintStories(){
    const host=$('timeline');host.replaceChildren();
    selection('kind',kind);
    shownDay=replayDay;
    const visible=items.filter(r=>Clock.visible(r,replayDay));
    const pool=visible.filter(r=>matchesKind(r));
    $('worldLine').hidden=!!replayDay||kind!=='all';
    if(replayDay)$('outlook').open=false;
    if(view)$('reset').disabled=view.index===view.total-1&&!replayDay;
    $('reportGuide').hidden=kind!=='report';
    for(const r of pool){
      const notice=r.kind==='notice',a=el('article');
      a.dataset.date=r.date;a.dataset.bar=r.bar||'';a.dataset.available=r.available;
      const line=el('div','attribution');
      const when=el('time','',date(r.date));when.dateTime=r.date;
      const timing=el('div','timing');
      const pub=r.published;
      const clock=pub?'页面 '+pub.day.slice(5)+' '+pub.time+(pub.time>='15:00'?' · 收盘后':''):'时刻未核实 · 当日不计';
      timing.append(el('span','',clock));
      if(r.bar){
        const jump=el('button','jump','对照 '+r.bar.slice(5)+' 日 K');
        jump.title='回看 '+r.bar+' 收盘前可见的动态';jump.setAttribute('aria-label',jump.title);
        jump.insertAdjacentHTML('beforeend',svg('go'));jump.onclick=()=>jumpTo(r.bar,true);
        timing.append(jump);
      }else timing.append(el('span','',r.available<rows[0]?.[0]?'早于日线范围':'暂无对应日 K'));
      const source=el('a','source',r.source);source.href=r.url;source.target='_blank';source.rel='noopener noreferrer';
      source.insertAdjacentHTML('beforeend',svg('leave'));
      const save=el('button','mark');save.innerHTML=svg('save');save.dataset.save=r.url;
      save.onclick=()=>window.saveToFolder({title:r.title.slice(0,120),url:r.url,note:[r.date+' · '+r.source,r.summary].filter(Boolean).join('\n')});
      line.append(el('span','dot'+(notice?' filing':''),notice?'公告':'新闻'),when,source,save);
      const h=el('h3'),link=el('a','',r.title);link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';h.append(link);
      a.append(line,h);
      const excerpt=notice&&!/^学堂选录 · /.test(r.summary)?(/^正文摘录/.test(r.summary)?r.summary.replace(/^正文摘录\s*·\s*/,'').split(/(?:沪市|深市|北交所)\s*\d{6}\s*·/)[0]:''):r.summary;
      if(excerpt&&excerpt!==r.title)a.append(el('p','copy',excerpt));
      else a.append(el('span','indexOnly',notice?'仅公告索引，点标题读原文':'仅标题，点标题读原文'));
      a.append(timing);host.append(a);
    }
    if(!pool.length){
      const empty=el('div','empty');
      empty.append(el('h3','',!feed.items?'公司动态暂未加载':replayDay?'截至所选日暂无可核实的记录':'该分类暂无收录'),
        el('p','',!feed.items?'请检查网络后重新加载。':replayDay?'收录范围有限。缺少当日发布时间的资料会延后计入。':'可在巨潮资讯核对公告，或到工具区查找其他来源。'));
      host.append(empty);
    }
    for(const [k,label] of Object.entries({news:'新闻',notice:'公告',report:'财报'})){
      $('eventKinds').querySelector('[data-kind="'+k+'"]').textContent=label+' '+visible.filter(r=>matchesKind(r,k)).length;
    }
    $('coverage').textContent=(feed.updated?'更新于 '+feed.updated.slice(0,16).replace('T',' ')+' · ':'')+'本站仅收录部分资料，按原日期排列。圆点对应首次可纳入的已载入日 K。摘录可能有事后修订，外部链接会显示当前资料。';
    syncSaved();markEvents();
  }
  for(const b of $('eventKinds').querySelectorAll('[data-kind]'))b.onclick=()=>{kind=b.dataset.kind;paintStories();if(innerWidth<861&&$('eventKinds').getBoundingClientRect().top<=61)$('events').scrollIntoView({block:'start'});};

  function valid(data){
    return Array.isArray(data)&&data.length>=2&&data.every((r,i)=>Array.isArray(r)&&r.length===6&&
      /^\d{4}-\d\d-\d\d$/.test(r[0])&&(!i||r[0]>data[i-1][0])&&r.slice(1).every(Number.isSafeInteger)&&
      r[3]>0&&r[2]>=Math.max(r[1],r[4])&&r[3]<=Math.min(r[1],r[4])&&r[5]>=0);
  }
  function useData(data,src){
    rows=data;basis=src;stamp=null;view=null;
    const days=rows.map(r=>r[0]);
    const older=src==='archive'?Clock.archive(code,days[0],rawItems):[];
    items=[...rawItems,...older].map(r=>Clock.classify(r,days)).filter(Boolean).sort((a,b)=>b.date.localeCompare(a.date));
    const missing=!!replayDay&&!days.includes(replayDay);
    $('asOfMissing').hidden=!missing;
    $('lastMark').hidden=!!replayDay;
    if(missing){
      const reset=el('button','','退出回看');
      reset.onclick=toggleDay;
      $('asOfMissing').replaceChildren(el('p','',replayDay+' 未收录当日日线，仅按该日 15:00 前筛选资料。休市、停牌或存档不全都可能导致缺失。'),reset);
    }
    $('range').textContent='';
    prepareScans();
    $('pricing').hidden=missing||!rows.length;$('noChart').hidden=!!rows.length;
    $('terminal').hidden=false;$('waiting').hidden=true;
    paintStories();
    if(!rows.length)return;
    $('range').textContent=rows[0][0]+' 至 '+rows.at(-1)[0]+'，共 '+rows.length+' 个交易日。'+
      (basis==='online'?'腾讯行情单一来源，未与第二来源核对，不显示成交量。':(basis==='course'?'学堂历史样本。':'')+'新浪财经与腾讯行情逐日核对。')+' 仅展示收盘数据。';
    document.querySelector('[data-study=volume]').hidden=basis==='online';
    if(!missing)chart.load(rows,items,basis!=='online',replayDay);
  }
  const symbol=()=>market(code).toLowerCase()+code;
  const historical=new Map();
  async function fetchHistory(c){
    const dated=!!replayDay&&(!rows.length||replayDay<rows[0][0]||basis==='course'&&replayDay>rows.at(-1)[0]);
    if(!historical.has(c)||basis!=='empty'&&!dated)return;
    const requested=replayDay,previous=basis;
    const h=$('noChart').querySelector('h2');
    h.textContent='正在载入历史日线…';
    try{
      const group=await window.readDeskArchive('../lab/data/bars'+historical.get(c)+'.bin',true);
      if(c!==code||basis!==previous||requested!==replayDay||$('remote').disabled||$('terminal').hidden)return;
      const series=group[c];
      if(previous!=='empty'&&!series.some(r=>r[0]===requested))return;
      const snapshot=(dated?series:series.slice(-120)).map(r=>r.slice(0,6));
      if(!valid(snapshot))throw Error('Incomplete archive');
      useData(snapshot,'archive');
    }catch{
      if(c===code&&basis==='empty')h.textContent='暂时无法载入存档';
    }
  }
  function archiveLink(){
    const filed=historical.has(code);
    $('sixYear').hidden=!filed;
    $('sixYear').href='../lab/#case/'+code;
    const q=feed.market?.quotes[code];
    $('lastMark').textContent=q?feed.market.day+' 收盘　'+price(q[0]/100)+' 元　'+signed(q[1])+'%':'';
    $('tearLink').href='../tear/#'+code;
    $('peerLink').href='../tear/#'+code+'/5';
    $('tearLink').hidden=$('peerLink').hidden=!feed.market?.names?.[code];
    $('companyStudy').hidden=!feed.market?.names[code];
    $('companyStudy').href='../market/#research/'+code;
    $('runSim').hidden=!filed;
    $('bookLink').hidden=$('radarLink').hidden=$('modelLink').hidden=!filed;
    $('scanLink').href='../scan/#'+code;
    $('fundLink').href='../capital/#'+code;
    $('modelLink').href='../models/#'+code;
    $('bookLink').href='../book/#'+code;
    $('radarLink').href='../radar/#'+code;
    $('tapeLink').href='../tape/#'+code;

    $('runSim').href='../sim/#'+code;
    $('chaseLink').hidden=!filed&&!/^(?:00[0123]|30[012]|60[0135]|68[89]|920)\d{3}$/.test(code);
    $('chaseLink').href=filed?'../lab/#risk/rows/'+code:'../kit/#stock/'+code;
    $('chaseLink').textContent=filed?'追高与回撤记录':'用历史日线复盘追高信号';
    $('noChart').querySelector('h2').textContent=filed?'当前快照没有收录，六年日线可用':'暂无站内日线';
  }
  function show(c,requestedDay){
    remoteRequest?.abort();
    if(document.body.classList.contains('zoomed'))fullscreen(false);
    replayDay=requestedDay;
    code=c;name=companies[c]||c;kind='all';
    $('name').textContent=name;$('code').textContent=market(c)+' '+c;
    $('choose').setAttribute('aria-label',name+' '+c+'，切换股票');
    document.title=name+' '+c+' · Stock Desk';
    $('tools').href='../kit/#stock/'+c;
    const sample=cases.find(v=>v.symbol.slice(2)===c);
    $('allNews').href='../?q='+code+'#homePage';
    archiveLink();filingLink();
    outlook();
    $('openQuote').href='https://quote.eastmoney.com/unify/r/'+(c.startsWith('6')?'1':'0')+'.'+c;
    $('sourceLink').href='https://finance.sina.com.cn/realstock/company/'+symbol()+'/nc.shtml';
    rawItems=stories();
    const available=feed.equities?.[c];
    const supported=/^(?:00[0123]|30[012]|60[0135]|68[89]|920)\d{3}$/.test(c);
    $('remote').hidden=$('externalNote').hidden=!supported;
    $('remote').disabled=false;
    $('missing').textContent=supported?'可以临时获取近期未复权日线，或打开行情来源。':'该代码暂不支持站内读取，请核对市场和上市状态。';
    if(valid(available))useData(available,'snapshot');
    else if(sample&&valid(sample.rows))useData(sample.rows.slice(-120),'course');
    else useData([],'empty');
    fetchHistory(c);
    window.scrollTo(0,0);updateFollow();
  }
  $('remote').onclick=async()=>{
    const key=symbol(),request=new AbortController();remoteRequest=request;
    const quoteUrl='https://web.ifzq.gtimg.cn/appstock/app/'+(key.startsWith('bj')?'newfqkline/get':'kline/kline')+'?param='+key+',day,,,125,';
    const timer=setTimeout(()=>request.abort(),12000);
    $('remote').disabled=true;$('missing').textContent='正在读取 '+name+' 的日线…';
    try{
      const data=await get(quoteUrl,{signal:request.signal,credentials:'omit',referrerPolicy:'no-referrer'});
      if(key!==symbol()||remoteRequest!==request)return;
      const cn=new Date(Date.now()+8*3600000);
      if(cn.getUTCHours()*60+cn.getUTCMinutes()<910)cn.setUTCDate(cn.getUTCDate()-1);
      const cutoff=cn.toISOString().slice(0,10);
      const prices=data.data[key].day.filter(r=>r[0]<=cutoff).slice(-120).map(r=>[r[0],...[1,3,4,2].map(i=>Math.round(Number(r[i])*100)),0]);
      if(data.code!==0||data.data[key].qt?.[key]?.[2]!==code||!valid(prices))throw Error('invalid');
      $('sourceLink').href=quoteUrl;
      useData(prices,'online');
    }catch{if(key===symbol()&&remoteRequest===request)$('missing').textContent='暂时无法读取。可稍后重试，或去东方财富查看。';}
    finally{clearTimeout(timer);if(remoteRequest===request)$('remote').disabled=false;}
  };

  function resultList(){
    const query=$('query').value.normalize('NFKC').trim().toLowerCase();
    const list=$('results'),available=feed.equities||{};
    const names=Object.keys(companies);
    const results=query?names.filter(c=>c.includes(query)||companies[c].toLowerCase().includes(query)||(catalog[c]?.[1]||'').includes(query))
      .sort((a,b)=>Number(b.startsWith(query))-Number(a.startsWith(query))||Number(!!available[b])-Number(!!available[a])).slice(0,45):
      [...new Set(['000665','601857','601111',...Object.keys(available),...cases.map(s=>s.symbol.slice(2)),...historical.keys()])];
    $('suggest').textContent=query?results.length?'匹配结果 · 最多显示 45 条':'暂未找到，试试六位代码':'站内日线';
    list.replaceChildren(...results.map(c=>{
      const a=el('a','stock-result');a.href='#'+c;
      const label=el('div');label.append(el('strong','',companies[c]||c),el('small','',market(c)+' '+c));
      a.append(label);
      const data=available[c];
      if(valid(data)){
        const p=data.at(-1)[4],previous=data.at(-2)[4];
        const q=el('div','result-close '+currency(p,previous));
        q.append(el('b','',price(p/100)),el('small','',signed(100*(p/previous-1))+'%'));a.append(q);
      }else a.append(el('small','',cases.some(v=>v.symbol.slice(2)===c)?'课程样本':historical.has(c)?'六年日线':'查资料'));
      a.onclick=()=>{$('finder').close();if(c===code)window.scrollTo(0,0);};
      return a;
    }));
  }
  const finder=attachSheet($('finder'),$('choose'),()=>{$('query').value='';resultList();});
  $('search').onclick=finder;
  $('query').oninput=resultList;
  $('finder').querySelector('form').onsubmit=e=>{e.preventDefault();if($('query').value.trim())$('results').querySelector('a')?.click();};
  function route(){
    remoteRequest?.abort();remoteRequest=null;
    const [requested,day='',...extra]=(location.hash.slice(1)||'000665').split('/');
    if(extra.length||day&&(!Clock.valid(day)||day>Clock.limit())){
      $('terminal').hidden=true;$('waiting').hidden=false;
      $('waiting').textContent='回看日期无效或尚未到收盘时间。请使用已结束的日期。';return;
    }
    if(!/^\d{6}$/.test(requested)||!Object.hasOwn(companies,requested)){
      $('terminal').hidden=true;$('waiting').hidden=false;
      $('waiting').textContent='未找到这个代码。点顶部公司名或搜索图标选择股票。';return;
    }
    show(requested,day);
  }
  async function get(url,opts){
    const res=await fetch(url,opts);if(!res.ok)throw Error('HTTP '+res.status);return res.json();
  }
  const fetchLocal=async(path,fallback,mode='default')=>{
    const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),14000);
    try{return await get(path,{signal:ctrl.signal,cache:mode});}catch{return fallback;}finally{clearTimeout(timeout);}
  };
  (async()=>{
    fetchLocal('../lab/universe.json',{}).then(d=>{
      Object.values(d).forEach((codes,i)=>codes.forEach(c=>historical.set(c,i)));
      if(code){archiveLink();fetchHistory(code);}
      if($('finder').open)resultList();
    });
    const issuers=fetchLocal('../kit/issuers.json',{}).then(d=>{catalog=d;if($('finder').open)resultList();});
    const [names,data,lessons]=await Promise.all([fetchLocal('../learn/names.json',{}),fetchLocal('../data/feed.json',{},'no-cache'),fetchLocal('../learn/history.json?v=5',[])]);
    if(!data.market)try{data.market=await readMarket(data);}catch{}
    Object.assign(companies,names,data.market?.names);feed=data;cases=lessons;
    for(const s of cases)companies[s.symbol.slice(2)]??=s.name;
    for(const row of [...(feed.companyItems||[]),...(feed.items||[])])if(row.company&&/^\d{6}$/.test(row.code))companies[row.code]??=row.company;
    for(const c of Object.keys(feed.equities||{}))companies[c]??=c;
    window.addEventListener('hashchange',route);route();
    if($('finder').open)resultList();
    await issuers;
    if(code)filingLink();
  })();
})();
