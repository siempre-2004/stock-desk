'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{gunzipSync}=require('node:zlib'),{join}=require('node:path');
const json=p=>JSON.parse(gunzipSync(readFileSync(join(__dirname,'..',p))));
require('../pulse/rules');require('../chains/chain');
const data=json('market/seed.bin'),meta=require('../lab/data/index.json');
const events=[...require('../lab/oil.json'),...require('../lab/fed.json'),...require('../lab/context.json')];
const prices=Object.assign({},...meta.sectors.map((_,i)=>json('lab/data/bars'+i+'.bin')));
const ids=new Set(),codes=new Set(),industries=new Set();
for(const [key,t] of Object.entries(Chains.themes)){
 const list=Chains.archive(events,key);
 assert.ok(list.some(s=>s.date===t.example));
 for(const e of list)ids.add(e.group+'-'+e.date);
 for(const [, ,groups,preferred] of t.routes){
  for(const g of groups){
   industries.add(g);assert.ok(data.groups[g]?.length);
   for(const c of Chains.stockList(data,g))codes.add(c.code);
  }
  if(preferred)assert.equal(Chains.stockList(data,groups[0],preferred)[0].code,preferred);
 }
 for(const r of t.routes.slice(0,2)){
  const a=Chains.trace(meta,prices[r[3]],t.example,5);
  assert.equal(a.values.length,6);
  assert.equal(a.base,meta.days.find(d=>d>t.example));
  assert.equal(a.end,meta.days[meta.days.indexOf(a.base)+5]);
 }
}
assert.equal(ids.size,123);assert.equal(codes.size,1901);assert.equal(industries.size,27);
assert.deepEqual(Chains.stockList(data,'航空机场','','601111').map(r=>r.name),['中国国航']);
const base='2025-05-03';
for(const [code,v] of [['601857','3.02'],['601111','1.88']]){
 const t=Chains.trace(meta,prices[code],base,5);
 assert.equal(t.base,'2025-05-06');assert.equal(t.end,'2025-05-13');assert.equal(t.pct.toFixed(2),v);
}
const bad=structuredClone(prices['601857']);
bad.find(r=>r[0]==='2025-05-08')[6]=1;
assert.equal(Chains.trace(meta,bad,base,5).error,'跨除权息');
assert.equal(Chains.trace(meta,bad.filter(r=>r[0]!=='2025-05-08'),base,5).error,'停牌或缺日线');
assert.equal(Chains.trace(meta,bad,meta.days.at(-1),5).error,'后续未满');
const notice={kind:'notice',code:'601111',date:'2026-10-16',title:'运营数据',url:'https://example.com/notice'};
const feed={items:[notice,{...notice,kind:'world',title:'国际油价变动'}],companyItems:[notice,{...notice,url:'javascript:void(0)'}]};
assert.deepEqual(Chains.notices(feed,'601111'),[notice]);
assert.deepEqual(Chains.notices(feed,'601857'),[]);
assert.equal(Chains.news(feed,'oil').length,1);
assert.equal(Chains.news(feed,'trade').length,0);
console.log('6 topics, 27 industries, 1,901 names, 123 historical events, matching, exclusions and paired returns verified.');
