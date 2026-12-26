// Mutating all later price and volume observations must not change the replay SVG.
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const source=name=>fs.readFileSync(path.join(__dirname,'..',name));
const lessons=require('../learn/history.json'),groups=Object.values(require('../lab/universe.json'));
const ctx={stockLessonSeries:require('../learn/indicators'),ResizeObserver:class{observe(){}}};
vm.runInNewContext(source('stock/chart.js').toString(),ctx);
const sample=lessons.find(x=>x.symbol==='sz000665'&&x.anchor==='2025-03-13');
const bars=sample.rows,cut=sample.anchor;
const altered=bars.map(a=>a[0]<=cut?a:[a[0],10000,300000,500,8000,80000000000]);
function render(rows){
 const host={clientWidth:400,clientHeight:300,dataset:{},addEventListener(){},setAttribute(){},querySelectorAll(){return [];},querySelector(){return guide;}},guide={};
 let frame;
 const chart=ctx.equityChart(host,(b,info)=>{frame={b,info};});
 chart.load(rows,[{bar:'2025-03-14',kind:'notice'}],true,cut);
 const picture=()=>host.innerHTML+guide.innerHTML;
 const frames=[];
 for(const period of ['line','week','month','day']){
  assert.ok(chart.period(period,cut));
  for(const study of ['volume','rsi','macd']){
   chart.study(study);
   assert.ok(host.dataset.through<=cut);
   assert.equal(frame.info.to,frame.b.date);
   assert.ok(!picture().includes('2025-03-14'));
   frames.push(picture());
  }
 }
 chart.span(15);
 frames.push(picture());
 chart.step(1);
 assert.equal(host.dataset.through,'2025-03-14');
 assert.ok(picture().includes('data-session="2025-03-14"'));
 const next=picture();
 chart.step(-1);
 assert.equal(picture(),frames.at(-1));
 chart.review(false);
 assert.ok(host.dataset.through>cut);
 chart.review(true);
 assert.equal(host.dataset.through,cut);
 return {frames,next};
}
const a=render(bars),b=render(altered);
assert.deepEqual(a.frames,b.frames);
assert.notEqual(a.next,b.next);
let checked=0;
for(const {symbol,rows} of lessons){
 const code=symbol.slice(2),group=groups.findIndex(g=>g.includes(code));
 const data=JSON.parse(zlib.gunzipSync(source('lab/data/bars'+group+'.bin')))[code];
 const lookup=new Map(data.map(v=>[v[0],v.slice(0,5)]));
 for(const row of rows){
  assert.deepEqual(lookup.get(row[0]),row.slice(0,5),code+' '+row[0]);
  checked++;
 }
}
console.log('Replay chart, later-price isolation and '+checked+' lesson OHLC rows verified across '+lessons.length+' cases.');
