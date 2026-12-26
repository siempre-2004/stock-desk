'use strict';
// Run with node tools/test_risk.js. Uses only the checked-in point-in-time study files.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {gunzipSync}=require('node:zlib');
const {join}=require('node:path');
require('../lab/engine.js');
require('../lab/chase.js');
require('../lab/factors.js');
const unpack=name=>JSON.parse(gunzipSync(readFileSync(join(__dirname,'../lab',name))));
const index=require('../lab/data/index.json');
const bars=Object.assign({},...index.sectors.map((_,i)=>unpack('data/bars'+i+'.bin')));
const db=LabEngine.prepare(index,bars,['fed','oil','context'].flatMap(k=>require('../lab/'+k+'.json')));
const earnings=require('../lab/earnings.json'),flows=unpack('flows.bin');
const {risks,cases,events,riskModel,byCode,f}=Factors.study(db,earnings,flows,LabEngine.run(db,5));
const later=r=>!Factors.training(r);
assert.equal(risks.length,987);
assert.equal(new Set(risks.map(r=>r.code)).size,60);
for(const stock of db.stocks){
 assert.equal(earnings[stock.code].length,25);
 let previous='';
 for(const r of risks.filter(r=>r.code===stock.code)){
  assert.ok(r.date>=previous);
  assert.equal(r.end.slice(0,4),r.date.slice(0,4));
  assert.ok(r.feature.flowEnd<r.date);
  if(r.feature.report)assert.ok(r.feature.report[1]<r.date);
  assert.equal(r.first>0,r.dip<=-10);
  previous=r.end;
 }
}
const {n,hits,final,recover}=Chase.stats(risks.filter(later));
assert.deepEqual([n,hits,final,recover],[468,127,74,13]);
assert.equal(riskModel.n,376);
const stats=Factors.riskStats(cases.filter(later),riskModel.prior);
assert.deepEqual([stats.n,stats.incidents,stats.alarms,stats.hit],[415,117,175,47]);
assert.ok(stats.brier>stats.baseline);
const test=events.filter(later);
assert.deepEqual(Factors.eventStats(test),{n:594,news:27,old:266,basic:300,full:279,up:288,down:303});
for(const [yr,tot,a,b] of [['2024',197,119,95],['2025',235,106,112],['2026',162,75,72]]){
 const s=Factors.eventStats(test.filter(r=>r.date.startsWith(yr)));
 assert.deepEqual([s.n,s.basic,s.full],[tot,a,b]);
}
const perturbed=cases.map(r=>later(r)?{...r,x:r.x.map(v=>v+5000),y:1-r.y}:r);
const other=Factors.fit(perturbed,[0,1,2,3,4,5]);
for(const key of ['means','sd','w','prior'])assert.deepEqual(other[key],riskModel[key]);
const h=byCode.get('000665'),i=h.lookup.get('2026-11-13'),point=f(h,i);
const path=Chase.path(h.rows,i);
assert.deepEqual([point.base,point.hit,point.net,point.report[1]],[458,true,9779629,'2026-10-29']);
assert.deepEqual([path.peak,path.troughDate,path.low,path.first,path.dip.toFixed(2),path.dd.toFixed(2)],
 ['2026-11-16','2026-12-07',332,3,'-27.51','-29.96']);
assert.ok(riskModel.predict(point.x)<riskModel.prior);
assert.equal(f(h,i+1).hit,false);
assert.equal(f(h,h.lookup.get('2025-03-13')).x,null);
// A report made public on the signal date and flows recorded that day must not change that signal.
const derived=Factors.inputs(db,{...earnings,'000665':[...earnings['000665'],['2026-10-31',point.date,1,2,3]]},
 {...flows,'000665':flows['000665'].map((v,j)=>j===i?[9999999,9999999]:v)});
assert.deepEqual(derived(h,i).x,point.x);
const sectors=require('../kit/sectors.json'),quotes=require('../kit/quotes.json');
assert.equal(Object.keys(sectors).length,128);
assert.equal(new Set(Object.values(sectors).flat()).size,5584);
assert.equal(Object.keys(quotes).length,5576);
console.log('Verified directory, 987 non-overlapping signals, as-of fundamentals and flows, training isolation, 594 validation rows and Hubei examples.');
