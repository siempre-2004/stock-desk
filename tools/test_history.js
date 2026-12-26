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
