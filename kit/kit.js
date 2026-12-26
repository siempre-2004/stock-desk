(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const all=q=>[...document.querySelectorAll(q)];
  const lab=dailyLab();
  let selected='000665',catalog={},names={},series=[],feed,timeout;
  const demo={
    '000665':['湖北广电','gssz0000665','hbgd'],
    '601111':['中国国航','9900000441','zggh'],
    '601857':['中国石油','9900003825','zgsy']
  };
  for(const [code,[name,id,abbr]] of Object.entries(demo)){names[code]=name;catalog[code]=[id,abbr];}
  const actions=[
    ['quote','日 K 线','东方财富','M5 4v15m-2-9h4v6H3zM12 2v17m-2-13h4v7h-4zM19 6v16m-2-11h4v7h-4z','在日 K 图上选一天，先对比开盘与收盘，再对比收盘与昨收。核对历史成交价时选择不复权。'],
    ['info','主营业务','同花顺 F10','M3 20h18M5 20V7l9-4v17m0-11h5v11M8 9v1m3-2v1m-3 4v1m3-2v1','先找「主营业务」，写出公司卖什么、主要客户是谁。再看业务构成，核对收入主要来自哪一块。'],
    ['notice','公司公告','巨潮资讯','M6 3h9l4 4v14H5V3h1m8 0v5h5m-10 4h6m-6 4h5','在「最新公告」里找到关注日期附近的文件，先读公告标题和披露日，再看正文。历史复盘时留意盘后才公开的信息。'],
    ['report','年报与季报','巨潮资讯','M3 4h18v16H3zM7 16v-3m5 3V8m5 8v-6','选「定期报告」，先找最近一期报告和上年同期，核对营业收入、归母净利润和经营活动现金流。注意金额单位和报告期。'],
    ['finance','财务指标','东方财富','M3 3v17h18M6 15l4-5 4 2 6-7m-5 0h5v5','用财务分析页比较相同报告期，避免把单季度和年初至今的累计数放在一起。回定期报告确认统计口径。']
  ];
  function external(a,url){a.href=url;a.target='_blank';a.rel='noopener noreferrer';}
  function notify(s){
    $('toast').textContent=s;$('toast').hidden=false;
    clearTimeout(timeout);timeout=setTimeout(()=>$('toast').hidden=true,2600);
  }
  async function copy(s){
    try{await navigator.clipboard.writeText(s);notify('已复制');}
    catch{
      const input=document.createElement('textarea');
      input.value=s;input.style.position='fixed';input.style.left='-9999px';document.body.append(input);input.select();
      let success=false;
      try{success=document.execCommand('copy');}catch{}
      input.remove();
      if(success)notify('已复制');
      else window.prompt('请手动复制下面的内容',s);
    }
  }
  function save(name,text,type){
    const link=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type}));
    link.href=url;link.download=name;
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),20000);
  }
  function exportRows(rows){
    return '\uFEFF日期,开盘,最高,最低,收盘,成交量(股)\r\n'+rows.map(([d,o,h,l,c,v])=>[d,...[o,h,l,c].map(n=>(n/100).toFixed(2)),v].join(',')).join('\r\n')+'\r\n';
  }
  function sampleData(){
    const stock=series.find(s=>s.anchor==='2025-03-13'&&s.symbol==='sz000665');
    return stock?.rows.filter(r=>r[0]>='2025-01-01'&&r[0]<='2025-04-30');
  }
  function practice(stock){
    const rows=stock?stock.rows:sampleData();
    if(!rows){notify('暂时无法读取示例，请刷新后重试。');return;}
    lab.useSample(exportRows(rows),stock?.name||'湖北广电',stock?.anchor||'2025-03-13');
    if(location.hash!=='#import')location.hash='import';
    requestAnimationFrame(()=>{
      lab.paint();
      if(innerWidth<=860)window.scrollTo(0,0);
    });
  }
  function urls(code){
    const isSH=code.startsWith('6'),isSZ=/^[03]/.test(code);
    const market=isSH?'SH':isSZ?'SZ':'BJ';
    const org=catalog[code]?.[0];
    const cn='https://www.cninfo.com.cn/new/';
    const filings=page=>/^[a-z0-9]+$/i.test(org||'')?cn+'disclosure/stock?stockCode='+code+'&orgId='+org+'#'+page:cn+'fulltextSearch?notautosubmit=&keyWord='+code;
    const id=(isSH?1:0)+'.'+code;
    return {
      market,
      quote:innerWidth<=700?'https://wap.eastmoney.com/quote/stock/'+id+'.html':'https://quote.eastmoney.com/unify/r/'+id,
      info:'https://basic.10jqka.com.cn/'+code+'/',
      notice:filings('latestAnnouncement'),report:filings('periodicReports'),
      finance:'https://emweb.eastmoney.com/PC_HSF10/FinanceAnalysis/Index?type=web&code='+market+code
    };
  }
  let preview,previewBars,geometry,marketList,token=0;
  const amount=n=>Number.isFinite(n)?n.toFixed(2):'—';
  function previewQuote(r,reading=false){
    $('quoteDate').textContent=r.date+' · '+(reading?'查阅中':'历史样本');
    $('quoteClose').textContent=amount(r.c);
    $('quoteDiff').textContent=r.change==null?'—':(r.change>0?'+':'')+amount(r.change)+'%';
    $('samplePrice').className=r.change>0?'up':r.change<0?'down':'';
    $('smallKey').innerHTML=[5,10,20].map(period=>`<span>MA${period} ${amount(r['ma'+period])}</span>`).join('');
  }
  function paintPreview(){
    const host=$('smallChart');
    if(!host?.clientWidth||!previewBars?.length)return;
    preview?.reset();
    geometry=paintSession(host,previewBars,'ma',previewBars.length-1);
  }
  const findCourse=()=>series.find(s=>s.symbol.slice(2)===selected);
  const observer=window.ResizeObserver?new ResizeObserver(paintPreview):null;
  if(!observer)window.addEventListener('resize',paintPreview);
  function showTrend(stock) {
    const host=$('trend');
    host.onclick=null;
    if(!stock){
      host.hidden=false;
      host.textContent='日线复盘 ↓';
      host.href='#practice';
      host.onclick=e=>{e.preventDefault();$('practice').scrollIntoView({block:'start'});};
      return;
    }
    host.hidden=true;
    const end=stock.rows.findIndex(row=>row[0]===stock.anchor);
    const closes=stock.rows.slice(Math.max(0,end-29),end+1).map(row=>row[4]);
    if(closes.length<2)return;
    const high=Math.max(...closes), low=Math.min(...closes);
    const points=closes.map((v,i)=>[+(2+110*i/(closes.length-1)).toFixed(2),high===low?16:+(3+26*(high-v)/(high-low)).toFixed(2)]);
    const line=points.join(' ');
    host.innerHTML=`<svg viewBox="0 0 114 36" role="img" aria-label="截至${stock.anchor}的${closes.length}个交易日历史收盘价走势，未复权">
      <defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
      <polygon points="2,36 ${line} 112,36" fill="url(#wash)" stroke="none"/>
      <polyline points="${line}" stroke-width="2"/><circle cx="112" cy="${points.at(-1)[1]}" r="2" fill="currentColor"/>
    </svg><small>历史 · ${stock.anchor.replaceAll('-','.')}</small>`;
    host.hidden=false;
  }
  function paintCourse(stock=findCourse()){
    const box=$('practice');
    observer?.disconnect();
    preview?.reset();
    preview=previewBars=geometry=null;
    showTrend(stock);
    if(!stock){
      box.innerHTML=`<h2>用这只股票练看线</h2><p class="sub">这只股票暂时没有站内分步课。如果已有日线表格，可以直接在浏览器里画图。</p>
        <ol><li>选择一段连续的历史日线，至少 21 个交易日。</li><li>把日期、开盘、最高、最低、收盘和成交量整理在同一张表上。</li><li>导入后逐日回放，观察前高和均线的位置。</li></ol>
        <div class="actions"><a class="primary" href="#import">导入日线</a><a href="#guide/table">看表格教程 →</a></div>
        <div class="hint">还没有数据？<a href="#guide/python">学习用 Python 获取行情</a>，或 <a href="../learn/#history/sectors">浏览细分行业案例</a>。</div>`;
      return;
    }
    const r=stock.rows.find(row=>row[0]===stock.anchor);
    if(stock.full)$('trend').href=stock.core?'../lab/#case/'+selected+'/day-'+stock.anchor:'../stock/#'+selected;
    box.innerHTML=`<div class="title"><h2>历史日线</h2><a class="step-link" href="../learn/#history/${selected}/candle/${stock.anchor}">分步看线 <svg aria-hidden="true"><use href="#arrow"/></svg></a></div>
      <div class="quote-row"><div id="samplePrice"><strong id="quoteClose"></strong><b id="quoteDiff"></b></div><span id="quoteDate"></span></div>
      <div class="chart-key" id="smallKey"></div><div id="smallChart" class="plot"></div>
      <div class="actions"><button class="inline" id="useChart">导入这段行情</button><button class="inline" id="exportChart">导出 CSV ↓</button></div>
      <p class="note">长按横移查价。未复权，非实时。图中只画到案例日，完整文件含后续交易日。</p>`;
    if(stock.full){
      const link=box.querySelector('a.step-link');
      link.href=stock.core?'../lab/#case/'+selected+'/day-'+stock.anchor:'../stock/#'+selected;
      link.textContent=stock.core?'五项指标 ›':'个股详情 ›';
      if(stock.course){
       const lesson=document.createElement('a');
       lesson.href='../learn/#history/'+selected+'/candle/'+stock.course.anchor;
       lesson.textContent='分步看线 ›';box.querySelector('.actions').append(lesson);
      }
      box.querySelector('.note').textContent='沿图横移查价，点「导入这段行情」可以切换日期、成交量和 MACD。';
    }
    previewBars=stockLessonSeries(stock.rows.slice(0,stock.rows.indexOf(r)+1));
    preview=chartReader($('smallChart'),()=>({series:previewBars,geometry,step:4}),previewQuote);
    previewQuote(previewBars.at(-1));
    $('useChart').onclick=()=>practice(stock);
    $('exportChart').onclick=()=>save(selected+'-'+r[0]+'.csv',exportRows(stock.rows),'text/csv;charset=utf-8');
    observer?.observe($('smallChart'));paintPreview();
  }
  function paintNews(){
    const el=$('recent');
    el.replaceChildren();el.hidden=true;
    if(!feed?.items)return;
    const name=names[selected];
    const found=feed.items.filter(r=>(r.code===selected||r.company===name||r.title?.includes(name))&&/^https?:\/\//i.test(r.url)).slice(0,4);
    if(!found.length)return;
    el.hidden=false;
    const heading=document.createElement('h2');heading.textContent='近期收录 · '+name;el.append(heading);
    for(const row of found){
      const a=document.createElement('a');external(a,row.url);
      const title=document.createElement('h3'),source=document.createElement('small');
      title.textContent=row.title+' ↗';
      source.textContent=[row.source,row.date].filter(Boolean).join(' · ');
      a.append(title);
      if(row.summary&&(row.kind!=='notice'||row.summary.startsWith('正文摘录'))){
        const body=document.createElement('p');
        body.textContent=row.summary.replace(/^正文摘录\s*·\s*/,'');
        a.append(body);
      }
      a.append(source);el.append(a);
    }
  }
  function pick(code){
    if(!/^\d{6}$/.test(code)||!Object.hasOwn(names,code))return;
    selected=code;
    $('ticker').value='';hideResults();
    $('searchStatus').textContent='';
    $('workbench').hidden=false;
    const name=names[code],links=urls(code);
    $('viewStock').href='../stock/#'+code;
    $('viewStock').setAttribute('aria-label','查看'+name+'个股详情、K 线、新闻与公告');
    $('companyFeed').href='../?q='+code+'#homePage';
    $('companyFeed').querySelector('span').textContent='查看'+name+'相关资讯';
    $('toLearn').href=findCourse()?'../learn/#history/'+code:'../learn/';
    $('trend').href='../learn/#history/'+code;
    $('pickedScript').disabled=links.market==='BJ';
    $('pickedScript').textContent=links.market==='BJ'?'北交所请用表格导入':'用所选股票 · '+name;
    $('company').textContent=name;$('symbol').textContent=links.market+' '+code;
    all('.quick button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.code===code)));
    all('.picked').forEach(b=>b.textContent=name+'（'+code+'）');
    all('[data-tool]').forEach(a=>external(a,links[a.dataset.tool]));
    $('prompt').value=`请只根据我提供的${name}（${code}）公开公告，先列公告标题、披露日和报告期。用新手听得懂的话解释发生了什么，拆开已确认的事实、管理层的判断和尚未确定的条件。涉及数字时列原值、单位、比较期和 PDF 页码，注明是单季度还是累计数。没有写明的就说未披露。最后列两个需要我回原文核实的问题。不要预测价格或给买卖指令。`;
    $('sourcesForStock').replaceChildren();
    for(const [key,title,source,path,guide] of actions){
      const row=document.createElement('div');row.className='resource';
      row.innerHTML=`<div class="resource-top">
        <a aria-label="在${source}查看${title}（新窗口）">
          <div class="mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></div>
          <div><h3>${title}<svg aria-hidden="true"><use href="#link"/></svg></h3><span>${source}</span></div>
        </a>
        <button aria-expanded="false" aria-label="${title}的使用说明" title="使用说明" aria-controls="help-${key}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M11 11h1v5h1M11.9 7.6h.2"/></svg></button></div>
        <p id="help-${key}" hidden>${guide}</p>`;
      external(row.querySelector('a'),links[key]);
      const trigger=row.querySelector('button'),p=row.querySelector('p');
      trigger.onclick=()=>{p.hidden=!p.hidden;trigger.setAttribute('aria-expanded',String(!p.hidden));};
      $('sourcesForStock').append(row);
    }
    marketList?.mark(code);
    paintCourse();paintNews();
    const request=++token;
    if(marketList)window.historyPanel({code,name,course:findCourse(),host:$('practice'),current:()=>request===token&&code===selected,
      draw:paintCourse,quotes:marketList.quotes,day:marketList.day}).catch(()=>{if(request===token)notify('日线档案未能载入，请稍后刷新。');});
  }
  // Persist only deliberately chosen identifiers for this tab, never typed queries or files.
  const keyName='stockdesk:kit:recent';
  let recent=[];
  try{
    const records=JSON.parse(sessionStorage.getItem(keyName));
    if(Array.isArray(records))recent=[...new Set(records.filter(k=>typeof k==='string'&&/^\d{6}$/.test(k)))].slice(0,8);
  }catch{}
  function remember(code){
    recent=code?[code,...recent.filter(k=>k!==code)].slice(0,8):[];
    try{
      if(code)sessionStorage.setItem(keyName,JSON.stringify(recent));
      else sessionStorage.removeItem(keyName);
    }catch{}
  }
  function selectStock(code){
    if(!Object.hasOwn(names,code))return;
    historySheet.close();
    pick(code);
    remember(code);
    if(innerWidth<=860)marketList?.collapse(true);
    $('ticker').blur();
    if(!$('stock').hidden){
      history.replaceState(null,'','#stock/'+code);
      window.scrollTo(0,0);
    }else location.hash='stock';
  }
  function stockRow(code){
    const row=document.createElement('button'),name=document.createElement('strong'),symbol=document.createElement('span');
    row.type='button';
    name.textContent=names[code];
    symbol.textContent=urls(code).market+' '+code;
    row.append(name,symbol);
    row.onclick=()=>selectStock(code);
    return row;
  }
  const historySheet=$('stockHistory');
  function showHistory(){
    const list=$('historyList');
    list.replaceChildren();
    const available=recent.filter(k=>Object.hasOwn(names,k));
    for(const code of available){
      const row=stockRow(code);
      if(code===selected)row.setAttribute('aria-current','true');
      list.append(row);
    }
    $('historyClear').hidden=!recent.length;
    if(!available.length){
      const p=document.createElement('p');
      p.textContent=recent.length?'暂时无法读取股票简称，请稍后再试。':'还没有记录。选过的股票会出现在这里。';
      list.append(p);
    }
  }
  attachSheet(historySheet,$('historyOpen'),showHistory);
  $('historyClear').onclick=()=>{remember();showHistory();historySheet.querySelector('.sheet-close').focus();};
  let active=0,results=[];
  const input=$('ticker'),list=$('matches');
  function hideResults(){
    active=0;
    results=[];
    list.hidden=true;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
  }
  function highlight(index){
    active=index;
    [...list.children].forEach((row,i)=>row.setAttribute('aria-selected',String(index===i)));
    const current=list.children[active];
    input.setAttribute('aria-activedescendant',current.id);
    if(current.offsetTop<list.scrollTop)list.scrollTop=current.offsetTop;
    if(current.offsetTop+current.offsetHeight>list.scrollTop+list.clientHeight){
      list.scrollTop=current.offsetTop+current.offsetHeight-list.clientHeight;
    }
  }
  function search(){
    const key=input.value.normalize('NFKC').toLowerCase().replace(/\s/g,'').replace(/^(?:sh|sz|bj)\.?(\d{6})$/,'$1');
    hideResults();list.replaceChildren();
    $('searchStatus').textContent='';
    const matched=marketList?.search(key);
    if(!key)return;
    results=Object.keys(names).filter(k=>k.startsWith(key)||names[k].toLowerCase().includes(key)||catalog[k]?.[1]?.startsWith(key));
    const rank=k=>k===key||names[k].toLowerCase()===key?0:catalog[k]?.[1]===key?1:2;
    results.sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b));
    results=results.slice(0,10);
    if(!results.length){$('searchStatus').textContent=matched?'请在下方行业列表中选一只股票。':'索引未匹配，试试简称、六位代码或拼音首字母。下方仍是之前选择的股票。';return;}
    results.forEach((code,i)=>{
      const row=stockRow(code);
      row.id='result-'+i;
      row.setAttribute('role','option');row.tabIndex=-1;
      list.append(row);
    });
    list.hidden=false;
    input.setAttribute('aria-expanded','true');
    highlight(0);
  }
  input.oninput=search;
  input.onfocus=()=>{if(input.value)search();};
  $('lookupStock').onsubmit=e=>{
    e.preventDefault();
    if(!results.length)search();
    if(results.length)selectStock(results[active]);
    else if(!input.value.trim())input.focus();
  };
  $('lookupStock').onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'){hideResults();return;}
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
    e.preventDefault();
    if(!results.length){search();return;}
    highlight((active+(e.key==='ArrowDown'?1:-1)+results.length)%results.length);
  };
  const dismissResults=e=>{if(!$('lookupStock').contains(e.target))hideResults();};
  document.addEventListener('click',dismissResults);
  document.addEventListener('focusin',dismissResults);

  $('backLessons').onclick=()=>{$('lessons').scrollIntoView({block:'start'});};
  $('copyTicker').onclick=()=>copy(selected);
  $('copyPrompt').onclick=()=>copy($('prompt').value);
  all('[data-copy]').forEach(b=>b.onclick=()=>copy($(b.dataset.copy).textContent));
  all('[data-script]').forEach(b=>b.onclick=()=>save(b.dataset.script==='akCode'?'daily.py':'daily_pro.py',$(b.dataset.script).textContent+'\n','text/plain;charset=utf-8'));
  all('[data-download]').forEach(b=>b.onclick=()=>{
    const rows=sampleData();
    if(rows)save('000665-2025.csv',exportRows(rows),'text/csv;charset=utf-8');
    else notify('暂时无法读取示例，请刷新后重试。');
  });
  $('sample').onclick=()=>practice(null);
  const os=value=>{
    const win=value==='win',cmd=win?'.\\.venv\\Scripts\\python.exe':'.venv/bin/python';
    $('install').textContent=(win?'py -3.12':'python3.12')+' -m venv .venv\n'+cmd+' -m pip install akshare==1.20.97';
    $('runAk').textContent=cmd+' daily.py';
    all('[data-os]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.os===value)));
  };
  all('[data-os]').forEach(b=>b.onclick=()=>os(b.dataset.os));
  os('mac');
  const template=$('akCode').textContent;
  let scriptCode='000665';
  function build(){
    const a=$('fromDate'),b=$('toDate');
    const invalid=!a.value||!b.value||!a.validity.valid||!b.validity.valid||a.value>=b.value;
    const sym=urls(scriptCode).market.toLowerCase()+scriptCode;
    $('buildName').textContent=names[scriptCode]+' · '+sym;
    $('buildStatus').textContent=invalid?'请填入有效的起止日期，结束日期须晚于开始日期。':'需至少 21 个交易日，建议先取连续 3 至 6 个月。';
    $('buildStatus').classList.toggle('error',invalid);
    $('akCode').textContent=invalid?'日期填写完整后生成脚本。':template.replace('sz000665',sym).replace('20250101',a.value.replaceAll('-','')).replace('20250430',b.value.replaceAll('-',''));
    all('[data-copy=akCode],[data-script=akCode]').forEach(el=>el.disabled=invalid);
  }
  $('fromDate').oninput=$('toDate').oninput=build;
  $('preset').onclick=()=>{scriptCode='000665';$('fromDate').value='2025-01-01';$('toDate').value='2025-04-30';build();};
  $('pickedScript').onclick=()=>{scriptCode=selected;build();};
  build();
  function route(initial=false){
    const [page,topic]=location.hash.slice(1).split('/');
    const key=['guide','stock','import'].includes(page)?page:'stock';
    all('main>section').forEach(s=>s.hidden=s.id!==key);
    all('.views a').forEach(a=>a.hash==='#'+key?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
    const chapter=all('#how article').find(a=>a.id===topic)?.id||'phone';
    all('#how article').forEach(a=>a.hidden=a.id!==chapter);
    all('#lessons a').forEach(a=>a.hash==='#guide/'+chapter?a.setAttribute('aria-current','step'):a.removeAttribute('aria-current'));
    hideResults();
    historySheet.close();
    if(key==='stock'){
      if(topic&&topic!==selected&&Object.hasOwn(names,topic))pick(topic);
      paintPreview();
    }
    if(key==='import')lab.paint();
    if(!initial||topic){
      requestAnimationFrame(()=>{
        if(key==='guide'&&topic&&innerWidth<=860)$('how').scrollIntoView({block:'start'});
        else window.scrollTo(0,0);
      });
    }
  }
  all('a[href^="https://"]').forEach(a=>external(a,a.href));
  window.addEventListener('hashchange',()=>route());
  route(true);
  const json=async path=>{const r=await fetch(path);if(!r.ok)throw Error();return r.json();};
  const briefing=fetch('../data/feed.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>({}));
  Promise.allSettled([json('../learn/names.json'),json('issuers.json'),json('../learn/history.json?v=5'),briefing.then(readMarket)]).then(([n,ids,h,snap])=>{
    if(n.value?.['000665'])names=n.value;
    if(ids.value?.['000665'])catalog=ids.value;
    if(Array.isArray(h.value))series=h.value;
    if(snap.value)Object.assign(names,snap.value.names);
    marketList=window.stockBrowser($('universe'),{snapshot:snap.value,names,abbr:catalog,open:selectStock,selected:()=>selected,focus:$('ticker')});
    marketList.ready.then(()=>{
      const wanted=location.hash.match(/^#stock\/(\d{6})$/)?.[1];
      const input=$('ticker').value;
      pick(wanted&&Object.hasOwn(names,wanted)?wanted:selected);
      if(input){$('ticker').value=input;search();}
      else if(wanted&&innerWidth<=860)marketList.collapse(true);
    });
    if(historySheet.open)showHistory();
    if(!n.value||!ids.value||!series.length)$('searchStatus').textContent='部分索引或示例未载入，显示可用工具。请刷新重试。';
    all('#sample,[data-download]').forEach(b=>b.disabled=!series.length);
  });
  briefing.then(data=>{feed=data;paintNews();}).catch(()=>{});
})();
