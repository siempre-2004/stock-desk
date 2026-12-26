'use strict';
// Run with node tools/test_csv.js from the repository root.
const assert=require('node:assert/strict');
const parse=require('../kit/csv.js');
const samples=require('../learn/history.json');
const header='date,open,high,low,close,volume';
const date=i=>new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10);
const table=(head,make,n=21)=>[head,...Array.from({length:n},(_,i)=>make(i))].join('\r\n');
const bar=i=>date(i)+',7.000,7.72,6.770,7.54,399070400';
const input=table(header,bar);
const expected=['2024-01-01',700,772,677,754,399070400];
assert.deepEqual(parse('\uFEFF'+input+'\r\n')[0],expected);
assert.deepEqual(parse(table(header,i=>bar(20-i))),parse(input));
assert.equal(parse(input,'lots')[0][5],39907040000);
assert.equal(parse(input.replace('volume','volume(shares)'),'lots')[0][5],399070400);
assert.deepEqual(parse(table('日期\t开盘价(元)\t最高价\t最低\t收盘价\t成交量（手）',
  i=>'2024/1/'+(i+1)+'\t7\t7.72\t6.77\t7.54\t52.00'))[0],[...expected.slice(0,5),5200]);
assert.deepEqual(parse(table('交易日期,开盘,收盘,最高,最低,成交量(股),备注',
  i=>date(i)+',7.000,7.54,7.72,6.77,"399,070,400","说明,""价格"""'),'lots')[0],expected);
assert.equal(parse(table('交易日期,开盘,收盘,最高,最低,成交量',
  i=>date(i)+',7,7.54,7.72,6.77,0.01'),'lots')[0][5],1);
const pro=table('ts_code,trade_date,open,high,low,close,pre_close,change,pct_chg,vol,amount',
  i=>'000665.SZ,'+date(i).replaceAll('-','')+',7,7.72,6.77,7.54,7.02,0.52,7.41,3990704.05,123.4');
assert.equal(parse(pro)[0][5],399070405);
assert.equal(parse(input.replace('7.000','7.000000000000001'))[0][1],700);
const byName=table('证券名称,'+header,i=>'示例,'+bar(i));
assert.deepEqual(parse(byName)[0],expected);
assert.equal(parse(table(header,bar,3000)).length,3000);
assert.throws(()=>parse(table(header,bar,3001)),/第 3002 行.*最多/);
assert.throws(()=>parse(table(header,bar,20)),/至少.*21/);
assert.throws(()=>parse(''),/日线数据/);
assert.throws(()=>parse(input,'invalid'),/单位/);
assert.throws(()=>parse(input.replace('open','close')),/第 1 行.*缺少/);
assert.throws(()=>parse(input.replace('volume','volume,成交量')),/第 1 行.*重复/);
assert.throws(()=>parse(input.replace('volume','volume,证券账户')),/第 1 行.*账户/);
assert.throws(()=>parse(input.replace('volume','volume,account_id')),/第 1 行.*账户/);
assert.throws(()=>parse(input.replace('7.000','"7.000')),/第 2 行.*引号/);
assert.throws(()=>parse(input.replace('7.000','"7"1')),/第 2 行.*引号/);
assert.throws(()=>parse(input.replace('7.000','7"1')),/第 2 行.*引号/);
assert.throws(()=>parse(input.replace('7.000','7,8')),/第 2 行.*列数/);
assert.throws(()=>parse(input.replace('2024-01-01','2024-02-30')),/第 2 行.*不存在/);
assert.throws(()=>parse(input.replace('2024-01-01','INVALID')),/第 2 行.*日期格式/);
assert.throws(()=>parse(input.replace('2024-01-02','2024\/1\/1')),/第 3 行.*日期重复/);
assert.throws(()=>parse(input.replace('7.000','7.001')),/第 2 行.*精确到分/);
assert.throws(()=>parse(input.replace('7.000','7.80')),/第 2 行.*最低价/);
assert.throws(()=>parse(input.replace('6.77','7.77')),/第 2 行.*最低价/);
assert.throws(()=>parse(input.replace('399070400','0')),/第 2 行.*正整数股/);
assert.throws(()=>parse(input.replace('399070400','100.3')),/第 2 行.*正整数股/);
assert.throws(()=>parse(input.replace('7.000','=HYPERLINK("private")')),e=>!e.message.includes('private'));
assert.throws(()=>parse(pro.replace('000665.SZ','601111.SH')),/第 3 行.*多只股票/);
assert.throws(()=>parse(byName.replace('示例','另一家')),/第 3 行.*多只股票/);
assert.throws(()=>parse(pro.replace('000665.SZ','665')),/第 2 行.*六位/);
// Round-trip every historical exercise, including the longer 000665 series.
for(const sample of samples){
  const csv=[header,...sample.rows.map(([d,o,h,l,c,v])=>[d,o/100,h/100,l/100,c/100,v].join(','))].join('\n');
  assert.deepEqual(parse(csv),sample.rows);
}
console.log('CSV validation passed, including '+samples.length+' historical series.');
