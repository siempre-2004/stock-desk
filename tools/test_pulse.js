// Run offline with node tools/test_pulse.js. The rolling feed is not a fixture.
'use strict';
const assert=require('node:assert/strict');
require('../pulse/rules.js');
require('../pulse/study.js');
const {world,analyze,forStock,picks}=globalThis.PulseRules;
const {cases,findSeries,replay,move}=globalThis.EventStudy;
const samples=require('../learn/history.json').map(s=>({
  code:s.symbol.slice(2),rows:s.rows,fixed:true
}));

const story=(title,extra={})=>({
  kind:'world',title,date:'2025-05-03',source:'测试',url:'https://example.org/read',...extra
});
const oil=story('國際油價收市個別發展');
const conflict=story('中东冲突各方商议停火');
const feed={items:[
  oil,conflict,story('布伦特原油报价',{date:'2025-05-02'}),
  story('日本央行公布利率决定',{date:'2025-05-04'}),
  story('美国对巴西商品加征关税'),story('文化交流活动'),
  story('航油价格',{kind:'news'}),story('原油报价',{url:'javascript:void(0)'})
]};
const rows=world(feed);
assert.equal(rows.length,6);
assert.equal(rows[0].region,'亚太');
assert.deepEqual(picks(rows,2).map(x=>x.theme),['利率与资金','原油与航油']);
assert.equal(picks(rows,20).length,4);  // One item per topic, skip unknown topics.
assert.equal(analyze(story('本次会议纪要',{source:'欧洲央行'})).region,'欧洲');
assert.equal(analyze(story('美国对巴西商品加征关税')).region,'跨地区');
assert.equal(analyze(story('月度统计',{summary:'crude oil production'})).theme,'原油与航油');
assert.equal(analyze(story('日本利率决定',{summary:'原油价格也有变化'})).theme,'利率与资金');
assert.equal(analyze(story('文化交流活动')).effect,'');
assert.deepEqual(forStock(feed,'000665'),[]);
assert.deepEqual(forStock(feed,'toString'),[]);
for(const code of ['601857','601111']){
  const matched=forStock(feed,code);
  assert.deepEqual(matched.map(x=>x.date),['2025-05-03','2025-05-02']);
  assert.equal(matched[0].effect,analyze(oil).exposure[code]);
  assert.ok(matched[0].check && matched[0].refs.length);
}
assert.notEqual(forStock(feed,'601857')[0].effect,forStock(feed,'601111')[0].effect);
assert.deepEqual(analyze(conflict).exposure,{});
assert.deepEqual(analyze(story('欧盟关税调查')).exposure,{});
assert.deepEqual(Object.keys(analyze(story('欧盟对纯电动汽车征收关税')).exposure),['002594']);
assert.deepEqual(analyze(story('核电站增加装机容量')).exposure,{});
assert.deepEqual(Object.keys(analyze(story('欧盟天然气库存')).exposure),['601857']);
assert.deepEqual(Object.keys(analyze(story('HBM 产业交流')).exposure),['688981']);
console.log('World topics, region selection, sources and issuer boundaries passed');

// Spot checks from the unadjusted course archive. Prices in fen. On 3 May,
// the market was closed. A quote on 6 May must never be used as the baseline.
const anchors=[
  ['june','601857','2025-04-30',[799,796,814,830]],
  ['june','601111','2025-04-30',[707,745,753,796]],
  ['may','601857','2025-04-03',[814,734,756,810]],
  ['may','601111','2025-04-03',[720,692,733,734]],
  ['hubei','000665','2026-11-13',[458,474,351,351]],
  ['tv','000665','2025-04-22',[464,465,448,480]],
  ['ev','002594','2024-10-30',[30555,29319,30036,28100]],
  ['fed','600519','2024-09-19',[126100,126392,152900,155220]],
  ['fed','002594','2024-09-19',[25536,25610,26961,30368]],
  ['fed','000665','2024-09-19',[345,359,384,394]]
];
for(const [id,code,base,closes] of anchors){
  const item=cases.find(e=>e.id===id);
  assert.ok(item.codes.includes(code));
  const result=findSeries(samples,code,item.date);
  assert.equal(result.base[0],base);
  assert.equal(result.points.length,21);
  assert.deepEqual([0,1,5,20].map(i=>result.points[i].close),closes);
  assert.equal(result.points[0].change,0);
  if(id==='june'){
    assert.equal(result.points[1].date,'2025-05-06');
    assert.equal(result.points[5].date,'2025-05-12');
    assert.equal(result.points[20].date,'2025-06-03');
    assert.equal(result.points[5].change.toFixed(2),code==='601857'?'1.88':'6.51');
  }
}
assert.equal(move(734,814).toFixed(2),'-9.83');
const code='000665';
const bar=(date,close)=>[date,close,close,close,close,1000];
const archive={code,fixed:true,rows:[bar('2025-04-30',101),bar('2025-05-06',100)]};
const recent={code,rows:[bar('2025-05-09',99),bar('2025-05-12',98)]};
const groups=[archive,recent];
assert.equal(findSeries(groups,code,'2025-04-29'),null);
assert.equal(findSeries(groups,code,'2025-05-07'),null); // Gap between two collections.
assert.equal(findSeries(groups,code,'2025-07-15'),null); // Stale quote.
assert.equal(findSeries(groups,code,'2025-05-03').points.length,2);
assert.equal(findSeries(groups,code,'2025-05-06').points.length,1);
assert.equal(findSeries(groups,code,'2025-05-13').points.length,1);
assert.equal(findSeries(groups,'000001','2025-05-12'),null);
console.log('Six events, ten company samples, holidays and incomplete windows passed');

// A break below the old range on day 1 cannot create a concurrent signal.
// A new signal at day 5 is eligible. A flat fifth close counts as a miss.
const dates=samples[0].rows;
const bars=after=>[...Array(20).fill(100),...after].map((p,i)=>bar(dates[i][0],p));
assert.deepEqual(replay(bars([]),code),[]);
assert.deepEqual(replay(bars([100,100,100]),code),[]);
const rising=bars([101,99,98,97,96,95,95,95,95,95,95]);
rising[0][2]=140; // A wick is not a closing high.
const triggered=replay(rising,code);
assert.deepEqual(triggered.map(r=>[r.date,r.rule,r.direction,r.level,r.base,r.hit]),[
  [dates[20][0],'high20','up',100,101,false],
  [dates[25][0],'low20','down',96,95,false]
]);
assert.deepEqual(Object.keys(triggered[1].results),['1','5']);
assert.equal(replay(bars([90,92,95,91,90,89]),code)[0].hit,true);
assert.equal(replay(bars([101,102,100,99,98,103]),code)[0].hit,true);
const pending=replay(rising.slice(0,25),code)[0];
assert.equal(pending.hit,null);
assert.deepEqual(pending.results,{1:{date:dates[21][0],close:99}});
// Recompute every prefix. Publishing another bar may fill a horizon but
// cannot change which signals had fired or their original reference levels.
const identity=({code,date,base,level,rule,direction})=>({code,date,base,level,rule,direction});
for(const s of samples){
  const full=replay(s.rows,s.code);
  for(let n=21;n<=s.rows.length;n++){
    const partial=replay(s.rows.slice(0,n),s.code);
    const last=s.rows[n-1][0];
    assert.deepEqual(partial.map(identity),full.filter(r=>r.date<=last).map(identity));
    for(const signal of partial.slice(-5)){
      const at=s.rows.findIndex(r=>r[0]===signal.date);
      for(const j of [1,5,20]){
        const r=at+j<n?s.rows[at+j]:null;
        assert.deepEqual(signal.results[j],r?{date:r[0],close:r[4]}:undefined);
      }
      assert.equal(signal.hit===null,at+5>=n);
    }
  }
}
console.log('Signal timing, five-session overlap, pending scores and prefix invariance passed');

const medical=analyze(story('世卫组织审议新疆三例中东呼吸综合征病例'));
assert.equal(medical.region,'亚太');
assert.equal(medical.effect,'');
assert.equal(analyze(story('伊朗文物展览')).effect,'');
assert.equal(analyze(story('电动汽车新车注册量')).theme,'汽车与电池');
assert.deepEqual(Object.keys(analyze(story('欧盟对電動車加征关税')).exposure),['002594']);
assert.deepEqual(Object.keys(analyze(story('天然氣價格')).exposure),['601857']);
assert.deepEqual(analyze(story('印尼盾和离岸人民币双边货币交易框架')).exposure,{});
