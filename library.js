(() => {
  'use strict';
  const KEY='stockdesk.v1.folder', FORMAT='stockdesk.folder.1';
  const root=document.getElementById('folder');
  const controls=document.getElementById('folder-actions');
  const dialog=document.createElement('dialog');
  const toast=document.createElement('div');
  const get=selector=>root.querySelector(selector);
  const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const icon=path=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  const pencil=icon('M11 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-6 M8 16l1-4 9-9a2.1 2.1 0 0 1 3 3l-9 9z');
  const more=icon('M4 12h.01M12 12h.01M20 12h.01');
  const scan=icon('M16 16l5 5M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 0 1 15 0Z');
  const arrow=icon('M5 19 19 5M6 5h13v13');
  const notebook=icon('M5 3h14v18H5zM3 8h4M3 14h4M10 8h5M10 12h4');
  const link=icon('M9 15l6-6M7 11 5 13a4.25 4.25 0 1 0 6 6l2-2M11 7l2-2a4.25 4.25 0 1 1 6 6l-2 2');
  const bookmark=icon('M6 20V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v15l-6-4Z');
  const normalize=s=>s.normalize('NFKC').toLowerCase().trim();
  let items=[], raw, index=new Set(), failure='', kind='all', timer, importToken=0;
  const conflict='资料夹已在其他页面更改。请先复制要保留的内容，关闭后重新打开。';

  dialog.id='lib-dialog';
  dialog.setAttribute('aria-labelledby','lib-title');
  toast.id='lib-toast';
  toast.setAttribute('role','status');
  toast.hidden=true;
  document.body.append(dialog,toast);
  controls.innerHTML=`<button data-add aria-label="新建资料" title="新建资料" aria-haspopup="dialog">${pencil}</button>
    <button data-manage aria-label="资料夹选项" title="资料夹选项" aria-haspopup="dialog">${more}</button>`;
  root.innerHTML=`<div class="lib-top">
      <h2>资料夹</h2>
      <label class="lib-search">${scan}<input type="search" aria-label="搜索资料" placeholder="搜索标题、网址或笔记" autocomplete="off"></label>
    </div>
    <div class="lib-tabs" role="group" aria-label="资料类型">
      <button data-kind="all" aria-pressed="true">全部</button>
      <button data-kind="links" aria-pressed="false">链接</button>
      <button data-kind="notes" aria-pressed="false">笔记</button>
      <small aria-live="polite"></small>
    </div>
    <p class="lib-alert" role="alert"></p>
    <div class="lib-list"></div>
    <p class="lib-note">仅保存在当前浏览器。请在右上角的更多菜单中定期导出备份。</p>
    <input type="file" accept=".json,application/json" hidden>`;
  const search=get('input[type=search]');
  const fileInput=get('input[type=file]');
  const library=get('.lib-list');
  const alert=get('.lib-alert');

  function hideToast(){
    clearTimeout(timer);
    toast.hidden=true;
    toast.remove();
  }
  function notify(message){
    hideToast();
    // A native dialog paints above fixed elements in the rest of the document.
    const host=document.querySelector('dialog[open]')||document.body;
    host.append(toast);
    toast.hidden=false;
    toast.textContent=message;
    timer=setTimeout(hideToast,2300);
  }
  window.closeFolderDialog=()=>{
    ++importToken;
    if(dialog.open)dialog.close();
    hideToast();
  };

  function clean(record){
    if(!record||['title','url','note'].some(k=>typeof record[k]!=='string'))throw Error('资料格式错误。');
    const title=record.title.trim(),note=record.note.trim();
    let url=record.url.trim();
    if(!title||title.length>120)throw Error('请填写标题，最多 120 字。');
    if(!url&&!note)throw Error('网址和笔记至少填写一项。');
    if(note.length>2000)throw Error('笔记最多 2000 字。');
    if(url){
      try{
        const u=new URL(url);
        if(!/^https?:\/\//i.test(url)||u.username||u.password||u.href.length>4096)throw Error();
        url=u.href;
      }catch{throw Error('请填写以 https:// 或 http:// 开头的完整网址，不含账号密码。');}
    }
    return {title,url,note};
  }
  function validate(data){
    if(data?.format!==FORMAT||!Array.isArray(data.items))throw Error('请选择本资料夹导出的 JSON 文件。');
    return data.items.map(clean);
  }
  const encode=entries=>JSON.stringify({format:FORMAT,items:entries});
  function refresh(entries,value,error=''){
    items=entries;
    raw=value;
    failure=error;
    index=new Set(items.map(item=>item.url).filter(Boolean));
    alert.textContent=error;
    if(!root.hidden)list();
    window.dispatchEvent(new Event('savedchange'));
  }
  function read(){
    try{
      const data=localStorage.getItem(KEY);
      if(!failure&&data===raw)return;
      refresh(data===null?[]:validate(JSON.parse(data)),data);
    }catch{
      refresh([],undefined,'无法读取本机资料，已停止写入。请检查浏览器存储权限和备份文件。');
    }
  }
  function save(entries,expected){
    if(failure)throw Error(failure);
    const value=encode(entries);
    try{
      if(localStorage.getItem(KEY)!==expected)throw Error('conflict');
      localStorage.setItem(KEY,value);
    }catch(e){throw Error(e.message==='conflict'?conflict:'无法保存，请检查浏览器存储权限和剩余空间。');}
    refresh(entries,value);
  }
  window.isSaved=url=>{
    if(!url)return false;
    try{return index.has(new URL(url).href);}catch{return false;}
  };
  window.saveToFolder=record=>{
    try{
      read();
      if(failure)throw Error(failure);
      const entry=clean({url:'',note:'',...record});
      const i=entry.url?items.findIndex(v=>v.url===entry.url):-1;
      if(i!==-1){edit(items[i],i);return true;}
      save([entry,...items],raw);
      notify('已存入资料夹');
      return true;
    }catch(e){notify(e.message);return false;}
  };
  window.addEventListener('storage',e=>{
    if(e.key!==KEY&&e.key!==null)return;
    const before=raw;
    read();
    if(dialog.open&&dialog.dataset.mode!=='manage'&&raw!==before)report(failure||conflict);
  });
  window.addEventListener('pageshow',read);

  function list(){
    const terms=normalize(search.value).split(/\s+/).filter(Boolean);
    const rows=[];
    for(const [i,{title,url,note}] of items.entries()){
      if(kind==='links'&&!url||kind==='notes'&&url)continue;
      if(terms.length){
        const text=normalize([title,url,note].join(' '));
        if(!terms.every(q=>text.includes(q)))continue;
      }
      const source=url?new URL(url).hostname.replace(/^www\./,''):'笔记';
      const action=url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="打开原文" aria-label="打开原文 ${esc(title)}">${arrow}</a>`:'';
      rows.push(`<article class="lib-entry">
        <button data-edit="${i}" aria-label="查看或编辑 ${esc(title)}" aria-haspopup="dialog">
          <small>${url?link:notebook}${esc(source)}</small>
          <strong>${esc(title)}</strong>
          ${note?`<span>${esc(note)}</span>`:''}
        </button>${action}</article>`);
    }
    get('.lib-tabs small').textContent=failure?'':rows.length+' 条';
    root.querySelectorAll('[data-kind]').forEach(button=>button.setAttribute('aria-pressed',String(kind===button.dataset.kind)));
    library.innerHTML=rows.join('');
    if(rows.length||failure)return;
    const filtered=terms.length||kind!=='all';
    const title=terms.length?'没有匹配的资料':kind==='notes'?'还没有独立笔记':kind==='links'?'还没有收藏链接':'还没有收藏';
    const hint=terms.length?'换个关键词试试。':kind==='notes'?'点右上角的写作图标，记录一次复盘。':'在每日速览或信息导航中点书签，就能把资料留在这里。';
    const action=filtered?'<button data-reset>查看全部</button>':'<a href="#homePage">浏览每日速览 →</a>';
    library.innerHTML=`<div class="lib-empty">${kind==='notes'?notebook:bookmark}<h3>${title}</h3><p>${hint}</p>${action}</div>`;
  }
  function showAll(){kind='all';search.value='';list();}
  function report(message){
    const target=dialog.querySelector('[role=alert]');
    if(!target){notify(message);return;}
    target.textContent=message;
    target.scrollIntoView({block:'nearest'});
  }
  function panel(mode,title,content,label,accept){
    hideToast();
    dialog.dataset.mode=mode;
    dialog.innerHTML=`<form>
      <div class="lib-head"><button type="button" data-cancel>${label?'取消':'关闭'}</button>
        <h2 id="lib-title">${title}</h2>${label?`<button type="submit">${label}</button>`:''}
      </div>
      <div class="lib-body">${content}<p role="alert"></p></div>
    </form>`;
    const form=dialog.firstElementChild;
    form.querySelector('[data-cancel]').onclick=()=>dialog.close();
    form.onsubmit=e=>{
      e.preventDefault();
      if(!accept)return;
      try{accept(Object.fromEntries(new FormData(form)));}
      catch(error){report(error.message);}
    };
    if(!dialog.open)dialog.showModal();
    else form.querySelector('[data-cancel]').focus({preventScroll:true});
  }
  function edit(entry={},i=-1){
    const expected=raw;
    const existing=i>=0;
    panel('edit',existing?'编辑资料':'新建资料',`
      <label>标题<input name="title" maxlength="120" required placeholder="给这条资料起个名字" ${existing?'':'autofocus'} value="${esc(entry.title||'')}"></label>
      <label>网址<input type="url" name="url" maxlength="4096" autocomplete="off" placeholder="选填，粘贴原文链接" value="${esc(entry.url||'')}"></label>
      <label>笔记<textarea name="note" rows="5" maxlength="2000" placeholder="记下要点、疑问或复盘思路">${esc(entry.note||'')}</textarea></label>
      <p class="lib-note">网址和笔记至少填一项。请勿保存账号、密码或含登录凭证的链接。</p>
      ${existing?'<button type="button" data-remove>删除资料</button>':''}`,'保存',data=>{
      const next=items.slice(), row=clean(data);
      if(existing)next[i]=row;
      else next.unshift(row);
      save(next,expected);
      dialog.close();
      if(!existing)showAll();
      notify('已保存');
    });
    if(existing)dialog.querySelector('[data-remove]').onclick=()=>{
      panel('remove','删除资料',`<p>确定删除「${esc(entry.title)}」和笔记吗？删除后无法撤销。</p>`,'删除',()=>{
        save(items.filter((_,id)=>id!==i),expected);
        dialog.close();
        notify('已删除');
      });
    };
  }
  function manage(){
    panel('manage','资料夹选项',`
      <button type="button" data-backup>${icon('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5')}导出备份</button>
      <button type="button" data-restore>${icon('M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5')}导入备份</button>
      <p class="lib-note">资料保存在当前浏览器，清除网站数据后会丢失。导出的 JSON 文件包含全部链接和笔记，导入会替换现有资料。</p>
      <p class="lib-note">同域名下的其他页面也能读取这些资料，请勿填写敏感信息。</p>`);
    dialog.querySelector('[data-backup]').onclick=()=>{
      read();
      if(failure){report(failure);return;}
      const a=document.createElement('a');
      a.download='stock-desk-folder.json';
      a.href=URL.createObjectURL(new Blob([encode(items)],{type:'application/json'}));
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      dialog.close();
    };
    dialog.querySelector('[data-restore]').onclick=()=>fileInput.click();
  }
  fileInput.onchange=async()=>{
    const file=fileInput.files[0],expected=raw,token=++importToken;
    fileInput.value='';
    if(!file)return;
    try{
      if(file.size>12*1024*1024)throw Error('文件超过 12 MB，请核对备份。');
      const data=validate(JSON.parse(await file.text()));
      if(token!==importToken||!dialog.open||dialog.dataset.mode!=='manage')return;
      if(expected!==raw)throw Error(conflict);
      panel('restore','导入资料',`<p>备份的 ${data.length} 条资料将替换本机的 ${items.length} 条资料。建议先导出当前资料。</p>`,'确认替换',()=>{
        save(data,expected);
        dialog.close();showAll();notify('已导入资料');
      });
    }catch(error){if(token===importToken)report(error instanceof SyntaxError?'请选择有效的资料夹备份。':error.message);}
  };
  // An accidental swipe or backdrop tap should not discard a note in progress.
  const dirty=()=>[...dialog.querySelectorAll('input,textarea')].some(el=>el.value!==el.defaultValue);
  let outside=false,drag;
  dialog.addEventListener('close',()=>{
    ++importToken;
    drag=null;
    dialog.style.removeProperty('translate');
  });
  dialog.onpointerdown=e=>{
    outside=e.target===dialog;
    if(!e.isPrimary||e.pointerType==='mouse'||innerWidth>700||!e.target.closest('.lib-head')||e.target.closest('button'))return;
    drag={id:e.pointerId,y:e.clientY};
    dialog.setPointerCapture(e.pointerId);
  };
  dialog.onpointermove=e=>{
    if(drag?.id===e.pointerId)dialog.style.translate='0 '+Math.max(0,e.clientY-drag.y)+'px';
  };
  // Avoid a native fling swallowing the tap after a quick sheet dismissal.
  dialog.addEventListener('touchmove',e=>{
    if(drag&&e.cancelable)e.preventDefault();
  },{passive:false});
  dialog.onpointerup=dialog.onpointercancel=e=>{
    if(drag?.id!==e.pointerId)return;
    if(e.type==='pointerup'&&e.clientY-drag.y>72&&!dirty())dialog.close();
    drag=null;
    dialog.style.removeProperty('translate');
  };
  dialog.onclick=e=>{if(outside&&e.target===dialog&&!dirty())dialog.close();};
  controls.querySelector('[data-add]').onclick=()=>failure?notify(failure):edit();
  controls.querySelector('[data-manage]').onclick=manage;
  search.oninput=list;
  root.onclick=e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const t=button.dataset;
    if(t.kind){kind=t.kind;list();}
    if(t.reset!==undefined)showAll();
    if(t.edit!==undefined)edit(items[+t.edit],+t.edit);
  };
  window.openFolder=prefill=>{
    read();
    showAll();
    if(prefill&&!failure)edit(prefill);
  };
  read();
})();
