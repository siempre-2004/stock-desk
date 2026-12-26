(()=>{
 'use strict';
 const $=id=>document.getElementById(id),A=DeskAlerts,T=DeskTransfer;
 const node=(tag,text,cls='')=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
 const pair=(name,value,tag='div')=>{const r=node(tag,'','pair');r.append(node('b',name),node('span',value));return r;};
 let market,custom=[],pending;
 const note=(id,message)=>{$(id).textContent=message;};
 const stats=d=>[['关注项目',d.watch.length,'../market/#watch'],['已设分组',new Set(Object.values(d.prefs.tags).filter(Boolean)).size,'../market/#watch'],['筛选方案',d.prefs.scans.length,'../market/#screen'],['资料与笔记',d.folder.items.length,'../#myFolder'],['个股日记',d.single.length,'../sim/'],['组合日记',d.multi.length,'../book/']];
 function inventory(){
   try{
    const curr=T.verify(T.read(localStorage).data);
    $('inventory').replaceChildren(...stats(curr).map(([label,n,url])=>{
     const a=node('a','','pair');a.href=url;a.append(node('div',label),node('b',n+'　›'));return a;
    }));
   }catch{note('inventory','无法读取全部本机记录，请检查存储设置。');}
 }
 async function reload(){
   try{
    const data=await fetch('../data/feed.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>({}));
    marketNews=data.items||[];market=await readMarket(data);render();
   }catch{note('summary','行情暂时无法读取，仍可以备份。');note('preview','请联网后刷新。');}
 }
 function render(){
   if(!market)return;
   const list=A.rows(market),hits=list.filter(r=>r.hits.length),watch=list.filter(r=>r.count);
   note('summary',market.day+' 收盘　'+(list.length?watch.length+' 只已设条件，'+hits.length+' 只满足。':'还没有自选股，可先在自选页添加。'));
   const events=new Set((marketNews||[]).filter(r=>r.kind==='notice').map(r=>r.code));
   $('rows').replaceChildren(...list.slice().sort((a,b)=>b.hits.length-a.hits.length).map(r=>{
    const a=node('a','');a.href='../stock/#'+r.code;
    const extra=r.hits.length?r.hits.join('、'):!r.traded?'暂无有效报价':r.count?'条件未触发':'尚未设置条件';
    a.append(pair(r.name+'　'+(r.close?.toFixed(2)||'—'),r.traded?(r.day>0?'+':'')+r.day.toFixed(2)+'%　›':'—'),
      node('small',extra+(events.has(r.code)?' · 速览有公告':''),r.hits.length?'hit':''));return a;
   }));
   custom=list.map(r=>r.code).slice(0,8);
   const codes=custom.length?custom:['000665','601857','601111'];
   note('date',market.day+' 收盘');note('previewInfo',custom.length?'按自选顺序展示。中号最多 3 只，大号最多 8 只。':'预览使用三只示例股，添加自选后可生成自己的版本。');
   $('preview').replaceChildren(...codes.slice(0,3).map(c=>{
     const q=market.quotes[c],row=pair(market.names[c],q?(q[1]>0?'+':'')+q[1].toFixed(2)+'%':'—');
     row.lastChild.className=q&&q[1]>0?'gain':q&&q[1]<0?'loss':'';
     row.firstChild.after(node('i',q?(q[0]/100).toFixed(2):'—'));return row;
   }));
   A.notify(market,list);
 }
 let marketNews=[];
 function permission(){
   const possible='Notification' in window&&'serviceWorker' in navigator&&(location.protocol==='https:'||isSecureContext);
   $('enable').disabled=!possible||Notification.permission==='denied';
   note('enable',A.enabled()?'关闭':$('enable').disabled?'当前不可用':'开启');
   note('explain',!possible?'可直接查看页面提醒。iPhone 可先添加到主屏幕后再试。':Notification.permission==='denied'?'系统未授权。仍可在本页查看。':A.enabled()?'已开启。':'未开启，页面提醒仍然可用。');
 }
 $('enable').onclick=async()=>{
   try{
     if(A.enabled())localStorage.removeItem(A.opt);
     else if(await Notification.requestPermission()==='granted'){
       localStorage.setItem(A.opt,'true');
       if(market)A.notify(market);
     }
     permission();
   }catch{note('explain','浏览器不支持此次授权，仍可在本页查看。');}
 };
 async function script(){
   const r=await fetch('widget.js?v=1');
   if(!r.ok)throw Error();
   let src=await r.text();
   if(!src.includes('new ListWidget()'))throw Error();
   if(custom.length)src=src.replace('["000665","601857","601111"]',JSON.stringify(custom));
   $('source').value=src;return src;
 }
 $('inspect').onclick=async()=>{
   try{await script();$('source').hidden=!$('source').hidden;note('inspect',$('source').hidden?'查看脚本':'收起脚本');}
   catch{note('copied','未能读取脚本，请联网后重试。');}
 };
 $('copy').onclick=async()=>{
   try{const t=await script();await navigator.clipboard.writeText(t);note('copied','已复制，可粘贴至 Scriptable。');}
   catch{if(!$('source').value){note('copied','请联网后再读取脚本。');return;}
    $('source').hidden=false;$('source').select();note('copied','已选中脚本，请手动复制。');}
 };
 function reset(){pending=null;$('confirm').hidden=true;note('importMsg','');}
 $('file').onchange=reset;$('unlock').oninput=reset;$('cancel').onclick=reset;
 $('export').onsubmit=async e=>{
   e.preventDefault();const btn=e.target.querySelector('button');btn.disabled=true;
   try{
     if($('pass').value!==$('repeat').value)throw Error('两次输入的密码不同。');
     const data=T.read(localStorage).data;
     const file=await T.seal(data,$('pass').value);
     const a=node('a','保存加密文件');a.href=URL.createObjectURL(file);a.download='StockDesk-'+new Date().toISOString().slice(0,10)+'.sdesk';
     $('exportMsg').replaceChildren(node('span','加密文件已生成。如果未开始下载，请点这里。 '),a);
     a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},120000);
     e.target.reset();
   }catch(err){note('exportMsg',err.message);}
   finally{btn.disabled=false;}
 };
 async function validateJournals(data){
    if(!data.single.length&&!data.multi.length)return;
    const read=window.readDeskArchive,meta=await read('../lab/data/index.json');
    const wanted=new Set([...data.single.map(s=>s.code),...data.multi.flatMap(s=>s.codes)]);
    const ids=[...new Set([...wanted].map(c=>meta.sectors.indexOf(meta.stocks[c]?.sector)))];
    if(ids.includes(-1))throw Error('日记股票不在当前历史档案内。');
    const bars=Object.assign({},...await Promise.all(ids.map(i=>read('../lab/data/bars'+i+'.bin',true))));
    for(const s of data.single)StockSim.create(bars[s.code],meta.days,s);
    for(const s of data.multi)Portfolio.replay(bars,meta.days,s);
 }
 $('import').onsubmit=async e=>{
   e.preventDefault();reset();
   const btn=e.target.querySelector('button'),file=$('file').files[0];btn.disabled=true;
   $('file').disabled=$('unlock').disabled=true;
   try{
     if(!file||file.size>12582912)throw Error('请使用 12 MB 以内的备份。');
     note('importMsg','正在验证备份和历史练习…');
     const incoming=await T.unseal(await file.arrayBuffer(),$('unlock').value);
     await validateJournals(incoming);
     const {raw,data}=T.read(localStorage),merged=T.merge(data,incoming);
     const old=stats(data);
     $('changes').replaceChildren(...stats(merged).map(([key,n],i)=>pair(key,old[i][1]+' → '+n)));
     $('confirm').hidden=false;pending={merged,raw};note('importMsg','请核对合并后的数量。');
   }catch(err){note('importMsg',err.message);}
   finally{$('unlock').value='';btn.disabled=$('file').disabled=$('unlock').disabled=false;}
 };
 $('merge').onclick=()=>{
   if(!pending)return;
   try{
     T.commit(localStorage,pending.raw,pending.merged);
     reset();$('import').reset();inventory();render();
     note('importMsg','合并完成。请重新打开其他已打开的页面。');
   }catch(err){reset();note('importMsg',err.message);}
 };
 permission();inventory();reload();
 window.addEventListener('storage',()=>{inventory();render();permission();});
 window.addEventListener('pageshow',e=>{if(e.persisted){inventory();render();permission();}});
 setInterval(()=>{if(!document.hidden)reload();},15*60*1000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){permission();reload();}});
})();
