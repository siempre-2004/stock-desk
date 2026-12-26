'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {gunzipSync}=require('node:zlib');
const {join}=require('node:path');
require('../lab/engine.js');
require('../lab/chase.js');
require('../radar/neighbors.js');
require('../models/validation.js');
const meta=require('../lab/data/index.json');
const bars=Object.assign({},...meta.sectors.map((_,i)=>JSON.parse(gunzipSync(readFileSync(join(__dirname,'../lab/data/bars'+i+'.bin'))))));
const {byCode,records,valid}=Radar.study(LabEngine.prepare(meta,bars,[]));
const t=ModelCheck.run(records);
assert.equal(t.valid.length,468);
assert.equal(t.total.hits,127);
assert.equal(new Set(t.valid.map(r=>r.code)).size,60);
assert.deepEqual(ModelCheck.ids.map(k=>t.total.model[k].loss.toFixed(4)),['0.2037','0.2038','0.2130','0.2073','0.2083']);
const reference=new Map(valid.map(r=>[r.code+r.date,r]));
for(const [year,n,hits,winner] of [[2024,172,33,'logit'],[2025,134,36,'base'],[2026,162,58,'base']]){
 const fit=t.fits[year], a=t.annual[year];
 assert.equal(a.n,n);
 assert.equal(a.hits,hits);
 assert.equal(fit.winner,winner);
 assert.equal(fit.training.n,records.filter(r=>r.factors&&r.end<year+'-01-01').length);
 for(const row of t.valid.filter(x=>x.year===year)){
  const ref=reference.get(row.code+row.date);
  assert.equal(row.base,ref.base);
  assert.equal(row.near,ref.model);
  assert.equal(row.y,ref.y);
  assert.equal(row.policy,row[winner]);
  for(const id of ModelCheck.ids)assert.ok(0<=row[id]&&row[id]<=1);
 }
 // Inverting every still-unknown outcome must not change estimates or the frozen choice.
 const revised=ModelCheck.run(records.map(r=>r.end>=year+'-01-01'?{...r,first:r.first?null:1}:r),year);
 assert.equal(revised.fits[year].winner,winner);
 const forecast=rows=>rows.filter(r=>r.year===year).map(r=>ModelCheck.ids.map(id=>r[id]));
 assert.deepEqual(forecast(t.valid),forecast(revised.valid));
}
const h=byCode.get('000665')[0],march=byCode.get('000665').find(r=>r.date==='2025-03-13');
assert.equal(h.date,'2026-11-13');
assert.equal(t.fits[2026].predict(h).near,0.40);
assert.equal(t.fits[2026].predict(h).logit.toFixed(4),'0.3212');
assert.equal(t.fits[2025].predict(march).near,0.45);
assert.equal(t.fits[2025].predict(march).logit.toFixed(4),'0.8531');
assert.ok(march.extra&&!t.valid.some(r=>r.code===march.code&&r.date===march.date));
assert.equal(ModelCheck.before([...records,march],2026).length,t.fits[2026].training.n);
assert.throws(()=>t.fits[2025].predict(h),/不匹配/);
assert.throws(()=>ModelCheck.trainFor([],2026),/不足/);
console.log('Models OK: 60 stocks, 468 out-of-year observations, 127 events. Forecasts unaffected by future label changes.');
