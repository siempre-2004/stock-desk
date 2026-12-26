// Run with node tools/test_sim.js. The replay depends only on archived prices.
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {gunzipSync}=require('node:zlib');
const {readFileSync}=require('node:fs');
require('../lab/chase');
require('../sim/engine');
const S=StockSim;
const index=require('../lab/data/index.json');
const stock=Object.assign({},...index.sectors.map((_,n)=>
 JSON.parse(gunzipSync(readFileSync(join(__dirname,'../lab/data/bars'+n+'.bin'))))));
const initial={code:'000665',date:'2026-11-13',term:20,capital:100000,actions:[]};
const buy={side:'buy',pct:25,reason:'放量突破',note:'模拟测试'};
const sell={side:'sell',pct:100,reason:'控制风险',note:'退出'};
const wait={side:'wait',pct:100,reason:'看不准',note:''};
const replay=(actions,rows=stock['000665'])=>S.create(rows,index.days,{...initial,actions});
const first=replay([buy]);
assert.deepEqual([first.ledger[0].day,first.ledger[0].next,first.ledger[0].open,first.shares,first.fees],
 ['2026-11-13','2026-11-16',456,5400,1231]);
assert.equal(first.cash,10000000-5400*456-1231);
assert.equal(first.own,first.cash+5400*474);
assert.equal(first.chases,1);
assert.equal(first.curve.length,2);
assert.equal(first.drawdown,0);
const sold=replay([buy,sell]);
assert.ok(sold.ledger[1].next>'2026-11-16');
assert.equal(sold.shares,0);
assert.equal(sold.own,sold.cash);
assert.ok(sold.drawdown<0);
assert.deepEqual(replay([sell]).ledger[0].status,'无持仓');
const end=replay(Array(20).fill(wait));
assert.ok(end.done);
assert.equal(end.gain,0);
assert.equal(end.curve.at(-1).date,'2026-12-11');
assert.throws(()=>replay(Array(21).fill(wait)));
assert.throws(()=>replay([{...buy,pct:-1}]));
const held=replay([{...buy,pct:100},...Array(19).fill(wait)]);
assert.equal(held.gap,0);
assert.ok(held.curve.every(r=>r.own===r.hold));
const h=S.habits([first,held]);
assert.deepEqual([h.buys,h.n,h.chases,h.chaseN,h.chaseLower],[2,1,2,1,1]);
assert.equal(S.fee(100000),500);
assert.equal(S.fee(10000000),5000);
for(const [side,price] of [['buy',109],['sell',91]]){
 const a={cash:1e6,shares:500};
 assert.equal(S.fill('000665',a,{side,pct:100},price,100).qty,0);
 assert.deepEqual(a,{cash:1e6,shares:500});
}
assert.equal(S.fill('688981',{cash:19999,shares:0},buy,25,25).qty,0);
assert.equal(S.fill('688981',{cash:500000,shares:0},buy,500,500).qty,200);
assert.equal(S.fill('688981',{cash:0,shares:300},{...sell,pct:25},500,500).qty,-300);
const rows=stock['000665'],i=first.start;
const future=rows.map((r,k)=>k>i+1?[r[0],2000,3000,1000,2500,1]:r);
assert.deepEqual(replay([buy],future),first);
const ex=rows.map((r,j)=>j===i+10?[...r,1]:r);
assert.throws(()=>replay([buy],ex));
assert.throws(()=>replay([buy],rows.filter((_,k)=>k!==i+4)));
const stories=[{date:'2026-11-13'},{date:'2026-11-12'},{date:'2026-11-14'}];
assert.deepEqual(S.news(stories,initial.date),[{date:'2026-11-12'}]);
assert.ok(S.toCSV(initial,replay([{...buy,note:'=x,"hi"'}])).includes('"\'=x,""hi"""'));
assert.equal(Object.keys(stock).length,60);
for(const [code,rows] of Object.entries(stock)){
 const starts=S.anchors(rows,index.days,20);
 assert.ok(starts.length>0);
 const session={...initial,code,date:rows[starts.at(-1)][0],actions:Array.from({length:20},(_,j)=>[buy,sell,wait][j%3])};
 const b=S.create(rows,index.days,session);
 assert.ok(b.ledger.every(r=>r.cash>=0&&r.shares>=0&&r.shares%100===0));
 assert.ok(b.ledger.every(r=>r.own===r.cash+r.shares*r.close));
}
console.log('60 stocks verified. Next-open fills, cash, fees, rounding, blocked orders, history limits, diary, benchmark, date isolation and CSV checks passed.');
