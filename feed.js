(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (name,cls,value) => {
    const node = document.createElement(name);
    if(cls) node.className = cls;
    if(value!=null) node.textContent=value;
    return node;
  };
  const names={news:'财经新闻',policy:'政策宏观',notice:'公司公告',world:'海外动态'};
  const kinds=Object.keys(names);
  const labels={all:'全部',...names};
  const dayInChina = ms => new Intl.DateTimeFormat('sv-SE',{
    timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'
  }).format(new Date(ms));
  const shortTime=s=>s?s.slice(5,16).replace('T',' '):'暂无';
  const size=20;
  let kind='all',sector='',count=size,snapshot,loading=false;
  const validLink=url=>{try{
    const u=new URL(url);
    return ['https:','http:'].includes(u.protocol)&&!u.password&&!u.username;
  }catch{return false;}};
  const sectionName=row=>row.sector||'综合';
  const hasBody=row=>row.kind!=='notice'?!!row.summary:row.summary.startsWith('正文摘录');
  const readable=row=>hasBody(row)&&/[\u3400-\u9fff]/.test(row.summary);
  function score(row){
    if(!readable(row))return Number(hasBody(row));
    return 2+Number(/\d[\d,.]*\s*(?:%|％|亿|万|元|美元|吨|点|基点|倍)/.test(row.summary.split(/(?:沪市|深市|北交所)\s*\d{6}/)[0]));
  }
  const searchable=r=>[r.title,r.company,r.code,r.summary,r.source,r.sector,r.industry].filter(Boolean).join(' ').normalize('NFKC').toLowerCase();
  const choice=(value,text,n,selected,onSelect)=>{
    const b=el('button',null,text);
    b.type='button';
    b.dataset.key=value;
    b.setAttribute('aria-pressed',String(selected));
    b.append(el('span',null,n));
    b.onclick=onSelect;
    return b;
  };
  function chooseTopic(value){
    sector=value;
    render();
    if($('digestBody').getBoundingClientRect().top < -10) $('digestBody').scrollIntoView();
  }
  function card(row){
    const article=el('article','story');
    const info=el('div','story-labels');
    const sub=row.industry?.replace(/[ⅠⅡⅢ]+$/,'');
    info.append(el('span','category '+row.kind,names[row.kind]),el('span','topic',sectionName(row)));
    if(sub && sub!==row.sector) info.append(el('span','detail-label',sub));
    if(row.code) info.append(el('span','stock-no',row.code));
    const mark=el('button','keep');
    mark.type='button';
    mark.title='存入资料夹';
    mark.setAttribute('aria-label','收藏 '+row.title);
    mark.innerHTML='<svg aria-hidden="true"><use href="#bookmark"/></svg>';
    mark.onclick=()=>window.saveToFolder({title:row.title.slice(0,120),url:row.url,
      note:[row.date+' · '+row.source,row.summary].filter(Boolean).join('\n')});
    info.append(mark);
    const title=el('h3',null,row.title);
    article.append(info,title);
    let excerpt=row.summary||'', note='';
    if(row.kind==='notice'){
      const pieces=excerpt.replace(/^正文摘录\s*·\s*/,'').split(/(?=(?:沪市|深市|北交所)\s*\d{6}\s*·)/);
      if(hasBody(row)){
        excerpt=pieces[0];
        note=pieces.slice(1).join(' ');
      }else{
        note=excerpt;
        excerpt='';
      }
      note=note.replace(/^(沪市|深市|北交所)\s*\d{6}\s*·\s*/,'').replace('页面发布于 ','发布于 ');
    }
    const original=row.kind==='world'&&!/[\u3400-\u9fff]/.test(excerpt);
    if(excerpt){
      const blurb=el('p','excerpt',excerpt);
      if(original) blurb.prepend(el('span','original','英文原题'));
      article.append(blurb);
    }
    const attribution=el('div','byline');
    const dt=el('time',null,row.date); dt.dateTime=row.date;
    const link=el('a',null,'原文');
    link.href=row.url;link.target='_blank';link.rel='noopener noreferrer';
    link.setAttribute('aria-label','查看原文 '+row.title);
    link.insertAdjacentHTML('beforeend','<svg aria-hidden="true"><use href="#link"/></svg>');
    attribution.append(dt,el('span',null,row.source));
    if(note) attribution.append(el('span','filing-detail',note));
    if(!excerpt) attribution.append(el('span','index-only',row.kind==='notice'?'仅公告索引':'仅标题'));
    attribution.append(link);
    article.append(attribution);
    return article;
  }
  // Alternate channels, prioritizing readable items inside each recent date window.
  function balanced(rows){
    const piles=kinds.map(k=>rows.filter(r=>r.kind===k));
    for (const pile of piles){
      pile.sort((a,b)=>b.date.localeCompare(a.date)||score(b)-score(a));
    }
    const seen=new Set(),skipped=[],out=[];
    let remaining=rows.length;
    while(remaining>0){
      for(const pile of piles){
        if(!pile.length)continue;
        const row=pile.shift();
        const key=row.summary.length>=25?row.summary:row.url;
        (seen.has(key)?skipped:out).push(row);
        seen.add(key);
        remaining--;
      }
    }
    return out.concat(skipped);
  }
  function display(rows,groups){
    $('stories').replaceChildren();
    $('more').hidden=true;
    if(!rows.length){
      const msg=el('div','noNews');
      msg.append(el('p',null,'没有符合条件的资讯。'));
      const reset=el('button',null,'清除筛选');
      reset.onclick=()=>{kind='all';sector='';$('period').value='14';$('hasExcerpt').checked=false;$('findNews').value='';render();};
      msg.append(reset);
      $('stories').append(msg);
      return;
    }
    if($('layout').value==='grouped' && !sector){
      for(const [name,n] of groups){
        const header=el('div','topic-heading');
        header.append(el('h3',null,name));
        const all=el('button',null,'查看 '+n+' 条 →');
        all.onclick=()=>chooseTopic(name);
        header.append(all);
        $('stories').append(header);
        const first=balanced(rows.filter(row=>sectionName(row)===name)).slice(0,3);
        $('stories').append(...first.map(card));
      }
      return;
    }
    const arranged=$('layout').value==='date'?rows:balanced(rows);
    $('stories').append(...arranged.slice(0,count).map(card));
    $('more').hidden=count>=rows.length;
    $('more').textContent='再看 '+Math.min(size,Math.max(0,rows.length-count))+' 条';
  }
  function render(more=false){
    if(!snapshot)return;
    if(!more) count=size;
    const from=dayInChina(Date.now()-(Number($('period').value)-1)*86400000);
    const terms=$('findNews').value.normalize('NFKC').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const onlyExcerpts=$('hasExcerpt').checked;
    const pool=snapshot.items.filter(r=>r.date>=from&&(!onlyExcerpts||readable(r))&&terms.every(word=>r.text.includes(word)));
    const byType=pool.filter(r=>kind==='all'||r.kind===kind);
    const inSector=pool.filter(r=>!sector||sectionName(r)===sector);
    const rows=byType.filter(r=>!sector||sectionName(r)===sector);
    const frequencies=new Map();
    for(const row of byType){
      const name=sectionName(row);
      frequencies.set(name,(frequencies.get(name)||0)+1);
    }
    const groups=Array.from(frequencies).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh'));
    const options=[['',byType.length],...groups];
    if(sector&&!frequencies.has(sector))options.push([sector,0]);
    $('kinds').replaceChildren(...Object.entries(labels).map(([k,label])=>{
      const n=k==='all'?inSector.length:inSector.filter(r=>r.kind===k).length;
      return choice(k,label,n,k===kind,()=>{
        kind=k;render();$('kinds').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      });
    }));
    $('sectors').replaceChildren(...options.map(([name,n])=>choice(name,name||'全部行业',n,name===sector,()=>chooseTopic(name))));
    $('mobileIndustry').replaceChildren(...options.map(([name,n])=>new Option((name||'全部行业')+' · '+n,name,false,sector===name)));
    $('scope').textContent=sector||'全部行业';
    $('scope').append(el('small',null,rows.length+' 条'));
    display(rows,groups);
  }
  function status(){
    const stale=Date.now()-Date.parse(snapshot.updated)>26*3600000;
    const missed=[];
    $('sourceStatus').replaceChildren();
    for(const k of kinds){
      const s=snapshot.status[k];
      const details=el('section');
      const line=el('strong',null,names[k]+' · '+s.count+' 条');
      details.append(line,el('p',null,'最近采集成功 '+shortTime(s.checked)+'　最新资料 '+(s.latest||'—')));
      if(s.fetched){
        details.append(el('p',null,s.sources.join('、')));
      }else{
        missed.push(names[k]);
        details.append(el('p','delayed','本轮未取得有效数据，保留上期有效记录。'));
      }
      $('sourceStatus').append(details);
    }
    $('showStatus').hidden=false;
    $('asof').textContent=shortTime(snapshot.updated)+' 更新 · 北京时间';
    $('feedWarn').hidden=!stale&&!missed.length;
    $('feedWarn').textContent=stale?'距上次更新已超过 26 小时，以下为此前收录的资料。':
      (missed.length?missed.join('、')+'本轮未更新，保留上期有效记录。':'');
  }
  async function load(){
    if(loading)return;
    loading=true;
    $('retry').hidden=true;
    try{
      const response=await fetch('./data/feed.json',{cache:'no-cache'});
      if(!response.ok)throw Error('HTTP '+response.status);
      const data=await response.json();
      if(data.version!==1||!data.items?.length||!data.status||!Number.isFinite(Date.parse(data.updated)))throw Error('invalid feed');
      data.items=data.items.filter(r=>kinds.includes(r.kind)&&validLink(r.url)&&r.title&&r.date);
      for(const row of data.items)row.text=searchable(row);
      if(!data.items.length)throw Error('No valid rows');
      const same=snapshot?.updated===data.updated;
      snapshot=data;
      $('digestBody').hidden=false;
      status();
      render(same);
    }catch{
      $('feedWarn').hidden=false;
      if(!snapshot)$('asof').textContent='暂时无法读取本期资讯';
      $('feedWarn').textContent=snapshot?'无法获取最新一期，当前仍显示上次加载的数据。':'加载失败。请检查网络，或切换到信息导航查看来源。';
      $('retry').hidden=false;
    }finally{loading=false;}
  }
  $('hasExcerpt').onchange=$('period').onchange=$('layout').onchange=$('findNews').oninput=()=>render();
  $('mobileIndustry').onchange=e=>chooseTopic(e.target.value);
  $('showStatus').onclick=()=>$('statusBox').showModal();
  $('dismiss').onclick=()=>$('statusBox').close();
  $('more').onclick=()=>{count+=size;render(true);};
  $('retry').onclick=load;
  load();
  setInterval(()=>{if(!document.hidden&&!$('briefing').hidden)load();},15*60*1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('briefing').hidden)load();});
})();
