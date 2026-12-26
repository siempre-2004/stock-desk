(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const groups = ['全部','公司公告','政策监管','数据研究','财经资讯','国际机构研究'];
  // Each record contains the category, source name, description, URL and an icon.
  const entries = [
    [1,'巨潮资讯网','查公告、年报和季报','https://www.cninfo.com.cn/new/index','pages'],
    [1,'上海证券交易所','沪市主板与科创板公告','https://www.sse.com.cn/disclosure/listedinfo/announcement/','tower'],
    [1,'深圳证券交易所','深市主板与创业板公告','https://www.szse.cn/disclosure/notice/company/index.html','building'],
    [1,'北京证券交易所','北交所上市公司公告','https://www.bse.cn/disclosure/announcement.html','gate'],
    [2,'中国证监会','监管动态和政策解读','https://www.csrc.gov.cn/csrc/c100028/common_list.shtml','bank'],
    [2,'中国人民银行','货币政策和金融统计','https://www.pbc.gov.cn/goutongjiaoliu/113456/113469/index.html','coin'],
    [2,'国务院政策文件库','国务院及部门政策原文','https://sousuo.www.gov.cn/zcwjk/','archive'],
    [2,'国家发展改革委','产业、价格和投资政策','https://www.ndrc.gov.cn/xxgk/wjk/','file'],
    [3,'国家统计局','经济指标与月度数据发布','https://www.stats.gov.cn/sj/zxfb/','bars'],
    [3,'中证指数','指数编制方案和样本构成','https://www.csindex.com.cn/','line'],
    [3,'东方财富数据中心','资金流向、龙虎榜与财报','https://data.eastmoney.com/','pie'],
    [3,'研报中心','行业研究和个股研报','https://data.eastmoney.com/report/','report'],
    [4,'财联社电报','按时间浏览市场快讯','https://www.cls.cn/telegraph','flash'],
    [4,'证券时报','公司新闻与资本市场动态','https://www.stcn.com/','news'],
    [4,'上海证券报','财经要闻与产业报道','https://www.cnstock.com/','book'],
    [4,'中国证券报','证券、基金和宏观报道','https://www.cs.com.cn/','globe'],
    [5,'摩根资产管理','Guide to the Markets · 全球市场图表与解读（英文）','https://am.jpmorgan.com/us/en/asset-management/adv/insights/market-insights/guide-to-the-markets/','bars'],
    [5,'高盛','Insights · 宏观经济、企业与市场专题（英文）','https://www.goldmansachs.com/insights','report'],
    [5,'摩根士丹利','Insights · 市场研究与投资主题（英文）','https://www.morganstanley.com/insights','globe']
  ];
  const paths = {
    pages:'M8 8h12v13H8z M5 17H3V3h12v2 M11 12h6m-6 4h4',
    tower:'M3 21h18M6 21V7l6-4v18m0-14 6 3v11M9 10v1m0 3v1m6-2v1m0 3v1',
    building:'M3 21h18M5 21V9l4-2v14m0-16 5-2v18m0-11 5-2v13',
    gate:'M3 21h18M4 21V9h16v12M3 9l9-6 9 6m-6 12v-5a3 3 0 0 0-6 0v5',
    bank:'M3 9h18l-9-6-9 6ZM3 21h18M6 12v6m4-6v6m4-6v6m4-6v6',
    coin:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 8l3 4 3-4m-6 4h6m-6 3h6m-3-3v5',
    archive:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
    file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 12h6m-6 4h4',
    bars:'M4 20V10h3v10zm6 0V4h4v16zm7 0v-7h3v7z',
    line:'M3 4v16h18M6 15l4-5 4 3 6-7m-5 0h5v5',
    pie:'M10 3a9 9 0 1 0 11 11H10ZM14 3v7h7a8.6 8.6 0 0 0-7-7Z',
    report:'M5 3h14v18H5z M9 7h6m-6 9v-3m3 3v-6m3 6v-4',
    flash:'M14 2 4 14h7l-1 8 10-13h-7z',
    news:'M5 20a2 2 0 0 1-2-2V8h4m-2 12h14a2 2 0 0 0 2-2V4H7v14a2 2 0 0 1-2 2ZM11 8h6m-6 4h6m-6 4h4',
    book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
    globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3q-8 9 0 18 8-9 0-18Z'
  };
  const icon=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`;
  function node(tag,cls,value) {
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(value!=null)n.textContent=value;
    return n;
  }
  function sheet(id,title,trigger) {
    const dialog=node('dialog','desk-sheet');
    dialog.id=id;
    dialog.setAttribute('aria-labelledby',id+'-title');
    dialog.innerHTML=`<div class="sheet-head"><h2 id="${id}-title"></h2>
      <button class="sheet-close" aria-label="关闭" autofocus>${icon('close')}</button></div><div class="sheet-body"></div>`;
    const label=dialog.querySelector('h2'),body=dialog.querySelector('.sheet-body');
    label.textContent=title;
    document.body.append(dialog);
    const open=attachSheet(dialog,trigger||node('button'));
    return {dialog,body,label,open,close:()=>dialog.close()};
  }
  function paintMarks(){
    document.querySelectorAll('button[data-bookmark]').forEach(b=>b.refresh?.());
  }
  window.addEventListener('savedchange',paintMarks);
  function bookmark(record,cls='keep'){
    const b=node('button',cls);
    b.type='button';
    b.dataset.bookmark='';
    b.innerHTML=icon('bookmark');
    b.refresh=()=>{
      const saved=window.isSaved(record.url);
      b.setAttribute('aria-pressed',String(saved));
      b.title=saved?'已收藏，点按编辑':'存入资料夹';
      b.setAttribute('aria-label',(saved?'编辑收藏 ':'收藏 ')+record.title);
    };
    b.refresh();
    b.onclick=()=>window.saveToFolder(record);
    return b;
  }
  window.Desk={node,icon,sheet,bookmark};
  const pageTitles={toFeed:'每日速览',toDesk:'信息导航',toFolder:'资料夹'};
  let last,offsets={};
  if('scrollRestoration' in history)history.scrollRestoration='manual';
  function route(){
    const folder=location.hash==='#myFolder',directory=location.hash==='#directory';
    const current=folder?'toFolder':directory?'toDesk':'toFeed';
    if(last)offsets[last]=scrollY;
    window.closeFolderDialog?.();
    document.querySelectorAll('dialog.desk-sheet[open]').forEach(d=>d.close());
    $('folder').hidden=!folder;
    $('folder-actions').hidden=!folder;
    $('desk').hidden=!directory;
    $('briefing').hidden=$('feed-actions').hidden=directory||folder;
    for(const id of Object.keys(pageTitles)) $(id).removeAttribute('aria-current');
    $(current).setAttribute('aria-current','page');
    $('page-title').textContent=pageTitles[current];
    document.title=pageTitles[current]+' · Stock Desk';
    document.body.dataset.place=current;
    if(folder)window.openFolder();
    paintMarks();
    window.scrollTo(0,folder?0:offsets[current]||0);
    last=current;
  }
  window.addEventListener('hashchange',route);
  window.addEventListener('pageshow',paintMarks);
  for(const id of Object.keys(pageTitles)) $(id).addEventListener('click',e=>{
    if(id===last&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();window.scrollTo(0,0);}
  });
  const date=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'long'});
  const renderDate=()=>{$('today').textContent=date.format(new Date()).replace('日','日  ')};
  renderDate();setInterval(renderDate,60000);

  const search=$('query'),filter=$('sourceType');
  let mode='sites';
  const sections=groups.slice(1).map((name,i)=>{
    const part=node('section','catalog-section');
    part.append(node('h2','',name));
    $('sources').append(part);
    return part;
  });
  const normalize=s=>s.normalize('NFKC').trim().toLowerCase();
  const sources=entries.map(([group,title,desc,url,glyph])=>{
    const row=node('article','source group-'+group),link=node('a');
    link.href=url;link.target='_blank';link.rel='noopener noreferrer';
    link.innerHTML=`<span class="glyph"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[glyph]}"/></svg></span>
      <div><h3>${title} ${icon('link')}</h3><p>${desc}</p></div>`;
    row.append(link,bookmark({title,url},'save'));
    sections[group-1].append(row);
    return {group,row,terms:normalize([title,desc,url,groups[group]].join(' '))};
  });
  filter.replaceChildren(...groups.map((label,i)=>new Option(i?label:'全部分类',i)));
  function filterSources(){
    const list=mode==='sites',q=normalize(search.value),group=Number(filter.value);
    const words=list?q.split(/\s+/):[];
    let n=0;
    for(const item of sources){
      const on=(!group||item.group===group)&&words.every(k=>item.terms.includes(k));
      item.row.hidden=!on;
      if(on)n++;
    }
    sections.forEach(section=>{section.hidden=!section.querySelector('article:not([hidden])');});
    $('noSources').hidden=!!n;
    $('source-picker').querySelector('span').textContent=filter.selectedOptions[0].textContent;
    const exact=/^\d{6}$/.test(q);
    $('hint').textContent=list?n+' 个来源 · 在外站打开':mode==='notice'?
      (exact?'在东方财富查该股公告':'在巨潮资讯查公告'):mode==='data'?'在东方财富查个股资料':'在东方财富查个股研报';
    search.setCustomValidity('');
  }
  document.querySelectorAll('[data-mode]').forEach(button=>{
    button.addEventListener('click',()=>{
      mode=button.dataset.mode;
      document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      search.setAttribute('aria-label','检索'+button.textContent);
      search.placeholder=mode==='sites'?'搜索网站或用途，如年报':mode==='notice'?'公司、代码或公告关键词':'输入 6 位 A 股代码';
      search.inputMode=['sites','notice'].includes(mode)?'search':'numeric';
      $('lookup').querySelector('button').hidden=mode==='sites';
      if(!/^\d{6}$/.test(normalize(search.value)))search.value='';
      filterSources();
      search.focus();
    });
  });
  search.addEventListener('input',filterSources);
  filter.onchange=filterSources;
  $('noSources').querySelector('button').onclick=()=>{filter.value='0';search.value='';filterSources();};
  $('lookup').addEventListener('submit',e=>{
    e.preventDefault();
    if(mode==='sites'){filterSources();search.blur();return;}
    const q=search.value.normalize('NFKC').trim(),exact=/^\d{6}$/.test(q);
    if(!q||(mode!=='notice'&&!exact)||(/^\d+$/.test(q)&&q.length>6)){
      search.setCustomValidity(mode==='notice'?'请输入公司简称、公告关键词或 6 位股票代码':'请输入 6 位股票代码');
      search.reportValidity();return;
    }
    const path={notice:'notices/stock',data:'stockdata',report:'report'}[mode];
    const url=exact?'https://data.eastmoney.com/'+path+'/'+q+'.html':
      'https://www.cninfo.com.cn/new/fulltextSearch?keyWord='+encodeURIComponent(q);
    window.open(url,'_blank','noopener,noreferrer');
  });
  filterSources();
  route();
})();
