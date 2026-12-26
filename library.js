(() => {
  'use strict';
  const KEY = 'stockdesk.v1.folder';
  const root = document.getElementById('folder');
  const get = selector => root.querySelector(selector);
  const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  let items=[], raw, query='';
  const style = document.createElement('style');
  style.textContent=`
#folder {padding:28px 0 16px;color:var(--ink);font-size:14px}
#folder .lib-row,#folder .lib-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
#folder .lib-row{justify-content:space-between}
#folder h2{font-size:22px;font-weight:650}
#folder h3{font-size:16px;line-height:1.55}
#folder small,#folder .lib-note{font-size:13px;color:var(--muted);line-height:1.7}
#folder button{min-height:36px;font-weight:550;font-size:14px;color:var(--brand)}
#folder button:hover,#folder a:hover{text-decoration:underline;text-underline-offset:4px}
#folder .lib-primary{background:var(--brand);color:#fff;border-radius:10px;padding:0 16px;min-height:41px}
#folder .lib-primary:hover{filter:brightness(1.09);text-decoration:none}
#folder .lib-tools{margin:18px 0}
#folder :is(input,textarea){font:inherit;font-size:16px;min-width:0;width:100%;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--ink);padding:10px 12px;line-height:1.5;resize:vertical}
#folder input[type=search]{max-width:380px;flex:1 1 220px}
#folder .lib-list{border:1px solid var(--line);border-radius:16px;background:var(--card);padding:0 22px}
#folder .lib-entry{padding:18px 0;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 16px;align-items:start;overflow-wrap:anywhere}
#folder .lib-entry+.lib-entry{border-top:1px solid var(--line)}
#folder .lib-entry a{color:var(--brand);text-decoration:none}
#folder .lib-entry p{white-space:pre-wrap;line-height:1.75;grid-column:1/-1}
#folder .lib-entry [data-remove]{color:var(--muted)}
#folder .lib-entry [data-remove]:hover,#folder [role=alert]{color:#a5362d}
#folder [role=alert]:not(:empty){margin:12px 0;font-size:14px}
#folder .lib-empty{text-align:center;padding:54px 0;line-height:1.8}
#folder .lib-empty p{margin-top:8px}
#folder .lib-note{margin-top:14px}
#folder dialog{margin:auto;padding:24px;border:1px solid var(--line);border-radius:16px;background:var(--card);color:var(--ink);width:min(450px,94vw);max-height:90dvh;overflow:auto;box-shadow:0 20px 70px #112c2533}
#folder dialog::backdrop{background:#10241f59;backdrop-filter:blur(3px)}
#folder dialog h2{font-size:20px;margin-bottom:16px}
#folder dialog label{display:block;color:var(--muted);font-size:14px;margin:12px 0}
#folder dialog :is(input,textarea){display:block;margin-top:6px}
#folder dialog p{line-height:1.7;overflow-wrap:anywhere}
#folder dialog .lib-actions{justify-content:flex-end;margin-top:20px;gap:20px}
@media(max-width:540px){
  #folder .lib-tools{gap:4px}
  #folder input[type=search]{max-width:none;flex-basis:100%}
  #folder .lib-list{padding:0 15px}
  #folder .lib-entry{display:flex;flex-direction:column;gap:8px;padding:14px 0}
  #folder .lib-entry>*{max-width:100%}
  #folder .lib-entry .lib-actions{order:3;gap:16px;align-self:end}
  #folder dialog{padding:18px}
}`;
  document.head.append(style);
  function clean(record){
    if (!record || ['title','url','note'].some(k=>typeof record[k]!=='string')) throw Error('资料格式错误。');
    const title=record.title.trim(), note=record.note.trim();
    let url=record.url.trim();
    if(!title || title.length>120) throw Error('请输入标题，最多 120 字。');
    if(!url&&!note) throw Error('网址和笔记至少填写一项。');
    if(note.length>2000) throw Error('笔记最多 2000 字。');
    if(url){
      try{
        const u=new URL(url);
        if(!/^https?:\/\//i.test(url)||u.username||u.password||u.href.length>4096) throw Error();
        url=u.href;
      } catch{throw Error('请填写以 https:// 或 http:// 开头的完整网址，不含账号密码。');}
    }
    return {title,url,note};
  }
  function validate(data){
    if(data?.format!=='stockdesk.folder.1'||!Array.isArray(data.items)) throw Error('请选择本资料夹导出的 JSON 文件。');
    return data.items.map(clean);
  }
  function encode(entries){
    return JSON.stringify({format:'stockdesk.folder.1',items:entries});
  }
  function save(entries){
    const value=encode(entries);
    try{
      if(localStorage.getItem(KEY)!==raw) throw Error('conflict');
      localStorage.setItem(KEY,value);
    }catch(e){throw Error(e.message==='conflict'?'其他页面修改了资料夹，请刷新后重试。':'无法保存，请检查浏览器存储权限和剩余空间。');}
    raw=value;
    items=entries;
    get('dialog').close();
    get('input[type=search]').value=query='';
    get('.lib-alert').textContent='';
    list();
  }
  function list(){
    get('h2 small').textContent=items.length+' 条';
    get('.lib-list').innerHTML=items.map(({title,url,note},i)=>{
      if(query&&![title,note,url].some(x=>x.toLowerCase().includes(query))) return '';
      return `<article class="lib-entry">
        <div><h3>${url?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(title)+' ↗</a>':esc(title)}</h3>
        ${url?'<small>'+esc(new URL(url).hostname)+'</small>':''}</div>
        <div class="lib-actions"><button data-edit="${i}">编辑</button><button data-remove="${i}">删除</button></div>
        ${note?'<p>'+esc(note)+'</p>':''}
      </article>`;
    }).join('') || (query?'<div class="lib-empty">没有匹配的资料，试试其他关键词。</div>':'<div class="lib-empty"><h3>还没有收藏资料</h3><p class="lib-note">把研报、公告或文章链接存到这里，也可以单独记一段笔记。</p></div>');
  }
  function modal(title,body,action,accept){
    const dialog=get('dialog');
    dialog.innerHTML=`<form><h2 id="lib-title">${title}</h2>${body}
      <div role="alert"></div>
      <div class="lib-actions"><button type="button">取消</button><button class="lib-primary" type="submit">${action}</button></div></form>`;
    dialog.querySelector('button').onclick=()=>dialog.close();
    dialog.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      try{accept(Object.fromEntries(new FormData(e.target)));}
      catch(error){dialog.querySelector('[role=alert]').textContent=error.message;}
    };
    dialog.showModal();
  }
  function edit(entry={},i=-1){
    modal(i<0?'收藏资料':'编辑资料',`
      <label>标题（必填）<input name="title" maxlength="120" required autofocus value="${esc(entry.title||'')}"></label>
      <label>网址<input type="url" name="url" maxlength="4096" placeholder="https://" value="${esc(entry.url||'')}"></label>
      <label>笔记<textarea name="note" rows="4" maxlength="2000" placeholder="记下要点，最多 2000 字">${esc(entry.note||'')}</textarea></label>
      <small>网址和笔记至少填写一项。</small>`,'保存',data=>{
        const entries=items.slice(), row=clean(data);
        if(i<0) entries.unshift(row); else entries[i]=row;
        save(entries);
      });
  }
  function backup(){
    const a=document.createElement('a');
    a.download='stock-desk-folder.json';
    a.href=URL.createObjectURL(new Blob([encode(items)],{type:'application/json'}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  async function restore(e){
    const file=e.target.files[0];
    e.target.value='';
    if(!file) return;
    try{
      if(file.size>12*1024*1024) throw Error('文件超过 12 MB，请核对备份。');
      const data=validate(JSON.parse(await file.text()));
      modal('导入资料','<p>备份中的 '+data.length+' 条资料将替换本机的 '+items.length+' 条资料。建议先导出当前资料。</p>','确认替换',()=>save(data));
    } catch(error){get('.lib-alert').textContent=error instanceof SyntaxError?'请选择有效的资料夹备份。':error.message;}
  }
  window.openFolder=prefill=>{
    query='';
    try{
      raw=localStorage.getItem(KEY);
      items=raw===null?[]:validate(JSON.parse(raw));
    }catch{
      root.innerHTML='<p role="alert">无法读取本机资料，已停止写入。请检查浏览器存储权限或备份。</p>';
      return;
    }
    root.innerHTML=`
      <div class="lib-row"><h2>资料夹 <small></small></h2><button class="lib-primary" data-add>＋ 收藏资料</button></div>
      <div class="lib-row lib-tools">
        <input type="search" aria-label="搜索资料" placeholder="搜索标题、网址或笔记">
        <div class="lib-actions"><button data-backup>导出备份</button><button data-restore>导入备份</button><input type="file" accept=".json,application/json" hidden></div>
      </div>
      <div class="lib-alert" role="alert"></div>
      <div class="lib-list"></div>
      <p class="lib-note">资料只存在当前浏览器，清除网站数据会丢失。请定期导出备份。同域名下的其他页面也能读取这些资料，请勿填写敏感信息或保存含登录凭证的链接。</p>
      <dialog aria-labelledby="lib-title"></dialog>`;
    get('[type=search]').oninput=e=>{query=e.target.value.trim().toLowerCase();list();};
    get('[type=file]').onchange=restore;
    get('[data-add]').onclick=()=>edit();
    get('[data-backup]').onclick=backup;
    get('[data-restore]').onclick=()=>get('[type=file]').click();
    get('.lib-list').onclick=e=>{
      const btn=e.target.closest('button');
      if(!btn) return;
      const {edit:index,remove}=btn.dataset;
      if(index!==undefined) edit(items[+index],+index);
      if(remove!==undefined) modal('删除资料','<p>确定删除「'+esc(items[+remove].title)+'」及其笔记吗？</p>','确认删除',()=>save(items.filter((_,i)=>i!==+remove)));
    };
    list();
    if(prefill) edit(prefill);
  };
})();
