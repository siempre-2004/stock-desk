'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const file=p=>fs.readFileSync(path.join(__dirname,'..',p));
const archive=p=>JSON.parse(zlib.gunzipSync(file(p+'.bin')));
require('../market/core');
require('../tear/core');
const T=globalThis.DeskTear;
const market=archive('market/seed'),db=DeskMarket.build(market),issuers=JSON.parse(file('kit/issuers.json'));
const annual=Object.fromEntries(T.years.map(y=>[y,archive('market/'+y)]));
const batch=archive('capital/seed');
const close=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,[a,b].join(' vs '));
const sample=(code)=>{
 const r=db.byCode.get(code);
 return T.compare(r,db.groups.find(g=>g.name===r.sector),market.days);
};
assert.equal(db.all.length,5584);
assert.equal(T.lookup(db.all,issuers,' HBGD ')[0].code,'000665');
assert.equal(T.lookup(db.all,issuers,'中国石油')[0].code,'601857');
assert.equal(T.lookup(db.all,issuers,'601111')[0].name,'中国国航');
assert.deepEqual(T.lookup(db.all,issuers,'999999'),[]);
const h=sample('000665');
assert.deepEqual(h.near.map(r=>r.code),['002238','920021','600831']);
assert.equal(h.nDay,13);assert.equal(h.nWeek,13);assert.equal(h.chart.n,13);
close(h.chart.own.at(-1),100*(307/370-1));
assert.equal(h.week.toFixed(2),'-5.05');
assert.equal(h.chart.index.at(-1).toFixed(2),'-12.10');
assert.equal(sample('000610').chart,undefined);
const accounts=T.accounts('000665',annual);
assert.deepEqual(accounts[0].values,[196795,159077,151796]);
assert.equal(accounts[1].change,-30031);
close(accounts[3].change,-11.97);
assert.equal(T.accounts('688759',annual)[0].change,null);
assert.equal(T.accounts('000665',{2025:annual[2025]})[0].change,null);
let companies=0;
for(const r of db.all){
 const p=sample(r.code);
 assert.ok(!p.near.some(x=>x.code===r.code));
 if(p.chart){
  companies++;
  const {days,own,index,n}=p.chart;
  assert.ok(own.every(Number.isFinite)&&own[0]===0&&days.length===own.length);
  assert.ok(days.at(-1)===market.day&&index.length===days.length);
  assert.ok(index.every(v=>n?Number.isFinite(v):v===null));
  if(n===p.nWeek&&n>0&&days.length===6)close(index.at(-1),p.week);
 }
}
const solo={traded:true,code:'000123',trace:[100,null,110,120],close:1.20};
const other={code:'000124',trace:[100,100,null,120]};
const fragment=T.compare(solo,{trades:[solo,other]},[1,2,3,4]);
assert.equal(fragment.nWeek,0);assert.equal(fragment.week,null);
assert.deepEqual(fragment.chart.days,[3,4]);assert.deepEqual(fragment.chart.index,[null,null]);
const m=T.capital('000665',batch);
assert.equal(m.margin.net,-1142411);assert.equal(m.margin.shortValue,915849);assert.equal(m.block,undefined);
let total=0;
for(const code of new Set(batch.blocks.map(b=>b[1])))total+=T.capital(code,batch).block.count;
assert.equal(total,551);
assert.equal(T.capital('999999',null).margin,undefined);
const item={kind:'notice',code:'000665',date:'2026-12-03',url:'https://example.com/a',title:'公告'};
const stories=T.stories('000665',{items:[item,{...item,code:'000066',url:'https://example.com/b'}],
 companyItems:[item,{...item,url:'javascript:alert(1)'},{...item,kind:'news',url:'https://example.com/c'}]});
assert.deepEqual(stories.notice,[item]);assert.equal(stories.news.length,1);
console.log('Company sheets: '+db.all.length+' issuers, '+companies+' charts, peer, financial, disclosure and news tests passed.');
