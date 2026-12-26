/* Industry ranking. Only published, dated stories count. No quote data or user preferences. */
(() => {
  'use strict';
  const {node,icon,sheet}=window.Desk;
  const panel=sheet('heatSheet','行业热点');
  const {body,dialog}=panel;
  const labels={all:'全部',news:'财经',notice:'公告',policy:'政策',world:'海外'};
  const channels=Object.keys(labels).slice(1);
  const day=new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Shanghai'});
  const short=d=>d.slice(5).replace('-','/');
  let source,days=3,channel='all',expanded;
  const counts=()=>({all:0,news:0,notice:0,policy:0,world:0});
  const add=(bucket,row)=>{bucket.all++;bucket[row.kind]++;};
  const breakdown=qty=>channels.filter(k=>qty[k]).map(k=>labels[k]+' '+qty[k]+' 条').join('，');

  const controls=node('div','heat-controls');
  const dates=node('div','heat-dates');
  const range=node('span','heat-range');
  const caption=node('p','heat-caption','按本站收录的去重资讯条数排名，与成交量和涨跌无关。');
  const key=node('div','heat-key');
  const summary=node('p','heat-summary');
  summary.id='heatSummary';
  summary.setAttribute('role','status');
  const list=node('ol','heat-list');
  list.setAttribute('aria-label','行业资讯数量排行');
  const updated=node('p','heat-note');
  const empty=node('div','heat-empty');
  const entry=node('div','heat-entry');
  const info=node('details','heat-info');
  info.append(node('summary','','统计口径'),node('p','','按北京时间的自然日统计，新闻按发布日期，公告按披露日期。同一链接或同一标题只计一次，报道同一事件的不同文章可能分别计入。行业由本站自动归类，宏观市场与综合不参与排名。同数并列。'));
  controls.append(dates,range);
  entry.append(controls,key,caption,summary);
  body.before(entry);
  body.append(list,empty,updated,info);
  dates.setAttribute('role','group');
  dates.setAttribute('aria-label','时间范围');
  for(const n of [1,3,7]){
    const tab=node('button','',n===1?'今天':'近 '+n+' 天');
    tab.dataset.days=n;
    tab.onclick=()=>{if(days!==n){days=n;render();}};
    dates.append(tab);
  }
  key.setAttribute('role','group');
  key.setAttribute('aria-label','按资讯类别排名');
  for(const type of Object.keys(labels)){
    const b=node('button','heat-key-item');
    b.dataset.kind=type;
    b.append(node('span','',labels[type]),node('strong'));
    b.onclick=()=>{channel=channel===type?'all':type;render();};
    key.append(b);
  }

  function collect(start,end){
    const links=new Set(),titles=new Set(),totals=counts(),industries=new Map();
    const rows=(source?.items||[]).filter(r=>r&&channels.includes(r.kind)&&r.date>=start&&r.date<=end&&r.title&&r.url&&
      r.sector&&!['综合','宏观市场'].includes(r.sector));
    rows.sort((a,b)=>b.date.localeCompare(a.date)||(b.score||0)-(a.score||0));
    for(const row of rows){
      const url=row.url.split('#')[0],title=row.title.normalize('NFKC').toLowerCase().replace(/\s+/gu,'');
      if(!url||!title||links.has(url)||titles.has(title))continue;
      links.add(url);titles.add(title);
      add(totals,row);
      if(channel!=='all'&&channel!==row.kind)continue;
      if(!industries.has(row.sector))industries.set(row.sector,{name:row.sector,rows:[],qty:counts()});
      const group=industries.get(row.sector);
      group.rows.push(row);add(group.qty,row);
    }
    const ranking=[...industries.values()].sort((a,b)=>b.qty.all-a.qty.all||a.name.localeCompare(b.name,'zh'));
    return {ranking,totals};
  }

  function recent(group){
    const items=node('div','heat-stories');
    items.append(node('p','heat-legend',breakdown(group.qty)));
    for(const row of group.rows.slice(0,3)){
      const article=node('article');
      const headline=node('button','heat-title',row.title);
      headline.onclick=()=>{panel.close();source.onStory(row);};
      const meta=node('div','heat-meta');
      meta.append(node('span','',short(row.date)+' · '+row.source+' · '+labels[row.kind]));
      // Only an issuer's own disclosure has a firm attribution.
      if(row.kind==='notice'&&row.company&&/^\d{6}$/.test(row.code)){
        const link=node('a','',row.company);
        link.href='./stock/#'+row.code;
        link.setAttribute('aria-label','查看'+row.company+' '+row.code+' 个股详情');
        link.insertAdjacentHTML('beforeend',icon('next'));
        meta.append(link);
      }
      article.append(headline,meta);items.append(article);
    }
    const more=node('button','heat-all','查看'+group.name+(channel==='all'?'全部资讯':labels[channel]+'资讯'));
    more.insertAdjacentHTML('beforeend',icon('arrow'));
    more.onclick=()=>{panel.close();source.onSector(group.name,days,channel);};
    items.append(more);
    return items;
  }
  function sector(group,index,rank,maximum){
    const item=node('li'),toggle=node('button','heat-toggle');
    const chart=node('span','heat-track');
    chart.setAttribute('aria-hidden','true');
    const bar=node('span','heat-bar');
    bar.style.width=100*group.qty.all/maximum+'%';
    for(const k of channels)if(group.qty[k]){
      const section=node('span');
      section.dataset.kind=k;
      section.style.flexGrow=group.qty[k];
      bar.append(section);
    }
    chart.append(bar);
    toggle.dataset.rank=rank;
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-label','第 '+rank+' 名，'+group.name+'，共 '+group.qty.all+' 条。'+breakdown(group.qty));
    toggle.append(node('span','heat-rank',String(rank).padStart(2,'0')),node('span','heat-industry',group.name),chart,node('strong','',group.qty.all));
    toggle.insertAdjacentHTML('beforeend',icon('down'));
    const articles=node('div');
    articles.id='heatRecent'+index;
    articles.hidden=true;
    toggle.setAttribute('aria-controls',articles.id);
    function show(open){
      articles.hidden=!open;
      toggle.setAttribute('aria-expanded',String(open));
      if(open&&!articles.childElementCount)articles.append(recent(group));
      if(open)expanded=show;
      else expanded=null;
    }
    toggle.onclick=()=>{
      if(expanded===show){show(false);return;}
      expanded?.(false);
      show(true);
      // Keep the selected row visible even if a long expanded section above just closed.
      const scroller=dialog.scrollHeight>dialog.clientHeight?dialog:body;
      const scroll=scroller.getBoundingClientRect();
      const top=scroller===body?scroll.top:dialog.querySelector('.sheet-head').getBoundingClientRect().bottom;
      const bounds=toggle.getBoundingClientRect();
      if(bounds.top<top||item.getBoundingClientRect().bottom>scroll.bottom)
        scroller.scrollTop+=bounds.top-top;
    };
    item.append(toggle,articles);
    return item;
  }

  function render(){
    const now=Date.now(),end=day.format(now),start=day.format(now-(days-1)*86400000);
    const {ranking,totals}=collect(start,end);
    range.textContent=days===1?short(end):short(start)+' – '+short(end);
    for(const tab of dates.children)tab.setAttribute('aria-pressed',String(+tab.dataset.days===days));
    for(const entry of key.children){
      const type=entry.dataset.kind;
      entry.setAttribute('aria-pressed',String(type===channel));
      entry.setAttribute('aria-label',labels[type]+' '+totals[type]+' 条');
      entry.querySelector('strong').textContent=totals[type];
    }
    summary.textContent=(days===1?'今天':'近 '+days+' 天')+'，'+labels[channel]+' '+totals[channel]+' 条，覆盖 '+ranking.length+' 个行业';
    expanded=null;
    list.replaceChildren();
    let rank;
    ranking.forEach((g,i)=>{
      if(!i||g.qty.all!==ranking[i-1].qty.all)rank=i+1;
      list.append(sector(g,i,rank,ranking[0].qty.all));
    });
    empty.replaceChildren();
    empty.hidden=ranking.length>0;
    if(!ranking.length){
      empty.append(node('p','',!source?'正在读取资讯…':'这段时间未收录匹配的行业资讯'));
      if(source&&(channel!=='all'||days<7)){
        const again=node('button','','查看近 7 天全部类别');
        again.onclick=()=>{days=7;channel='all';render();dates.lastElementChild.focus({preventScroll:true});};
        empty.append(again);
      }
    }
    updated.hidden=!source?.updated;
    updated.textContent=source?.updated?'资讯更新于 '+source.updated.slice(0,16).replace('T',' ')+' · 北京时间':'';
    info.open=false;body.scrollTop=dialog.scrollTop=0;
  }
  window.updateHeat=data=>{source=data;if(dialog.open)render();};
  window.openHeat=()=>{if(!dialog.open){render();panel.open();}};
})();
