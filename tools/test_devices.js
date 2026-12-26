// Run with Node 24. Browser notification and Scriptable APIs are simulated.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'),zlib=require('node:zlib');
const file=p=>fs.readFileSync(path.join(__dirname,'..',p));
require('../market/core');
require('../market/rotation');
require('../lab/chase');
require('../sim/engine');
require('../book/portfolio');
require('../pocket/transfer');
require('../pocket/alerts');
const m=JSON.parse(zlib.gunzipSync(file('market/seed.bin')));
const market=DeskMarket.build(m);
const outcome=DeskRotation.calculate(market,m.days);
assert.equal(outcome.n,5571);
assert.equal(outcome.sectors.length,128);
assert.equal(outcome.dates[0][1],outcome.dates[1][0]);
assert.equal(outcome.dates[1][1],outcome.dates[2][0]);
for(const s of outcome.sectors){
 assert.equal(s.rank[2],outcome.sectors.filter(a=>a.rates[2]>s.rates[2]).length+1);
 assert.equal(s.delta,s.rank[1]-s.rank[2]);
 assert.equal(s.n,s.leaders.length);
 assert.ok(Math.abs(DeskMarket.mean(s.leaders.map(a=>a.r.week))-s.rates[2])<1e-8);
}
const fake={groups:[{name:'A',rows:[{},{}],trades:[{trace:Array(16).fill(100)},{trace:[0,...Array(15).fill(10)]}]}]};
assert.equal(DeskRotation.calculate(fake,m.days).n,1);
assert.equal(DeskRotation.calculate(fake,m.days.slice(5)),null);
const items=new Map(),posts=[],store={getItem:k=>items.get(k)??null,setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)};
globalThis.localStorage=store;
globalThis.document={hidden:false};
globalThis.Notification={permission:'granted'};
const localReg={active:true,scope:'https://example.invalid/stock-desk/',showNotification:async(...args)=>posts.push(args)};
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:true,serviceWorker:{getRegistration:async()=>localReg}}});
async function alerts(){
 const A=DeskAlerts;
 const list=A.inspect(m,['000665','湖北广电','601111','000610','关键词'],{rules:{'000665':{move:3.76},'601111':{below:6.17},'000610':{below:3}}});
 assert.equal(list.length,3);
 assert.equal(list.filter(r=>r.hits.length).length,2);
 const prev=Date.now;Date.now=()=>Date.parse('2026-12-25T15:15:00+08:00');
 await A.notify(m,list);
 items.set(A.opt,'true');
 await A.notify({...m,day:'2026-12-17'},list);
 await A.notify({...m,day:'2026-12-28'},list);
 document.hidden=true;await A.notify(m,list);
 document.hidden=false;navigator.onLine=false;await A.notify(m,list);
 navigator.onLine=true;Notification.permission='denied';await A.notify(m,list);
 assert.equal(posts.length,0);
 Notification.permission='granted';
 await Promise.all([A.notify(m,list),A.notify(m,list)]);
 await A.notify(m,list);
 assert.equal(posts.length,1);
 assert.ok(posts[0][1].body.includes('2 只'));
 assert.ok(!posts[0][1].body.includes('000665')&&!posts[0][1].body.includes('湖北广电'));
 Date.now=prev;items.clear();
}
async function transfer(){
 const t=DeskTransfer,first=t.blank(),second=t.blank();
 first.watch=['湖北广电'];second.watch=['湖北广电','中国石油'];
 first.prefs.tags['000665']='原标签';second.prefs.tags['000665']='新标签';
 second.folder.items.push({title:'测试',url:'',note:'验证'});
 const encrypted=await t.seal(second,'test-example-88'),bytes=await encrypted.arrayBuffer();
 assert.ok(!Buffer.from(bytes).includes('中国石油'));
 await assert.rejects(t.unseal(bytes,'mistake-188'));
 assert.deepEqual(await t.unseal(bytes,'test-example-88'),second);
 new Uint8Array(bytes)[50]^=1;
 await assert.rejects(t.unseal(bytes,'test-example-88'));
 const x=t.merge(first,second);
 assert.equal(x.prefs.tags['000665'],'原标签');assert.equal(x.watch.length,2);
 assert.deepEqual(t.merge(x,second),x);
 const {raw}=t.read(store);
 assert.throws(()=>t.commit({...store,setItem(k,v){if(k.includes('folder'))throw Error();store.setItem(k,v);}},raw,x));
 assert.equal(items.size,0);
 t.commit(store,raw,x);
 assert.deepEqual(t.read(store).data,x);
 assert.throws(()=>t.commit(store,raw,first));
 assert.throws(()=>t.verify({...x,rejected:'unrelated'}));
 second.folder.items[0].url='file:///invalid';assert.throws(()=>t.verify(second));
}
async function widget(){
 const labels=[],urls=[];
 class Widget{
   setPadding(){} addSpacer(){} addStack(){return this;}
   addText(text){labels.push(text);return {};}
 }
 const AsyncFunction=(async()=>{}).constructor;
 const start=new AsyncFunction('ListWidget','Color','Font','args','config','Request','Script',file('pocket/widget.js').toString());
 await start(Widget,class {},{semiboldSystemFont(){}},{widgetParameter:'601111,000665'},{widgetFamily:'medium',runsInWidget:true},
  class {constructor(url){urls.push(url);} async loadJSON(){return {market:m};}},{setWidget(){},complete(){}});
 assert.deepEqual(urls,['https://siempre-2004.github.io/stock-desk/data/feed.json']);
 assert.ok(labels.includes('湖北广电')&&labels.includes('3.07')&&labels.includes('中国国航')&&!labels.includes('中国石油'));
}
(async()=>{await alerts();await transfer();await widget();console.log('Rotation, opt-in alerts, backup encryption, merge, rollback and widget data verified.');})().catch(e=>{console.error(e);process.exitCode=1;});
