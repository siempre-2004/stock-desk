'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
require('../market/core');
require('../tear/relative');
const market=JSON.parse(zlib.gunzipSync(fs.readFileSync(require('node:path').join(__dirname,'../market/seed.bin'))));
const db=DeskMarket.build(market);
const compare=DeskRelative.create(db,market.days);
const close=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,[a,b].join(' vs '));
const r=db.byCode.get('000665'),day=compare(r,1),week=compare(r,5);
assert.equal(day.others.length,13);
close(day.gaps[1],.33769230769230774);
assert.equal(week.rank,11);
close(week.market[5],-4.29837005);
close(week.gaps[5],-2.2053912620024345);
close(week.shift.delta,-2.2422175278339433);
assert.equal(week.days[week.shift.i],'2026-12-23');
assert.equal(week.days[0],'2026-12-18');
assert.equal(week.others[0].value,Math.max(...week.others.map(x=>x.value)));
assert.throws(()=>compare(r,20),RangeError);
const totals=[];
for(const n of DeskRelative.spans){
 const observed=db.traded.map(r=>n===1?r.day:DeskMarket.change(r.trace,n)).filter(Number.isFinite);
 const mean=observed.reduce((s,x)=>s+x,0)/observed.length;
 totals.push(observed.length);
 let valid=0;
 for(const row of db.all){
  const p=compare(row,n);
  assert.equal(p.total,observed.length);
  close(p.market[n],mean);
  assert.ok(p.others.every(x=>x.r.code!==row.code));
  if(!p.own){assert.ok(!p.rank&&!p.shift&&!p.gaps);continue;}
  valid++;
  assert.equal(p.own.length,n+1);
  assert.equal(p.own[0],0);
  close(p.own[n],n===1?row.day:DeskMarket.change(row.trace,n));
  if(p.peers){
   assert.ok(p.others.length>=3);
   assert.ok(p.rank>=1&&p.rank<=p.others.length+1);
   const x=p.others.reduce((s,v)=>s+v.value,0)/p.others.length;
   close(p.gaps[n],p.own[n]-x);
   close(p.gaps[n]+(p.peers[n]-p.market[n]),p.own[n]-mean);
   if(p.shift)close(Math.abs(p.shift.delta),Math.max(...p.gaps.slice(1).map((v,i)=>Math.abs(v-p.gaps[i]))));
  }else assert.equal(p.gaps,null);
 }
 assert.equal(valid,observed.length);
}
const dates=market.days.slice(-6);
const rows=['A','B','C','D','E','F'].map((code,i)=>({code,sector:'test',traded:true,trace:[100,101,100,100,100,120],close:1.2,day:i}));
rows[4].trace[2]=null;
rows[5].trace[5]=121;
const group={day:dates.at(-1),traded:rows};
const fixed=DeskRelative.create(group,dates);
const tied=fixed(rows[0],5);
assert.equal(tied.total,4);
assert.equal(tied.rank,1);
assert.equal(tied.shift,null);
close(tied.market[1],1);
assert.equal(fixed(rows[0],1).total,6);
assert.equal(fixed(rows[0],1).own[1],0);
assert.equal(fixed(rows[4],5).own,null);
assert.equal(fixed(rows[5],5).own,null);
assert.equal(DeskRelative.create({...group,traded:rows.slice(0,3)},dates)(rows[0],5).peers,null);
assert.equal(DeskRelative.create(group,dates.slice().reverse())(rows[0],5).market,null);
console.log('Same-window peer and market returns, ties, sparse cohorts and dislocations checked:',totals);
