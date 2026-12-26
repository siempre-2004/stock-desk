// Browser-only backups. Import only known app data. Never copy browser permissions, tokens or settings from unrelated sites.
((root)=>{
 'use strict';
 const keys={watch:'stockdesk.feed.follow.v1',prefs:'stockdesk.market.v1',folder:'stockdesk.v1.folder',single:'stockdesk.sim.v1',multi:'stockdesk.book.v1'};
 const plain=x=>!!x&&Object.getPrototypeOf(x)===Object.prototype;
 const ok=v=>{if(!v)throw Error('备份包含不支持的内容，请使用「设备与备份」导出的文件。');};
 const str=(x,n)=>typeof x==='string'&&x.length<=n;
 const code=k=>typeof k==='string'&&/^\d{6}$/.test(k);
 function check(x,allowed){ok(plain(x)&&Object.keys(x).every(k=>allowed.includes(k)));}
 const array=(a,n)=>{ok(Array.isArray(a)&&a.length<=n);return a;};
 const blank=()=>({watch:[],prefs:{tags:{},rules:{},scans:[]},folder:{format:'stockdesk.folder.1',items:[]},single:[],multi:[]});
 function read(store){
   const data=blank(),raw={};
   for(const [k,key] of Object.entries(keys)){
     raw[k]=store.getItem(key);
     if(raw[k]!=null)data[k]=JSON.parse(raw[k]);
   }
   return {raw,data};
 }
 function verify(data){
   check(data,Object.keys(keys));
   for(const s of array(data.watch,40))ok(str(s,80)&&s.trim());
   const p=data.prefs;check(p,['tags','rules','scans']);ok(plain(p.tags)&&plain(p.rules));
   for(const [k,v] of Object.entries(p.tags))ok(code(k)&&str(v,12));
   for(const [k,r] of Object.entries(p.rules)){
     ok(code(k));check(r,['above','below','move']);
     ok(Object.values(r).every(q=>Number.isFinite(q)&&q>=0)&&(!r.above||!r.below||r.above>r.below));
   }
   const limits=root.DeskMarket.limits.map(r=>r[0]);
   for(const rule of array(p.scans,1000)){
     check(rule,['name','order','sortDesc','scan']);ok(str(rule.name,24)&&rule.name.trim()&&typeof rule.sortDesc==='boolean');
     ok(['amount','cap','day','week','close','pe','roe','growth','debt','flow'].includes(rule.order));
     check(rule.scan,[...limits,'board','sector','normal']);
     for (const [key,value] of Object.entries(rule.scan)){
       if(key==='normal')ok(typeof value==='boolean');
       else if(limits.includes(key))ok((str(value,50)||typeof value==='number')&&Number.isFinite(+value));
       else ok(str(value,64));
     }
   }
   const folder=data.folder;check(folder,['format','items']);ok(folder.format==='stockdesk.folder.1');
   for(const item of array(folder.items,10000)){
     check(item,['title','note','url']);
     ok(str(item.title,120)&&item.title.trim()&&str(item.note,2000)&&str(item.url,4096)&&(item.url||item.note.trim()));
     if(item.url){const u=new URL(item.url);ok(/^https?:\/\//i.test(item.url)&&!u.username&&!u.password&&u.href.length<=4096);}
   }
   for(const k of ['single','multi']){
     const multi=k==='multi';
     for(const s of array(data[k],1000)){
       check(s,[multi?'codes':'code','id','actions','date','term','capital']);
       ok(Number.isSafeInteger(s.id)&&s.id>0&&str(s.date,10)&&root.StockSim.TERMS.includes(s.term)&&root.StockSim.CAPITAL.includes(s.capital));
       ok(multi?array(s.codes,3).length===3&&s.codes.every(code):code(s.code));
       for(const a of array(s.actions,s.term)){
         check(a,multi?['orders','reason','note']:['side','pct','reason','note']);
         ok(str(a.note,180)&&root.StockSim.MOTIVES.includes(a.reason));
         if(multi)ok(array(a.orders,3).length===3&&a.orders.every(n=>root.Portfolio.orders.has(n))&&root.Portfolio.budget(a.orders)<=12);
         else ok(['buy','sell','wait'].includes(a.side)&&root.StockSim.PERCENT.includes(a.pct));
       }
     }
   }
   return data;
 }
 function merge(a,b){
   verify(a);verify(b);
   const d=blank(),local=a.prefs,other=b.prefs;
   const unique=(arr,key)=>{const seen=new Set();return arr.filter(x=>{const n=key(x);if(seen.has(n))return false;seen.add(n);return true;});};
   d.watch=unique([...a.watch,...b.watch],s=>s.toLowerCase());
   if(d.watch.length>40)throw Error('合并后超过 40 项关注。请先精简关注列表，再试一次。');
   d.prefs={tags:{...other.tags,...local.tags},rules:{...other.rules,...local.rules},scans:unique([...local.scans,...other.scans],s=>s.name)};
   d.folder.items=unique([...a.folder.items,...b.folder.items],r=>JSON.stringify([r.title,r.url,r.note]));
   for(const k of ['single','multi']){
     d[k]=a[k].map(s=>({...s}));
     for(const v of b[k]){
       const same=g=>g.id===v.id;
       const old=d[k].find(same);
       if(!old)d[k].push(v);
       else if(JSON.stringify(old)!==JSON.stringify(v))throw Error('存在同一场练习的不同进度。为保护两份日记，本次暂不合并。');
     }
   }
   return verify(d);
 }
 function commit(store,raw,data){
   verify(data);
   const names=Object.keys(keys);
   if(names.some(k=>store.getItem(keys[k])!==raw[k]))throw Error('本机记录已变化，请重新载入备份。');
   const done=[];
   try{
     for(const k of names){
       const next=JSON.stringify(data[k]);if(next===raw[k])continue;
       store.setItem(keys[k],next);done.push(k);
     }
   }catch{
     for(const k of done.reverse()){if(raw[k]==null)store.removeItem(keys[k]);else store.setItem(keys[k],raw[k]);}
     throw Error('无法写入，已撤销本次导入。请检查浏览器存储空间。');
   }
 }
 const encoder=new TextEncoder();
 async function derive(pass,salt){
   if(!str(pass,256)||pass.length<8)throw Error('请填写至少 8 个字符的备份密码。');
   const base=await crypto.subtle.importKey('raw',encoder.encode(pass),'PBKDF2',false,['deriveKey']);
   return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 }
 const magic=encoder.encode('StockDesk-v1\n');
 async function seal(data,pass){
   const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
   const key=await derive(pass,salt);
   const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoder.encode(JSON.stringify(verify(data))));
   return new Blob([magic,salt,iv,cipher],{type:'application/octet-stream'});
 }
 async function unseal(bytes,pass){
   const v=new Uint8Array(bytes),n=magic.length;
   if(v.length>12582912||v.length<n+44||!magic.every((x,i)=>v[i]===x))throw Error('请使用 Stock Desk 导出的 .sdesk 备份。');
   const key=await derive(pass,v.slice(n,n+16));
   let text;
   try{text=await crypto.subtle.decrypt({name:'AES-GCM',iv:v.slice(n+16,n+28)},key,v.slice(n+28));}
   catch{throw Error('密码不正确或文件不完整。原有记录未修改。');}
   return verify(JSON.parse(new TextDecoder().decode(text)));
 }
 root.DeskTransfer={read,verify,merge,commit,blank,seal,unseal};
})(globalThis);
