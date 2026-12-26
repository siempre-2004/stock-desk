'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {gunzipSync}=require('node:zlib');
const {join}=require('node:path');
require('../market/core.js');
require('../scan/engine.js');
const K=globalThis.DeskMarket,S=globalThis.DeskScan;
const seed=JSON.parse(gunzipSync(readFileSync(join(__dirname,'../market/seed.bin'))));
const db=K.build(seed),{list,codes}=S.compute(db);
assert.equal(db.day,'2026-12-25');
assert.equal(db.all.length,5584);
assert.equal(list.length,5576);
assert.equal(codes.size,list.length);
for(const code of Object.keys(seed.missing))assert.ok(!codes.has(code));
assert.equal(list.filter(r=>r.full).length,5569);
assert.equal(list.filter(r=>r.week===null).length,2);
assert.equal(list.filter(r=>r.gap===null).length,30);
const tally=S.tally(list);
assert.deepEqual(tally,{all:3729,hot:153,draw:1037,drop:1330,gain:83,lead:196,lag:241,high:198,low:2721,any:5576});
for(const [key] of S.rules)assert.equal(list.filter(r=>S.matches(r,key)).length,tally[key]);
const h=codes.get('000665');
assert.equal(h.close,3.07);
assert.deepEqual(h.tags,['low']); // Window begins at the peak. No preceding rise is visible.
assert.equal(h.top,0);
assert.equal(h.surge,null);
assert.equal(h.peerCount,13);
assert.equal(h.draw.toFixed(2),'-17.03');
assert.equal(h.gap.toFixed(2),'0.34');
const bySector=new Map(db.groups.map(g=>[g.name,g.trades]));
for(const r of list){
 const peers=bySector.get(r.sector).filter(p=>p.code!==r.code);
 assert.equal(r.peerCount,peers.length);
 if(peers.length<5){
  assert.equal(r.others,null);assert.equal(r.gap,null);
  assert.ok(!r.tags.some(t=>t==='lead'||t==='lag'));
 }else{
  const mean=peers.reduce((a,p)=>a+p.day,0)/peers.length;
  assert.ok(Math.abs(r.others-mean)<1e-9);
  assert.ok(Math.abs(r.gap-(r.day-mean))<1e-9);
 }
 if(!r.full){
  assert.equal(r.peak,null);assert.equal(r.draw,null);
  assert.ok(!r.tags.some(t=>['hot','draw','high','low'].includes(t)));
 }
}
assert.equal(codes.get('688815').week,null);
assert.ok(codes.get('688815').tags.includes('gain'));
assert.ok(Number.isFinite(codes.get('920097').week)); // Only the final six closes exist.

// Prices are integers in fen, with index 14 the base for the five-session return.
const trace=overrides=>Object.assign(Array(20).fill(1000),overrides);
function quote(code,day=0,t=trace()){
 return {code,day,trace:t,traded:true,close:(t.at(-1)||1000)/100,amount:100,week:K.change(t,5)};
}
const analyze=(overrides,day=0)=>S.analyze(quote('000001',day,trace(overrides)),day,1);
assert.deepEqual(analyze({19:1080},5).tags,['hot','gain','high']);
assert.deepEqual(analyze({19:1079},4.99).tags,['high']);
assert.deepEqual(analyze({19:999},-5).tags,['drop','low']);
assert.deepEqual(analyze({},-4.99).tags,[]);
assert.deepEqual(analyze({0:1200,19:1164}).tags,['hot']); // Exactly 3% below peak.
assert.deepEqual(analyze({0:1200,19:1163}).tags,[]);
assert.deepEqual(analyze({5:1080,19:972}).tags,['draw','low']);
assert.deepEqual(analyze({5:1080,19:973}).tags,['low']);
assert.deepEqual(analyze({5:1079,19:971}).tags,['low']);
assert.deepEqual(analyze({0:1080,5:1080,19:972}).tags,['low']); // Use earliest tied peak.
assert.deepEqual(analyze({5:1060,6:900,19:950}).tags,[]); // A later low cannot justify the prior rise.
assert.deepEqual(analyze({0:1080,19:1080}).tags,['hot']); // Tied high is not a new high.
assert.deepEqual(analyze({0:950,19:950}).tags,[]);
for(const invalid of [null,0,-1,NaN,Infinity,1000.5]){
 const row=analyze({3:invalid,19:1100},5);
 assert.deepEqual(row.tags,['gain']);assert.equal(row.full,false);assert.equal(row.draw,null);
}
for(const t of [[],[1040],trace({19:1110}).slice(1)]){
 assert.deepEqual(S.analyze(quote('000002',-5,t),-5,1).tags,['drop']);
}
const group=days=>({trades:days.map((d,i)=>quote(String(100001+i),d))});
const peers=(first,rest)=>S.compute({groups:[group([first,...rest])]}).list[0];
for(const sign of [1,-1]){
 const other=Array(5).fill(-sign*1.2);
 const test=peers(sign*3.8,other);
 assert.deepEqual(test.tags,[sign>0?'lead':'lag']);
 assert.ok(Math.abs(test.gap-sign*5)<1e-9);
 assert.deepEqual(peers(sign*3.79,other).tags,[]);
 assert.equal(peers(sign*3.8,other.slice(1)).gap,null);
}
const broken=group([10,5,5,5,5,5,null,undefined,NaN,Infinity,70,70,70,70,70]);
broken.trades[7].day=undefined;
[null,0,-10,NaN,Infinity].forEach((v,i)=>{broken.trades[10+i].close=v;});
const clean=S.compute({groups:[broken]});
assert.equal(clean.list.length,6);
assert.equal(clean.codes.size,6);
assert.equal(clean.list[0].others,5);
assert.deepEqual(clean.list[0].tags,['gain','lead']);
assert.equal(S.tally(clean.list).all,6); // Overlapping labels count only once.
assert.equal(S.compute({groups:[group([])]}).list.length,0);
assert.equal(S.tally([]).all,0);

// Missing metrics always sort after known ones. Break ties by turnover and then code.
const unsorted=list.map(r=>r.code);
for(const [key,code] of Object.entries({abs:'688815',day:'688815',drop:'300044',draw:'300044',week:'002101',gap:'688815',amount:'300308'})){
 const rows=S.order(list,key);
 assert.equal(rows[0].code,code);
 assert.deepEqual(list.map(r=>r.code),unsorted);
 const missing=rows.findIndex(r=>r[key]===null);
 if(missing>=0)assert.ok(rows.slice(missing).every(r=>r[key]===null));
}
const ties=[{code:'000003',amount:60},{code:'000002',amount:80},{code:'000001',amount:80}].map(r=>({...r,day:2}));
assert.deepEqual(S.order(ties,'day').map(r=>r.code),['000001','000002','000003']);
console.log('Scan OK: 5576 valid quotes, 3729 unique signals. Thresholds, peer means, incomplete records and sorting verified.');
