'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
require('../market/core.js');require('../atlas/engine.js');
const A=globalThis.DeskAtlas;
const row=(day,i)=>({day,week:day,pe:day,pb:day,close:1,traded:true,code:String(i),sector:'A',cap:1e8});
const count=d=>d.bins.map(b=>b.rows.length);
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' / '+y);
const values=[-20,-5,-4.2,-3,-1,-.99,0,.02,1,2.1,3,5,110];
const rows=values.map(row);
rows.push({...row(3),traded:false},{...row(10),close:0},row(null),row(NaN));
const b=A.breadth(rows,'day');
assert.deepEqual(count(b),[2,2,1,1,1,1,2,1,2]);
assert.deepEqual([b.up,b.down,b.flat,b.mid],[6,6,1,0]);
near(b.share,600/13);
assert.deepEqual(count(A.breadth([row((1.03-1)*100),row((1.01-1)*100),row((.95-1)*100)],'week')),[1,0,0,0,0,0,1,1,0]);
assert.equal(A.breadth([],'day').share,null);
assert.equal(A.quantile([null,NaN],.5),null);
assert.equal(A.quantile([2,6,4,8],.25),3.5);
assert.equal(A.quantile([2,6,4,8],.5),5);
const sectorRows=Array.from({length:53},(_,i)=>({...row(Math.floor(i/5)),sector:String(Math.floor(i/5))}));
const s=A.sectors(sectorRows,'day','5');
assert.equal(s.ranked.length,10);
assert.equal(s.bins.length,9);
assert.equal(s.focus.rank,5);
near(s.base,(5*45+3*10)/53);
near(s.focus.gap,5-s.base);
assert.equal(new Set(A.sectors(sectorRows.slice(0,30),'week','3').bins.map(r=>r.label)).size,6);
const caps=[0,null,1e7,3e9,1e10,3e10,1e11,2e11];
const z=A.size(caps.map((cap,i)=>({...row(i),cap})),'day');
assert.deepEqual(count(z),[1,1,1,1,2]);assert.equal(z.bins.at(-1).mid,6.5);
const ratios=[null,-100,0,9,10,20,30,50,80,120,255].map(row);
const v=A.valuation(ratios,ratios,'pe');
assert.deepEqual(count(v),[1,1,1,1,1,1,2]);
assert.equal(v.excluded,3);
assert.equal(v.mid,40);
assert.equal(A.valuation(ratios.slice(0,3),ratios,'pe').mid,null);
assert.equal(A.valuation(ratios.slice(0,3),ratios,'pe').bins[0].share,null);
const market=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../market/seed.bin'))));
const db=DeskMarket.build(market);
for(const key of ['day','week']){
 const d=A.breadth(db.all,key);
 const eligible=db.traded.filter(r=>Number.isFinite(r[key]));
 assert.equal(d.rows.length,eligible.length);
 assert.equal(d.up,eligible.filter(r=>r[key]>0).length);
 assert.equal(d.down,eligible.filter(r=>r[key]<0).length);
 assert.equal(d.bins.flatMap(b=>b.rows).length,d.rows.length);
 const sectors=A.sectors(db.all,key,'航空机场');
 assert.ok(sectors.focus);
 near(sectors.base,DeskMarket.mean(eligible.map(r=>r[key])));
 const samples=A.size(db.all,key);
 assert.equal(samples.rows.length,eligible.filter(r=>r.cap>0).length);
 for(const g of samples.bins)assert.ok(g.low<=g.mid&&g.mid<=g.high);
}
for(const key of ['pe','pb']){
 const universe=A.valuation(db.all,db.all,key);
 assert.equal(universe.rows.length,db.traded.filter(r=>r[key]>0).length);
 near(universe.bins.reduce((n,b)=>n+b.share,0),100);
 const inside=A.valuation(db.groups.find(g=>g.name==='航空机场').rows,db.all,key);
 assert.equal(inside.market,universe.mid);
 near(inside.bins.reduce((n,b)=>n+b.share,0),100);
 near(inside.bins.reduce((n,b)=>n+b.ref,0),100);
}
console.log('Atlas verified',market.day,db.all.length,'stocks',db.traded.length,'quotes, size, sectors, breadth, valuation and missing-value exclusions');

// Deep links are lossless for both Chinese sector names and the smaller valuation groups.
for(const name of ['航空机场','电视广播Ⅱ','A/B & 中','煤炭开采']){
 for(const chart of ['breadth','sectors','size','valuation']){
   for(const mode of chart==='valuation'?['pe','pb']:['day','week']){
     const state={chart,mode,industry:name,bin:chart==='sectors'?null:2};
     assert.deepEqual(A.route(A.path(state)),state);
   }
 }
}
assert.equal(A.route('').chart,'breadth');
assert.equal(A.route('#valuation').mode,'pe');
assert.equal(A.route('#sectors').mode,'day');
assert.equal(A.route('#sectors/all/week').industry,'');
assert.equal(A.route('#sectors/'+encodeURIComponent('航空机场')+'/week').industry,'航空机场');
for(const bad of ['#bad','#sectors/foo','#sectors//week','#sectors/%00/week','#sectors/%ff/day','#sectors/all/day/1','#valuation/all/pe/8','#size/all/day/0','#valuation/all/week','#size/all/pe']){
 assert.ok(A.route(bad).error,bad);
}
const otherRows=[10,0,3,6].map((d,i)=>({...row(d,i),week:i?i:null}));
otherRows.push({...row(100,4),sector:'B'},{...row(99,5),traded:false},row(null,6),{...row(99,7),close:0});
const stats=A.peers(otherRows,'day');
assert.deepEqual(stats.get('0'),{n:3,other:3,gap:7});
for(const code of ['5','6','7'])assert.ok(!stats.has(code));
assert.deepEqual(stats.get('4'),{n:0,other:null,gap:null});
assert.deepEqual(A.peers(otherRows,'week').get('1'),{n:2,other:null,gap:null});
const smallSample=A.sectors(otherRows,'day','A');
assert.equal(smallSample.focus.rank,null);
assert.equal(smallSample.focus.rows.length,4);
assert.equal(smallSample.ranked.length,0);
for(const key of ['day','week']){
 const comps=A.peers(db.all,key);
 for(const g of db.groups){
   const eligible=g.trades.filter(r=>Number.isFinite(r[key]));
   for(const r of eligible){
     const others=eligible.filter(x=>x.code!==r.code);
     const actual=comps.get(r.code);
     assert.equal(actual.n,others.length);
     if(others.length<3){assert.equal(actual.gap,null);assert.equal(actual.other,null);continue;}
     const expected=DeskMarket.mean(others.map(x=>x[key]));
     near(actual.other,expected);
     near(actual.gap,r[key]-expected);
   }
 }
}
console.log('Atlas sector routes and peer comparisons verified independently for all available day and week observations');
