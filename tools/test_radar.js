'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {gunzipSync}=require('node:zlib');
const {join}=require('node:path');
require('../lab/engine.js');
require('../lab/chase.js');
require('../radar/neighbors.js');
const meta=require('../lab/data/index.json');
const bars=Object.assign({},...meta.sectors.map((_,i)=>JSON.parse(gunzipSync(readFileSync(join(__dirname,'../lab/data/bars'+i+'.bin'))))));
const db=LabEngine.prepare(meta,bars,['fed','oil','context'].flatMap(k=>require('../lab/'+k+'.json')));
const {records,byCode,valid}=Radar.study(db);
const h=byCode.get('000665')[0];
assert.equal(records.length,987);
assert.equal(records.filter(r=>r.factors).length,986);
assert.equal(byCode.size,60);
assert.equal(valid.length,468);
assert.equal(new Set(valid.map(r=>r.code)).size,60);
assert.equal(h.date,'2026-11-13');
assert.equal(h.low,332);
assert.equal(h.first,3);
const march=byCode.get('000665').find(r=>r.date==='2025-03-13');
assert.ok(march.extra&&!records.includes(march));
assert.equal(Radar.compare(records,march).rate.hits,9);
assert.equal(Radar.compare(records,h).rate.hits,8);
assert.equal(Radar.compare(records,h).base.n,824);
assert.equal(Radar.scores(valid).model.toFixed(4),'0.2130');
assert.equal(Radar.scores(valid).base.toFixed(4),'0.2037');
for(const [year,n,hits] of [['2024',172,33],['2025',134,36],['2026',162,58]]){
 const rows=valid.filter(r=>r.year===year),s=Radar.scores(rows);
 assert.equal(s.n,n);
 assert.equal(s.hits,hits);
 assert.ok(s.model>s.base);
 const ref=records.filter(x=>x.year<year&&x.factors);
 for(const a of rows){
  const r=records.find(x=>x.code===a.code&&x.date===a.date);
  assert.equal(a.y,Number(r.dip<=-10));
  const g=Radar.compare(records,r);
  assert.ok(g.nearest.every(c=>c.end<year+'-01-01'&&c.count>=3));
  assert.equal(g.base.n,ref.length);
  assert.equal(g.nearest.length,20);
  assert.equal(g.nearest.filter(x=>x.dip<=-10).length/20,a.model);
  const d=g.nearest.map(c=>Radar.distance(r,c));
  assert.deepEqual(d,[...d].sort((x,y)=>x-y));
 }
}
// Changing all outcomes of the target year cannot alter the neighbor paths.
const prior=Radar.compare(records,h);
const modified=records.map(r=>r.year===h.year?{...r,first:r.first?0:1}:r);
assert.deepEqual(Radar.compare(modified,{...h,first:0,low:1}),prior);
assert.deepEqual(Radar.context([{date:h.date},{date:'2026-11-12'},{date:'2026-10-30'},{date:'2026-02-02'},{date:'2026-11-14'}],h.date).map(r=>r.date),['2026-11-12','2026-10-30']);
// No observation after the baseline date can affect the comparison features.
const old=db.stocks.map(s=>({...s,rows:s.rows.filter(r=>r[0]<=h.date)}));
const sun=old.find(s=>s.code===h.code);
const asOf=Radar.features({...db,stocks:old},sun,Chase.trigger(sun.rows,h.i),new Map(db.days.map((d,i)=>[d,i])));
assert.deepEqual(asOf.factors,h.factors);
console.log('60 stocks, 468 forward evaluations, 127 dips, separate March peak, date isolation and reference baseline passed.');
