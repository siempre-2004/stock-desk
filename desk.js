(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const groups = ['全部','公司公告','政策监管','数据研究','财经资讯'];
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
    [4,'中国证券报','证券、基金和宏观报道','https://www.cs.com.cn/','globe']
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
  function route(prefill){
    const folder=location.hash==='#myFolder', directory=location.hash==='#directory';
    const current=folder?'toFolder':directory?'toDesk':'toFeed';
    $('folder').querySelector('dialog[open]')?.close();
    $('statusBox').close();
    $('folder').hidden=!folder;
    $('desk').hidden=!directory;
    $('briefing').hidden=directory||folder;
    for(const id of ['toDesk','toFeed','toFolder']) $(id).removeAttribute('aria-current');
    $(current).setAttribute('aria-current','page');
    document.title = 'Stock Desk · '+(folder?'资料夹':directory?'信息导航':'A 股每日速览');
    if(folder) window.openFolder(prefill);
    window.scrollTo(0,0);
  }
  window.saveToFolder = record => {
    history.pushState(null,'','#myFolder');
    route(record);
  };
  window.addEventListener('hashchange',()=>route());
  const date = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'long',day:'numeric',weekday:'short'});
  const renderDate=()=>{$('today').textContent=date.format(new Date()).replace('日','日  ')};
  renderDate();
  setInterval(renderDate,30000);

  const search=$('query');
  let mode='notice';
  function hint(){
    const exact=/^[0-9]{6}$/.test(search.value.normalize('NFKC').trim());
    $('hint').textContent=mode==='notice' ? (exact?'在东方财富打开该代码的公告列表':'在巨潮资讯网打开检索结果') :
      (mode==='data'?'在东方财富打开个股数据页':'在东方财富打开个股研报列表');
    search.setCustomValidity('');
  }
  document.querySelectorAll('[data-mode]').forEach(button=>{
    button.addEventListener('click',()=>{
      mode=button.dataset.mode;
      document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      search.setAttribute('aria-label','检索'+button.textContent);
      search.placeholder=mode==='notice'?'输入公司简称、代码或公告关键词':'输入 6 位 A 股代码';
      search.inputMode=mode==='notice'?'search':'numeric';
      hint();
      search.focus();
    });
  });
  search.addEventListener('input',hint);
  $('lookup').addEventListener('submit',e=>{
    e.preventDefault();
    const q=search.value.normalize('NFKC').trim();
    const exact=/^\d{6}$/.test(q);
    if (!q || (mode!=='notice'&&!exact) || (/^\d+$/.test(q)&&q.length>6)){
      search.setCustomValidity(mode==='notice'?'请输入公司简称、公告关键词或 6 位股票代码':'请输入 6 位股票代码');
      search.reportValidity();
      return;
    }
    const path={notice:'notices/stock',data:'stockdata',report:'report'}[mode];
    const url=exact ? 'https://data.eastmoney.com/'+path+'/'+q+'.html' :
      'https://www.cninfo.com.cn/new/fulltextSearch?keyWord='+encodeURIComponent(q);
    window.open(url,'_blank','noopener,noreferrer');
  });

  entries.forEach(([group,title,desc,url,icon])=>{
    const card=document.createElement('article');
    card.className='source group-'+group;
    card.dataset.group=group;
    // All values below come from the static directory, never from user input.
    card.innerHTML='<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+
      '<span class="glyph"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[icon]+'"/></svg></span>'+
      '<h3>'+title+'</h3><svg class="external" aria-hidden="true"><use href="#link"/></svg><p>'+desc+'</p></a>'+
      '<button class="save" aria-label="将'+title+'存入资料夹" title="存入资料夹"><svg aria-hidden="true"><use href="#bookmark"/></svg></button>';
    card.querySelector('.save').addEventListener('click',()=>{
      if(location.hash!=='#myFolder'){
        history.pushState(null,'','#myFolder');
      }
      route({title,url});
    });
    $('sources').append(card);
  });
  groups.forEach((name,index)=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=name;
    button.setAttribute('aria-pressed',String(index===0));
    button.onclick=()=>{
      for (const b of $('filters').children) b.setAttribute('aria-pressed',String(b===button));
      for (const c of $('sources').children) c.hidden=index!==0 && Number(c.dataset.group)!==index;
    };
    $('filters').append(button);
  });
  route();
})();
