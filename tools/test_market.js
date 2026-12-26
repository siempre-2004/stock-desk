'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {gunzipSync} = require('node:zlib');
const {join} = require('node:path');
require('../market/core.js');
const K=globalThis.DeskMarket;
const decode=name=>JSON.parse(gunzipSync(readFileSync(join(__dirname,'../market',name+'.bin'))));
const seed=decode('seed'),db=K.build(seed);
assert.equal(db.day,'2026-12-25');
assert.deepEqual([db.all.length,db.groups.length,db.traded.length,db.up,db.down,db.amount],
                 [5584,128,5576,734,4787,1234568092452]);
assert.equal(db.traded.length-db.up-db.down,55);
assert.deepEqual(db.all.filter(r=>!r.traded).map(r=>r.code).sort(),Object.keys(seed.missing).sort());
assert.throws(()=>K.build({...seed,groups:{a:['000665'],b:['000665']}}));
for(const r of db.all){
  assert.equal(r.trace.length,20);
  if(!r.traded){
    assert.equal(r.day,null);assert.equal(r.week,null);
    assert.deepEqual(K.hits(r,{below:100}),[]);
    assert.equal(K.screen(r,{}),false);
  }
}
assert.equal(K.change([3,4,null,5],2),null);
assert.equal(K.change([1,2],2),null);
assert.equal(K.change([1,2],1),100);
assert.equal(K.board('920047'),'北交所');
const h=db.byCode.get('000665');
assert.equal(h.close,3.07);
assert.equal(K.hits(h,{below:3.07,move:3.76,above:4}).length,2);
assert.equal(K.screen(h,{maxPE:100}),false);
assert.equal(K.screen(h,{minROE:0}),false);
assert.equal(K.screen(h,{maxCap:50,minDay:-4,board:'深市主板'}),true);
assert.equal(K.screen(h,{maxCap:30}),false);
assert.equal(K.screen({...h,flow:10000},{minFlow:1}),true);
assert.equal(K.screen({...h,flow:9999},{minFlow:1}),false);
for (const weight of ['cap','amount']){
  for(const [w,height] of [[320,450],[780,530]]){
    const nodes=K.tiles(db.groups,weight,w,height);
    assert.equal(nodes.length,128);
    const total=db.groups.reduce((s,r)=>s+r[weight],0);
    for(const tile of nodes){
      assert.ok(tile.x>=0&&tile.y>=0&&tile.w>0&&tile.h>0);
      assert.ok(tile.x+tile.w<=w+1e-6&&tile.y+tile.h<=height+1e-6);
      assert.ok(Math.abs(tile.w*tile.h/(w*height)-tile.item[weight]/total)<1e-6);
    }
  }
}
let total=0;
for(let y=2016;y<=2025;y++){
  const data=decode(y),entries=Object.entries(data);
  assert.ok(entries.length>4500&&entries.length<=db.all.length);
  for(const [code,row] of entries)assert.ok(db.byCode.has(code)&&row.length===9&&row.every(v=>v===null||Number.isFinite(v)));
  if(y===2025){
    assert.equal(entries.length,5583);
    assert.deepEqual(data['000665'],[151796,-109494,5968,-28.41,65.12,-4.58,-8.38,950775,619109]);
  }
  total+=entries.length;
}
assert.equal(total,53428);
console.log('Market, screener, alerts, treemap and '+total+' annual records passed.');
