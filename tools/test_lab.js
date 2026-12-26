'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'../lab');
require('../lab/engine.js');
const engine=globalThis.LabEngine;
const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name+'.json'),'utf8'));
const index=read('data/index'),universe=read('universe');
const groups=Object.assign({},...index.sectors.map((sector,i)=>{
  const data=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,'data/bars'+i+'.bin'))));
  assert.deepEqual(Object.keys(data).sort(),universe[sector].slice().sort());
  return data;
}));
const stories=['fed','oil','context'].flatMap(read),db=engine.prepare(index,groups,stories);
assert.equal(db.stocks.length,60);
assert.deepEqual(Object.keys(universe),index.sectors);
const bars=Object.values(groups).flat();
assert.equal(bars.filter(r=>r[0]>='2021-01-01').length,86924);
assert.equal(bars.filter(r=>r[6]).length,328);
assert.equal(db.papers.length,123);
assert.equal(new Set(db.papers.map(e=>e.id)).size,123);
for(const e of db.papers){
  assert.ok(e.url.startsWith('https://') && e.title && e.source);
  assert.ok(db.days[e.anchor-1]<=e.date && db.days[e.anchor]>e.date);
  if(e.group==='context')assert.equal(e.signal,0);
}
const supply=db.papers.find(e=>e.id==='oil-2025-05-03');
assert.equal(db.days[supply.anchor],'2025-05-06');
assert.equal(engine.news(supply,'油气与油服'),-1);
assert.equal(engine.news(supply,'航空运输'),1);
assert.equal(engine.news(supply,'传媒与广电'),0);
assert.throws(()=>engine.run(db,0));
for(const [n,total,events,...hits] of [
  [1,1523,62,736,777,681,748,736],
  [5,1477,61,704,716,760,706,756],
  [20,1165,50,527,544,582,573,585]
]){
  const all=engine.run(db,n),s=engine.summarize(all),prev=new Map();
  assert.equal(s.count,total);
  assert.equal(s.events,events);
  assert.deepEqual(engine.methods.map(k=>s.values[k].hits),hits);
  for(const r of all.filter(r=>!r.reason)){
    const series=groups[r.code];
    assert.ok(!prev.has(r.code)||prev.get(r.code)<=r.baseDay);
    prev.set(r.code,r.end);
    assert.equal(r.j,r.i+n);
    assert.ok(series.slice(r.i-19,r.j+1).every(row=>!row[6]));
    // Recompute using just the 20 available closes, without loading future candles.
    const first=engine.forecast(series.slice(r.i-19,r.i+1),19,r.signal);
    for(const k of engine.methods)assert.equal(r[k],first[k]);
  }
  if(n===5){
    const eq=engine.summarize(all,true);
    assert.equal((eq.values.combo.rate*100).toFixed(1),'46.1');
    assert.equal((eq.values.news.rate*100).toFixed(1),'46.6');
    assert.deepEqual([s.changed,s.improved,s.worsened,s.flat],[201,94,106,15]);
    assert.equal(engine.summarize(all.filter(r=>r.e.date>='2024')).count,635);
    assert.equal(engine.summarize(all.filter(r=>r.e.group==='oil')).count,448);
    const rolling=engine.continuous(db,5);
    assert.deepEqual([rolling.length,rolling.filter(r=>r.hit).length],[7280,3495]);
    assert.equal(engine.summarize([]).values.combo.rate,null);
    const gaps=engine.sensitivity(all);
    assert.equal(gaps.length,61);
    assert.deepEqual([gaps[0],gaps.at(-1)].map(g=>g.gap.toFixed(2)),['-1.41','1.13']);
    assert.deepEqual(engine.sensitivity(all.filter(r=>r.e.id===supply.id)),[]);
  }
  console.log(n+'d',total,'scores from',events,'events',hits);
}
