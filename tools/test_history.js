// Run from the repository root with node tools/test_history.js
'use strict';
const assert=require('node:assert/strict');
const series=require('../learn/indicators.js');
const samples=require('../learn/history.json');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const ramp=series(Array.from({length:30},(_,i)=>[String(i),100*i,100*(i+1),100*i,100*(i+1),10000*(i+1)]));
close(ramp[19].ma20,10.5);
close(ramp[19].upper,10.5+2*Math.sqrt(33.25));
close(ramp[19].lower,10.5-2*Math.sqrt(33.25));
close(ramp[14].rsi,100);
close(ramp[8].rsv,100);
close(ramp[8].k,200/3);
close(ramp[8].d,(100+200/3)/3);
close(ramp[8].j,3*ramp[8].k-2*ramp[8].d);
close(ramp[1].dif,2/13-2/27);
close(ramp[1].dea,ramp[1].dif/5);
close(ramp[1].hist,2*(ramp[1].dif-ramp[1].dea));
close(ramp[20].top,20);
close(ramp[20].bottom,0);
close(ramp[5].base,3);
const flat=series(Array.from({length:25},(_,i)=>[String(i),100,100,100,100,50000]));
for(const field of ['rsv','rsi','k','d','j'])close(flat[24][field],50);
for(const field of ['dif','dea','hist'])close(flat[24][field],0);
for(const item of samples){
  const all=series(item.rows);
  const a=all.findIndex(r=>r.date===item.anchor);
  assert.ok(a>=20&&a+5<all.length);
  for(let i=20;i<all.length;i++){
    const c=all[i];
    assert.deepEqual(c,series(item.rows.slice(0,i+1)).at(-1));
    for(const field of ['dif','dea','hist','rsi','j','k','d','upper','lower','ma5','ma10','ma20'])assert.ok(Number.isFinite(c[field]));
  }
  console.log(item.symbol, all.length, item.anchor, 'passed');
}
const byCode=code=>{const s=samples.find(x=>x.symbol===code);return series(s.rows).find(r=>r.date===s.anchor);};
close(byCode('sh600519').c,1399);
close(byCode('sh600519').prev,1372.60);
close(byCode('sz002594').change,10);
close(byCode('sz300750').c,256);
close(byCode('sh688981').v,8536.8449);
const calculate=require('../learn/replay.js');
const names=require('../learn/names.json');
assert.equal(samples.length,15);
assert.equal(new Set(samples.map(s=>s.symbol)).size,14);
assert.equal(samples.reduce((n,s)=>n+s.rows.length,0),1921);
for(const s of samples)assert.equal(names[s.symbol.slice(2)],s.name);
const hb=samples.find(s=>s.symbol==='sz000665'&&s.anchor==='2022-01-21');
const i=hb.rows.findIndex(row=>row[0]===hb.anchor);
assert.deepEqual([0,1,5,20,60,120].map(n=>hb.rows[i+n][4]),[1120,1020,725,740,721,745]);
const cost=hb.rows[i][2],last=hb.rows[i+5][4];
assert.equal(cost,1300);
const scenario=calculate(cost,last,100,30000);
assert.equal(scenario.change,-57500);
assert.equal(scenario.net,-27500);
assert.equal(scenario.pct.toFixed(2),'-44.23');
assert.equal(scenario.recover.toFixed(2),'79.31');
assert.equal(calculate(hb.rows[i][4],last,100,30000).change,-39500);
assert.equal(calculate(1000,1000,100,0).net,0);
console.log('Verified names, historical closes, recovery and price differences');

const extended=samples.find(s=>s.symbol==='sz000665'&&s.anchor==='2025-03-13');
assert.equal(extended.rows.at(-1)[0],'2026-12-25');
assert.equal(extended.rows.at(-1)[4],307);
for(const [day,high,close5] of [
  ['2025-03-13',772,592],['2025-11-17',721,597],['2026-01-14',630,559],['2026-11-16',504,363]
]){
  const pos=extended.rows.findIndex(row=>row[0]===day);
  assert.equal(extended.rows[pos][2],high);
  assert.equal(extended.rows[pos+5][4],close5);
}
