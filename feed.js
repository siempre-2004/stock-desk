(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const {node:el,icon,sheet,bookmark}=window.Desk;
  const labels={all:'要闻',news:'财经',policy:'政策',notice:'公告',world:'海外',follow:'关注'};
  const names={news:'财经新闻',policy:'政策宏观',notice:'公司公告',world:'海外动态'};
  const kinds=Object.keys(names);
  const cnDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
  const day=ms=>cnDate.format(new Date(ms));
  const shortTime=s=>s?s.slice(5,16).replace('T',' ').replace('-','/'):'暂无';
  const clean=s=>s.normalize('NFKC').toLowerCase().trim();
  const validLink=url=>{try{
    const u=new URL(url);return /^https?:$/.test(u.protocol)&&!u.password&&!u.username;
  }catch{return false;}};
  const pageSize=20,watchKey='stockdesk.feed.follow.v1';
  let snapshot,pending,loading=false,count=pageSize,kind='all',sector='',layout='brief',
      period=14,onlyExcerpts=false,showing=[],reading=0,selectedSector='',watch=[];
  const search=$('findNews');
  const filter=sheet('filterSheet','筛选资讯',$('filterNews'));
  const detail=sheet('readerSheet','速览');
  const status=sheet('statusBox','更新详情',$('showStatus'));
  const manage=sheet('followSheet','我的关注');
  const sectionName=row=>row.sector||'综合';
  const visited=new Set();
  const hasCode=row=>/^\d{6}$/.test(row.code);
  const stockURL=code=>'./stock/#'+code;
  const hot=el('button','','热榜');
  hot.id='ranking';hot.setAttribute('aria-haspopup','dialog');hot.setAttribute('aria-label','行业热点排行');
  hot.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 19V9h4v10zM10 19V4h4v15zM17 19v-7h4v7z"/></svg>');
  hot.onclick=()=>window.openHeat();
  const renderDate=d=>d===day(Date.now())?'今天':d===day(Date.now()-86400000)?'昨天':d.slice(0,4)===day(Date.now()).slice(0,4)?d.slice(5).replace('-','/'):d;
  // The issuer list is optional. Do not delay the first paint or rewrite a source headline.
  let issuers={};
  const company=r=>r.company||(/^[0-9]{6}$/.test(r.code)&&typeof issuers[r.code]==='string'?issuers[r.code]:'');
  const searchable=r=>clean([r.title,company(r),r.code,r.summary,r.source,r.sector,r.industry].filter(Boolean).join(' '));
  function showCompany(target,row){
    const name=company(row);
    target.href=stockURL(row.code);
    target.textContent=name&&!row.title.includes(name)&&!row.summary.includes(name)?name:'个股';
    target.insertAdjacentHTML('afterbegin',icon('candle'));
    target.setAttribute('aria-label','查看'+(name||row.code)+'的 K 线、新闻和公告');
  }
  function parse(row){
    const summary=typeof row.summary==='string'?row.summary:'';
    let excerpt=summary,note='';
    if(row.kind==='notice'){
      const pieces=summary.replace(/^正文摘录\s*·\s*/,'').split(/(?=(?:沪市|深市|北交所)\s*\d{6}\s*·)/);
      if(summary.startsWith('正文摘录')){
        excerpt=pieces.shift();note=pieces.join(' ');
      }else{note=summary;excerpt='';}
      note=note.replace(/^(沪市|深市|北交所)\s*\d{6}\s*·\s*/,'');
    }
    const readable=/[\u3400-\u9fff]/.test(excerpt);
    const score=readable?2+Number(/\d[\d,.]*\s*(?:%|％|亿|万|元|吨|点|基点|倍)/.test(excerpt)):Number(!!excerpt);
    return {...row,summary,excerpt,note,readable,score,text:searchable(row)};
  }
  function choice(key,label,n,selected,onSelect){
    const b=el('button','',label);
    b.type='button';b.dataset.key=key;
    b.setAttribute('aria-pressed',String(selected));
    if(n!=null)b.append(el('span','qty',n));
    b.onclick=onSelect;
    return b;
  }
  function safeLink(url,label){
    const a=el('a','source-url',label);
    a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    a.insertAdjacentHTML('beforeend',icon('link'));
    return a;
  }
  function groupRows(rows){
    const groups=new Map();
    for(const row of rows){
      const name=sectionName(row);
      groups.set(name,(groups.get(name)||0)+1);
    }
    return [...groups].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh'));
  }
  // Alternate channels so a batch of filings does not crowd out the entire page.
  function balanced(rows){
    const piles=kinds.map(k=>rows.filter(r=>r.kind===k));
    for(const pile of piles)pile.sort((a,b)=>b.date.localeCompare(a.date)||b.score-a.score);
    const seen=new Set(),skipped=[],out=[];
    for(let i=0;i<Math.max(...piles.map(p=>p.length));i++){
      for(const pile of piles){
        const row=pile[i];if(!row)continue;
        const key=row.summary.length>=25?row.summary:row.url;
        (seen.has(key)?skipped:out).push(row);seen.add(key);
      }
    }
    return out.concat(skipped);
  }
  const linkRecord=row=>({title:row.title.slice(0,120),url:row.url,note:[row.date+' · '+row.source,row.summary].filter(Boolean).join('\n')});
  function story(row,index){
    const article=el('article','story');
    article.dataset.i=index;
    article.classList.toggle('seen',visited.has(row.url));
    const text=el('div','report'),headline=el('h3'),main=el('button','story-main',row.title);
    main.setAttribute('aria-haspopup','dialog');
    main.onclick=()=>openStory(index);
    headline.append(main);text.append(headline);
    if(row.excerpt){
      const excerpt=el('p','excerpt',row.excerpt);
      if(!row.readable)excerpt.prepend(el('span','original','英文原题 '));
      text.append(excerpt);
    }
    const by=el('div','byline');
    const category=el('span','kindNote',labels[row.kind]);
    const source=safeLink(row.url,row.source);
    source.setAttribute('aria-label','查看原文 '+row.title);
    const date=el('time','',renderDate(row.date));date.dateTime=date.title=row.date;
    const topic=el('button','topic',sectionName(row));
    topic.title='查看同行业资讯';topic.onclick=()=>chooseTopic(sectionName(row));
    by.append(category,source,date,topic);
    if(hasCode(row)){
      const ticker=el('a','ticker-name');
      ticker.dataset.row=index;
      showCompany(ticker,row);
      by.append(ticker);
    }
    if(!row.excerpt)by.append(el('span','index-only',row.kind==='notice'?'仅索引':'仅标题'));
    by.append(bookmark(linkRecord(row)));
    article.append(text,by);
    return article;
  }
  const reader=detail.body;
  const textSize=el('button','text-size','Aa'),progress=el('div','read-progress');
  textSize.title='切换正文字号';
  let font=0;
  function setFont(n){
    font=n;
    detail.dialog.style.setProperty('--reading-size',[17,20,23][n]+'px');
    textSize.setAttribute('aria-label','切换字号，当前'+['标准','大号','特大'][n]);
    textSize.style.fontSize=[16,18,20][n]+'px';
  }
  textSize.onclick=()=>setFont((font+1)%3);setFont(0);
  detail.label.after(textSize);
  reader.before(progress);
  function companyLine(r){
    const a=el('a','issuer-row');
    a.href=stockURL(r.code);
    const name=el('span','issuer-name');
    name.append(el('strong','',company(r)||r.code),el('small','',r.code+' · 个股详情'));
    a.append(name);
    const bars=snapshot.equities?.[r.code];
    if(Array.isArray(bars)&&bars.length>1&&bars.every(b=>Array.isArray(b)&&Number.isFinite(b[4])&&b[4]>0&&/^\d{4}-\d\d-\d\d$/.test(b[0]))){
      const points=bars.slice(-20).map(b=>b[4]),max=Math.max(...points),min=Math.min(...points);
      const price=points.at(-1),delta=100*(price/points.at(-2)-1);
      const tone=delta>0?'positive':delta<0?'negative':'';
      const line=points.map((v,i)=>[i*76/(points.length-1),max===min?15:3+24*(max-v)/(max-min)].join(',')).join(' ');
      const priceLine=el('span','issuer-price '+tone);
      priceLine.append(el('strong','',(price/100).toFixed(2)),el('small','',(delta>0?'+':'')+delta.toFixed(Math.abs(delta)>0&&Math.abs(delta)<.005?3:2)+'%'));
      name.lastChild.textContent=r.code+' · '+bars.at(-1)[0].slice(5).replace('-','/')+' 收盘';
      a.insertAdjacentHTML('beforeend','<svg class="spark '+tone+'" viewBox="0 0 76 30" aria-label="近 20 日收盘走势"><polyline points="'+line+'"/></svg>');
      a.append(priceLine);
    }else a.append(el('span','issuer-price','新闻与公告'));
    a.insertAdjacentHTML('beforeend',icon('next'));
    a.setAttribute('aria-label',a.textContent+'，查看个股详情');
    return a;
  }
  reader.innerHTML=`<div id="reading"></div>`;
  const turn=el('div','reader-turn');
  turn.innerHTML=`<button id="prevStory">${icon('next')} 上一条</button><span id="position"></span><button id="nextStory">下一条 ${icon('next')}</button>`;
  detail.dialog.append(turn);
  function openStory(i){
    const r=showing[i];if(!r)return;
    visited.add(r.url);
    $('stories').querySelector('[data-i="'+i+'"]')?.classList.add('seen');
    progress.style.setProperty('--read',100*(i+1)/showing.length+'%');
    reading=i;detail.label.textContent=names[r.kind];
    const section=$('reading');
    const line=el('div','reader-meta');
    line.append(el('span','',r.source),el('span','',r.date+(r.kind==='notice'?' 披露':'')),bookmark(linkRecord(r)));
    section.replaceChildren(line,el('h3','',r.title));
    if(r.excerpt){
      section.append(el('p','reading-text',r.excerpt));
      if(!r.readable)section.append(el('small','fine','此条仅提供英文原题。'));
    }else section.append(el('p','fine','此条仅收录标题，详细内容见来源原文。'));
    if(r.note)section.append(el('p','filing-detail',r.note));
    const links=el('div','read-links');
    links.append(safeLink(r.url,'查看原文'));
    const copy=el('button','copy-url','复制原文链接');
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(r.url);copy.textContent='链接已复制';}
      catch{window.prompt('复制原文链接',r.url);}
    };
    links.append(copy);
    section.append(links);
    if(r.kind==='world'){
      const pulse=el('a','pulse-jump','在全球观察里读这条消息');
      pulse.href='./pulse/#world/'+encodeURIComponent(r.url);
      pulse.insertAdjacentHTML('beforeend',icon('next'));section.append(pulse);
    }
    if(hasCode(r))section.append(companyLine(r));
    const line2=el('div','reading-follow');
    line2.append(el('h4','','相关主题'));
    for(const topic of [...new Set([sectionName(r),r.industry?.replace(/[ⅠⅡⅢ]+$/,'')||'',r.code||''].filter(Boolean))]){
      const row=el('div'),b=el('button','follow-btn');
      const update=()=>{
        const on=watch.some(v=>clean(v)===clean(topic));
        b.textContent=on?'已关注':'＋ 关注';b.setAttribute('aria-pressed',String(on));
      };
      update();
      b.onclick=()=>{toggleTerm(topic);update();};
      row.append(el('span','',topic===r.code?[company(r),topic].filter(Boolean).join(' '):topic),b);line2.append(row);
    }
    section.append(line2);
    const similar=showing.map((v,index)=>({v,index})).filter(({v})=>v.url!==r.url&&(hasCode(r)&&v.code===r.code||v.sector===r.sector))
      .sort((a,b)=>Number(hasCode(r)&&b.v.code===r.code)-Number(hasCode(r)&&a.v.code===r.code)||b.v.date.localeCompare(a.v.date)).slice(0,3);
    if(similar.length){
      const related=el('div','related');
      related.append(el('h4','','延伸阅读'));
      for(const {v,index} of similar){
        const b=el('button');
        b.append(el('span','',v.title),el('small','',v.source+' · '+renderDate(v.date)));
        b.onclick=()=>openStory(index);related.append(b);
      }
      section.append(related);
    }
    section.append(el('p','fine','摘要为自动摘选，可能省略背景和条件。重要信息请核对原文。'));
    $('prevStory').disabled=i===0;$('nextStory').disabled=i===showing.length-1;
    $('position').textContent=(i+1)+' / '+showing.length;
    if(!detail.dialog.open)detail.open();
    else if(!detail.dialog.contains(document.activeElement)||document.activeElement.disabled){
      detail.dialog.querySelector('.sheet-close').focus({preventScroll:true});
    }
    reader.scrollTop=0;
  }
  $('prevStory').onclick=()=>openStory(reading-1);
  $('nextStory').onclick=()=>openStory(reading+1);
  detail.dialog.addEventListener('keydown',e=>{
    if(!$('lib-dialog')?.open&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();openStory(reading+(e.key==='ArrowRight'?1:-1));
    }
  });
  // Keep the open article sequence stable until the reader is closed.
  let dirty=false;
  detail.dialog.addEventListener('close',()=>{if(dirty){dirty=false;render(true);}});
  function swipe(host,onSwipe){
    let start;
    host.addEventListener('touchstart',e=>{
      const t=e.touches[0];
      start=e.touches.length===1&&t.clientX>25&&t.clientX<innerWidth-25?{x:t.clientX,y:t.clientY}:null;
    },{passive:true});
    host.addEventListener('touchcancel',()=>{start=null;});
    host.addEventListener('touchend',e=>{
      if(!start||e.touches.length)return;
      const t=e.changedTouches[0],x=t.clientX-start.x,y=t.clientY-start.y;
      start=null;
      if(Math.abs(x)>68&&Math.abs(x)>Math.abs(y)*2.1&&!window.getSelection()?.toString())onSwipe(x<0?1:-1);
    },{passive:true});
  }
  swipe(reader,n=>openStory(reading+n));
  swipe($('stories'),n=>{
    const order=Object.keys(labels),next=order[order.indexOf(kind)+n];
    if(next)chooseKind(next);
  });

  // Follows are independent of saved articles and never sent to news providers.
  const normTerm=v=>v.normalize('NFKC').trim().slice(0,30);
  function readWatch(){
    try{
      const data=JSON.parse(localStorage.getItem(watchKey)||'[]');
      watch=Array.isArray(data)?data.filter(v=>typeof v==='string'&&v.trim()).map(normTerm).slice(0,40):[];
    }catch{watch=[];}
  }
  readWatch();
  manage.body.innerHTML=`<p class="fine">输入股票简称、六位代码或关键词。匹配任一项的资讯都会进入「关注」，只保存在本机浏览器。</p>
    <a class="watchJump" href="./market/#watch">打开自选股与收盘提醒　›</a><form id="termForm"><input type="search" aria-label="新增关注" placeholder="名称、代码或关键词" maxlength="30" autocomplete="off" required><button>添加</button></form>
    <div id="termStatus" role="status"></div><div id="termList"></div>
    <h3>按行业关注</h3><div id="followChoices" class="sector-list"></div>`;
  function refreshTerms(){
    const list=$('termList');
    list.replaceChildren(...watch.map(v=>{
      const b=el('button','',v);
      b.setAttribute('aria-label','取消关注 '+v);
      b.insertAdjacentHTML('beforeend',icon('close'));b.onclick=()=>toggleTerm(v);
      return b;
    }));
    $('followChoices').replaceChildren(...groupRows(snapshot.items).map(([v,n])=>{
      const b=choice(v,v,n,watch.includes(v),()=>toggleTerm(v));
      b.insertAdjacentHTML('beforeend',icon('tick'));return b;
    }));
  }
  function toggleTerm(value){
    const v=normTerm(value);if(!v)return;
    const found=watch.findIndex(q=>clean(q)===clean(v));
    $('termStatus').textContent='';
    if(found>=0)watch.splice(found,1);
    else if(watch.length>=40){
      $('termStatus').textContent='最多可关注 40 项。';
      if(detail.dialog.open)detail.body.querySelector('.fine:last-child').textContent='已达 40 项上限，请先在「关注」里移除一项。';
      return;
    }else watch.push(v);
    try{localStorage.setItem(watchKey,JSON.stringify(watch));if(snapshot?.market){window.DeskAlerts?.update(snapshot.market);window.DeskHome?.update(snapshot.market);}}
    catch{
      $('termStatus').textContent='本机存储不可用，关注内容仅在本次打开时有效。';
      if(detail.dialog.open)detail.body.querySelector('.fine:last-child').textContent=$('termStatus').textContent;
    }
    refreshTerms();
    if(detail.dialog.open)dirty=true;else render(true);
  }
  function openManage(){if(!snapshot)return;refreshTerms();manage.open();}
  $('manageAside').onclick=openManage;
  $('termForm').onsubmit=e=>{
    e.preventDefault();
    const input=e.target.querySelector('input'),v=normTerm(input.value);
    if(!v)return;
    if(watch.some(t=>clean(v)===clean(t))){$('termStatus').textContent='已经关注过了。';return;}
    toggleTerm(v);input.value='';input.focus();
  };
  window.addEventListener('storage',e=>{
    if(snapshot?.market&&[watchKey,'stockdesk.market.v1',null].includes(e.key))window.DeskAlerts?.update(snapshot.market);
    if(e.key!==watchKey&&e.key!==null)return;
    readWatch();
    if(manage.dialog.open)refreshTerms();
    if(detail.dialog.open)dirty=true;else render(true);
  });
  const followed=r=>watch.some(v=>r.text.includes(clean(v)));

  function toStream(){
    const el=$('digestBody');
    if(el.getBoundingClientRect().top<$('page-title').closest('header').offsetHeight-3)el.scrollIntoView({block:'start'});
  }
  function chooseTopic(value){sector=value;render();toStream();}
  function chooseKind(next){
    kind=next;render();toStream();
    $('kinds').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  }
  function reset(){
    sector='';layout='brief';period=14;onlyExcerpts=false;kind='all';search.value='';
    setSearch(false);render();window.scrollTo(0,0);
  }
  function display(rows,groups){
    const stories=$('stories'),more=$('more');
    stories.replaceChildren();more.hidden=true;
    showing=[];
    if(!rows.length){
      const area=el('div','noNews');
      const following=kind==='follow';
      area.append(el('h3','',following&&!watch.length?'想先看哪些公司和行业？':'没有符合条件的资讯'),
        el('p','fine',following?'关注的公司、代码和行业有新收录时，会显示在这里。':'可以换个关键词或扩大日期范围。'));
      const b=el('button','',following?'管理关注':'清除筛选');
      b.onclick=following?openManage:reset;area.append(b);stories.append(area);return;
    }
    const add=r=>{showing.push(r);stories.append(story(r,showing.length-1));};
    if(layout==='grouped'&&!sector){
      for(const [name,n] of groups){
        const header=el('div','topic-heading'),all=el('button','','查看 '+n+' 条');
        all.insertAdjacentHTML('beforeend',icon('next'));
        all.onclick=()=>chooseTopic(name);header.append(el('h3','',name),all);stories.append(header);
        balanced(rows.filter(r=>sectionName(r)===name)).slice(0,3).forEach(add);
      }
      return;
    }
    const arranged=layout==='date'?rows.slice().sort((a,b)=>b.date.localeCompare(a.date)):balanced(rows);
    showing=arranged;
    stories.append(...arranged.slice(0,count).map(story));
    more.hidden=count>=arranged.length;
    more.textContent='再看 '+Math.min(pageSize,Math.max(0,arranged.length-count))+' 条';
  }
  function render(more=false){
    if(!snapshot)return;
    if(!more)count=pageSize;
    const from=day(Date.now()-(period-1)*86400000);
    const words=clean(search.value).split(/\s+/).filter(Boolean);
    const pool=snapshot.items.filter(r=>r.date>=from&&(!onlyExcerpts||r.readable)&&words.every(w=>r.text.includes(w)));
    const byType=pool.filter(r=>kind==='all'||(kind==='follow'?followed(r):r.kind===kind));
    const rows=byType.filter(r=>!sector||sectionName(r)===sector);
    const groups=groupRows(byType);
    $('kinds').replaceChildren(...Object.entries(labels).map(([key,title])=>choice(key,title,null,key===kind,()=>chooseKind(key))),hot);
    $('sectors').replaceChildren(...[['',byType.length],...groups].map(([v,n])=>{
      const b=choice(v,v||'全部行业',n,v===sector,()=>chooseTopic(v));
      b.style.setProperty('--share',(v?100*n/groups[0][1]:0)+'%');
      return b;
    }));
    const context=$('context'),filters=[sector,period<14?period===1?'今天':'近 '+period+' 天':'',layout==='date'?'按日期':layout==='grouped'?'按行业':'',onlyExcerpts?'有摘要':''].filter(Boolean);
    context.replaceChildren();
    $('filterNews').classList.toggle('on',!!filters.length);
    context.hidden=!filters.length&&kind!=='follow'&&!words.length;
    if(filters.length){
      const clear=el('button','remove-filter',filters.join(' · '));
      clear.insertAdjacentHTML('beforeend',icon('close'));
      clear.setAttribute('aria-label','清除筛选条件 '+filters.join(' '));
      clear.onclick=()=>{period=14;sector='';onlyExcerpts=false;layout='brief';render();toStream();};
      context.append(clear);
    }
    context.append(el('span','',rows.length+' 条'));
    if(words.length===1){
      const value=words[0],code=/^\d{6}$/.test(value)&&issuers[value]?value:Object.keys(issuers).find(c=>clean(issuers[c])===value);
      if(code){
        const a=el('a','search-ticker',issuers[code]+' 个股详情');a.href=stockURL(code);
        a.insertAdjacentHTML('beforeend',icon('next'));context.append(a);
      }
    }
    if(kind==='follow'){
      const b=el('button','','管理关注');b.onclick=openManage;context.append(b);
    }
    display(rows,groups);
    window.Edition?.lookup(search.value);
  }


  filter.body.innerHTML=`<div class="filter-options">
    <label>日期范围<select id="period" aria-label="按发布时间筛选"><option value="1">今天</option><option value="3">近 3 天</option><option value="7">近 7 天</option><option value="14">近 14 天</option></select></label>
    <label>排列方式<select id="layout" aria-label="排列方式"><option value="brief">综合速览</option><option value="date">按日期</option><option value="grouped">按行业</option></select></label>
    <label>只看中文摘要<input type="checkbox" id="hasExcerpt"></label></div>
    <h3>选择行业</h3><div id="filterSectors" class="sector-list"></div>`;
  const actions=el('div','filter-footer');
  actions.innerHTML='<button id="clearFilter">重置</button><button id="applyFilter">应用筛选</button>';
  filter.dialog.append(actions);
  function sectorOptions(){
    const since=day(Date.now()-(Number($('period').value)-1)*86400000);
    const words=clean(search.value).split(/\s+/).filter(Boolean);
    const candidates=snapshot.items.filter(r=>r.date>=since&&(!$('hasExcerpt').checked||r.readable)&&
      words.every(w=>r.text.includes(w))&&(kind==='all'||(kind==='follow'?followed(r):r.kind===kind)));
    const options=[['',candidates.length],...groupRows(candidates)];
    if(selectedSector&&!options.some(([k])=>k===selectedSector))options.push([selectedSector,0]);
    $('filterSectors').replaceChildren(...options.map(([value,n])=>{
      const b=choice(value,value||'全部行业',n,value===selectedSector,()=>{
        selectedSector=value;
        for(const other of $('filterSectors').children)other.setAttribute('aria-pressed',String(other===b));
      });
      b.dataset.sector=value;b.insertAdjacentHTML('beforeend',icon('tick'));
      return b;
    }));
  }
  $('filterNews').addEventListener('click',()=>{
    if(!snapshot){filter.close();return;}
    $('period').value=period;$('layout').value=layout;$('hasExcerpt').checked=onlyExcerpts;
    selectedSector=sector;sectorOptions();
  });
  $('period').onchange=$('hasExcerpt').onchange=sectorOptions;
  $('clearFilter').onclick=()=>{
    $('period').value='14';$('layout').value='brief';$('hasExcerpt').checked=false;selectedSector='';sectorOptions();
  };
  $('applyFilter').onclick=()=>{
    period=+$('period').value;layout=$('layout').value;onlyExcerpts=$('hasExcerpt').checked;
    sector=selectedSector;filter.close();render();toStream();
  };
  function setSearch(open){
    $('searchline').hidden=!open;$('searchNews').setAttribute('aria-expanded',String(open));
    $('stream').classList.toggle('searching',open);
    if(!open)search.value='';
  }
  $('searchNews').onclick=()=>{
    if(!$('searchline').hidden){$('cancelNews').click();return;}
    setSearch(true);window.scrollTo(0,0);search.focus({preventScroll:true});
  };
  $('cancelNews').onclick=()=>{setSearch(false);render();window.scrollTo(0,0);};
  search.addEventListener('input',()=>{render();window.scrollTo(0,0);});
  search.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'){$('cancelNews').click();$('searchNews').focus();}
    if(e.key==='Enter'){search.blur();toStream();}
  };
  const incoming=new URLSearchParams(location.search).get('q');
  if(incoming?.trim()){
    setSearch(true);search.value=incoming.trim().slice(0,80);
    const cleanURL=new URL(location.href);cleanURL.searchParams.delete('q');
    history.replaceState(history.state,'',cleanURL);
  }
  function showStatus(){
    const stale=Date.now()-Date.parse(snapshot.updated)>26*3600000,missed=[];
    const info=el('div');info.id='sourceStatus';
    for(const k of kinds){
      const s=snapshot.status[k];
      const section=el('section');
      section.append(el('strong','',names[k]+' · '+s.count+' 条'),el('p','fine','最近采集成功 '+shortTime(s.checked)+'　最新资料 '+(s.latest||'—')));
      if(s.fetched)section.append(el('p','fine',s.sources.join('、')));
      else{missed.push(names[k]);section.append(el('p','delayed','本轮未更新，保留上期有效记录。'));}
      info.append(section);
    }
    $('asof').textContent='资讯 '+shortTime(snapshot.updated)+' 更新';
    $('feedWarn').hidden=!stale&&!missed.length;
    $('feedWarn').textContent=stale?'距上次更新已超过 26 小时，以下为此前收录的资料。':missed.length?missed.join('、')+'本轮未更新，保留上期有效记录。':'';
    // Keep the action alive when the status rows refresh under a manual check.
    const button=status.body.querySelector('.reload')||el('button','reload','检查更新');
    if(!button.disabled)button.textContent='检查更新';
    button.onclick=async()=>{
      button.disabled=true;button.textContent='检查中…';
      const result=await load(true);button.disabled=false;
      button.textContent=!status.dialog.open?'检查更新':result?'已是最新一期':'暂时无法刷新，点此重试';
    };
    status.body.replaceChildren(el('p','fine',snapshot.updated.slice(0,16).replace('T',' ')+' 更新 · 北京时间。计划每天 08:17、12:17、16:17 和 22:17 采集，实际完成时间可能稍晚。'),
      button,info,el('p','fine','收录部分近 14 天的资料。要闻轮流展示四类资讯，同一天优先展示有摘录和明确数字的内容。新闻按发布日期，公告按披露日期。行业自动归类，请以来源为准。'),
      el('p','fine','指数小图为近 20 个交易日的收盘走势，涨跌幅按最近两个交易日收盘计算。新浪财经与腾讯行情核对失败时保留上次数据。'),
      safeLink('https://github.com/siempre-2004/stock-desk/actions/workflows/briefing.yml','查看采集记录'));
  }
  function publish(data,newsOnly=false){
    snapshot=data;pending=null;
    $('newIssue').hidden=true;
    $('digestBody').hidden=false;
    $('showStatus').disabled=$('filterNews').disabled=false;
    if(!newsOnly){
      window.drawMarket(snapshot.indices,snapshot.updated);
      window.Edition?.publish(snapshot);
      window.DeskHome?.update(snapshot.market);
    }
    const world=snapshot.status.world;
    $('pulseNote').textContent=(snapshot.morning?'晨报 · ':'')+world.count+' 条动态';
    window.updateHeat({items:snapshot.items,updated:snapshot.updated,
      onSector:(name,days,type)=>{
        setSearch(false);sector=name;kind=type;period=days;layout='date';onlyExcerpts=false;
        render();toStream();
      },
      onStory:row=>{
        setSearch(false);kind='all';sector=row.sector;period=14;layout='date';onlyExcerpts=false;
        render();toStream();openStory(showing.indexOf(row));
      }
    });
    showStatus();render();
  }
  $('newIssue').onclick=()=>{if(pending){publish(pending);window.scrollTo(0,0);}};
  let partial=false,checked=0,headingSeen=false,namesRequested=false;
  const fetchNote=$('streamProgress');
  function hint(msg){
    fetchNote.hidden=!msg;
    const a=el('a','','打开省流版 ›');a.href='./lite/';
    fetchNote.replaceChildren(msg+'　',a);
  }
  function prepare(data){
    if(data?.version!==1||!Array.isArray(data.items)||!Number.isFinite(Date.parse(data.updated))||
      !kinds.every(k=>data.status?.[k]&&Array.isArray(data.status[k].sources)))throw Error('Invalid issue');
    data.items=data.items.filter(r=>r&&kinds.includes(r.kind)&&validLink(r.url)&&typeof r.title==='string'&&r.title&&
      typeof r.source==='string'&&/^\d{4}-\d\d-\d\d$/.test(r.date)).map(parse);
    if(!data.items.length)throw Error('Empty issue');
    return data;
  }
  // The collector places two independently parseable boundaries in one JSON
  // document. Older snapshots and non-streaming browsers still load normally.
  async function firstIssue(response){
    if(!response.body?.getReader||!window.TextDecoder)return response.json();
    const reader=response.body.getReader(),decoder=new TextDecoder();
    let body='',checkHead=true,checkRows=false;
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      const offset=body.length;
      body+=decoder.decode(value,{stream:true});
      if(checkHead){
        const end=body.indexOf('\n');
        if(end>=0||body.length>32768)checkHead=false;
        if(end>0&&end<32768&&body[end-1]===','){
          try{
            const head=JSON.parse(body.slice(0,end-1)+'}');
            if(head.version===1&&head.opening&&Number.isFinite(Date.parse(head.updated))){
              checkRows=true;
              window.drawMarket(head.indices,head.updated);
              window.Edition?.preview(head);
              $('asof').textContent='资讯 '+shortTime(head.updated);
              headingSeen=true;
            }
          }catch{/* A preview is optional. Validate the complete frame below. */}
        }
      }
      if(checkRows){
        const end=body.indexOf('\n],\n',Math.max(0,offset-3));
        if(end!==-1){
          checkRows=false;
          let early;
          try{early=prepare(JSON.parse(body.slice(0,end)+']}'));}catch{}
          if(early){
            partial=true;
            publish(early,true);
            if(!fetchNote.hidden)hint('资讯已就绪，正在补充个股行情');
          }
        }
      }
    }
    return JSON.parse(body+decoder.decode());
  }
  function namesReady(names){
    if(!names||typeof names!=='object')return;
    issuers={...names,...(snapshot?.market?.names||{})};
    for(const batch of [snapshot,pending]){
      if(batch)for(const r of batch.items)r.text=searchable(r);
    }
    if(!snapshot)return;
    for(const node of document.querySelectorAll('.ticker-name')){
      const row=showing[node.dataset.row];if(row)showCompany(node,row);
    }
    if(search.value||kind==='follow'){
      if(detail.dialog.open)dirty=true;else render(true);
    }
  }
  function moreNames(){
    if(namesRequested)return;
    namesRequested=true;
    fetch('./learn/names.json').then(r=>r.ok?r.json():null).then(namesReady).catch(()=>{namesRequested=false;});
  }
  search.addEventListener('focus',moreNames);
  async function load(manual=false){
    if(loading)return false;
    loading=true;$('retry').hidden=true;
    const first=window.deskFirst;delete window.deskFirst;
    const ctl=first?.controller||new AbortController();
    const timer=setTimeout(()=>ctl.abort(),30000);
    const delay=setTimeout(()=>{
      if(!snapshot||partial)hint(partial?'资讯已就绪，正在补充个股行情':headingSeen?'指数已就绪，正在读取新闻':'网络较慢，正在读取收盘快照');
    },1500);
    try{
      const response=await (first?.request||fetch('./data/feed.json',{cache:'no-cache',signal:ctl.signal}));
      if(!response?.ok)throw Error('Unavailable');
      const raw=await (snapshot?response.json():firstIssue(response));
      if(snapshot&&Date.parse(raw.updated)<Date.parse(snapshot.updated))throw Error('Older issue');
      if(raw.market?.names)issuers={...issuers,...raw.market.names};
      const data=prepare(raw);
      if(data.market)window.DeskAlerts?.update(data.market);
      if(partial&&data.updated===snapshot.updated){
        // Do not close the current story, reset scroll or lose a selected
        // channel while richer price tables arrive from the same issue.
        data.items=snapshot.items;
        partial=false;snapshot=data;
        window.Edition?.publish(data);window.DeskHome?.update(data.market);
        namesReady(issuers);showStatus();
      }else if(!snapshot||partial){
        partial=false;publish(data);
      }else if(data.updated>snapshot.updated){
        if(manual||(!$('briefing').hidden&&!document.querySelector('dialog[open]')&&scrollY<30)){
          publish(data);if(manual){status.close();window.scrollTo(0,0);}
        }else{pending=data;$('newIssue').hidden=false;}
      }else if(manual||!status.dialog.open)showStatus();
      if(!data.market?.names||kind==='follow'||search.value)moreNames();
      checked=Date.now();
      return true;
    }catch{
      $('feedWarn').hidden=false;
      if(!snapshot&&!headingSeen)$('asof').textContent='本期加载失败';
      $('feedWarn').textContent=partial?'新闻已读取，个股行情未完整载入。':snapshot?'无法获取最新一期，当前仍显示上次加载的数据。':'暂时无法读取完整资讯。可重试或点上方的省流版。';
      if(!snapshot&&!headingSeen)$('leadIntro').textContent='收盘数据加载失败，请检查网络或稍后重试。';
      $('retry').hidden=false;
      return false;
    }finally{clearTimeout(delay);clearTimeout(timer);hint('');loading=false;}
  }
  $('more').onclick=()=>{count+=pageSize;render(true);};
  $('retry').onclick=()=>load();
  $('filterNews').disabled=$('showStatus').disabled=true;
  window.deskFirstDone=load();
  const refresh=()=>{if(!document.hidden&&!$('briefing').hidden&&Date.now()-checked>60000)load();};
  setInterval(refresh,15*60*1000);
  document.addEventListener('visibilitychange',refresh);
})();
