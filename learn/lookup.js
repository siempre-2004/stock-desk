'use strict';
function oldStockLookup(panel,toggle,samples){
  panel.innerHTML=`<div class="rp-head"><h3>凭代码或几个字找回股票名</h3><button id="ls-close">清空并关闭</button></div>
    <p>在原开户券商的历史成交或交割单里找「证券代码」。只复制这一列，保留开头的 0。也可以单独搜简称的一部分。<b>请勿粘贴账号、密码、金额或完整交割单。</b></p>
    <div class="ls-query"><textarea id="ls-query" rows="2" maxlength="4000" aria-label="证券代码或名称片段" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="例如 600529、002003，或输入 药玻"></textarea><button class="hs-primary" id="ls-run">本地查找</button></div>
    <div aria-live="polite"><p id="ls-summary"></p><div id="ls-list"></div></div>
    <small id="ls-info"></small>
    <small>数据来自 <a href="https://www.cninfo.com.cn/new/data/szse_stock.json" target="_blank" rel="noopener noreferrer">巨潮资讯代码表 ↗</a>，含历史代码和已退市记录，简称可能与成交时不同。结果仅供回忆，无法判断交易记录或上市状态。查询内容仅在本页处理，关闭即清空。</small>`;
  const $=q=>panel.querySelector(q);
  const input=$('#ls-query'),results=$('#ls-list'),report=$('#ls-summary');
  let names=null,pending=false;
  async function loadNames(){
    if(names||pending)return;
    pending=true;
    $('#ls-info').textContent='正在读取公开代码表…';
    try{
      const response=await fetch('./names.json');
      if(!response.ok)throw Error();
      const db=await response.json();
      if(typeof db['000665']!=='string')throw Error();
      names=db;
      $('#ls-info').textContent=`已载入 ${Object.keys(db).length} 个代码。带「看线」的股票有分步练习。`;
    }catch{
      $('#ls-info').textContent='代码表暂时无法载入，当前只查课程内的股票。关闭后重新打开可重试。';
    }finally{
      pending=false;
      if(report.textContent&&!panel.hidden)lookup();
    }
  }
  function change(open){
    panel.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    input.value='';results.replaceChildren();report.textContent='';
    if(open){loadNames();if(location.hash!=='#history/lookup')input.focus();}
  }
  function lookup(){
    results.replaceChildren();
    const query=input.value.normalize('NFKC').trim().toUpperCase();
    const table=names||Object.fromEntries(samples.map(s=>[s.symbol.slice(2),s.name]));
    const cells=query.split(/[\s,，、;；|]+/u).filter(Boolean).map(x=>x.replace(/^['"=]+|['"]+$/g,''));
    const matches=new Set();
    if(cells.length===1&&/^[\u3400-\u9FFFA-Z*]{1,14}$/u.test(query)){
      const term=query==='国航'?'中国国航':query;
      for(const [code,name] of Object.entries(table)){
        if(name.normalize('NFKC').toUpperCase().replaceAll(' ','').includes(term))matches.add(code);
      }
    }else{
      for(const c of cells){
        if(/^(证券代码|股票代码|代码)$/.test(c))continue;
        const code=c.match(/^(?:(?:SZ|SH|BJ)\.?)?(\d{6})(?:\.(?:SZ|SH|BJ))?$/);
        if(!code){
          report.textContent='请只输入六位证券代码，用空格、逗号或换行分开。按名字找时，每次输入一个关键词。';return;
        }
        matches.add(code[1]);
      }
    }
    const items=[...matches],known=items.filter(k=>Object.hasOwn(table,k));
    report.textContent=pending?'正在载入代码表…':items.length?
      `找到 ${known.length} 个简称${known.length<items.length?'，另有 '+(items.length-known.length)+' 个代码未收录':''}。${items.length>100?'仅展示前 100 项，请缩小范围。':''}`:'没有匹配项，试试更短的简称或六位证券代码。';
    for(const code of items.slice(0,100)){
      const row=document.createElement('div'),label=document.createElement('span');
      label.textContent=code+'　'+(table[code]||'代码表未收录');
      row.append(label);
      for(const s of samples.filter(s=>s.symbol.endsWith(code))){
        const a=document.createElement('a');
        a.href=`#history/${code}/candle/${s.anchor}`;
        a.textContent='看线 '+s.anchor.slice(0,4)+' →';
        a.onclick=()=>change(false);
        row.append(a);
      }
      results.append(row);
    }
  }
  toggle.setAttribute('aria-controls',panel.id);
  toggle.onclick=()=>change(panel.hidden);
  $('#ls-close').onclick=()=>{change(false);toggle.focus();};
  $('#ls-run').onclick=lookup;
  input.oninput=()=>{report.textContent='';results.replaceChildren();};
  panel.onkeydown=e=>{
    if(e.key==='Escape')$('#ls-close').click();
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))lookup();
  };
  window.addEventListener('pagehide',()=>change(false));
  window.addEventListener('hashchange',()=>change(false));
}
