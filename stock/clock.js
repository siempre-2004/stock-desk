// Dates in the feed are Shanghai calendar dates. A notice's printed filing date
// and Eastmoney's page publication time are separate pieces of evidence.
((target)=>{
 'use strict';
 const valid=day=>typeof day==='string'&&/^\d{4}-\d\d-\d\d$/.test(day)&&
   Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day;
 const next=day=>new Date(Date.parse(day)+86400000).toISOString().slice(0,10);
 const clock=s=>typeof s==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s);
 function publication(r){
  // Only the collector's trailing metadata is recognized. Never extract a
  // trading time from article prose, URLs or arbitrary dates inside a title.
  if(r.kind!=='notice'||r.source!=='东方财富')return null;
  const m=/(?:沪市|深市|北交所) (\d{6}) · [^·\n]+ · 页面发布于 (\d\d-\d\d) (\d\d:\d\d)$/.exec(r.summary||'');
  if(!m||m[1]!==r.code||!clock(m[3]))return null;
  const y=+r.date.slice(0,4);
  const day=[y,y-1,y+1].map(year=>year+'-'+m[2]).find(d=>valid(d)&&Math.abs(Date.parse(d)-Date.parse(r.date))<=7*86400000);
  return day?{day,time:m[3]}:null;
 }
 function classify(r,days){
  if(!valid(r.date))return null;
  const published=publication(r);
  const eligible=published&&published.time<'15:00'?published.day:next(published?.day||r.date);
  const available=eligible>r.date?eligible:r.date;
  // Never pile old disclosures onto the first bar of an unrelated sample.
  const bar=available>=days[0]?days.find(d=>d>=available):undefined;
  return {...r,published,available,bar};
 }
 function limit(now=new Date()){
  const local=new Date(+now+8*3600000);
  if(local.getUTCHours()<15)local.setUTCDate(local.getUTCDate()-1);
  return local.toISOString().slice(0,10);
 }
 function visible(r,day){return !day||!!r.available&&r.available<=day;}
 // Historical case index mirrored from learn/replay.js. Use the filing date
 // only. The original documents do not establish an intraday posting time.
 const lessons=[
  ['2021-10-27','1211385014','第三季度报告','前三季度营收同比下降 7.02%，归母净亏损约 1.97 亿元。'],
  ['2022-01-11','1212134827','股票交易异常波动','1 月 7 日、10 日收盘涨幅偏离值累计达到 20% 以上。'],
  ['2022-01-21','1212227702','股票交易异常波动','1 月 19、20 日收盘涨幅偏离值累计达到 20% 以上。'],
  ['2022-01-26','1212275886','股票交易异常波动','1 月 21、24、25 日收盘跌幅偏离值累计超过 20%。'],
  ['2022-01-29','1212307536','年度业绩预告','公司预计 2021 年归母净亏损 3.5 亿至 4.5 亿元。'],
  ['2022-04-26','1213103822','年度报告','2021 年归母净亏损约 4.46 亿元。'],
  ['2024-10-29','1221540571','第三季度报告','2024 年前三季度归母净亏损约 3.50 亿元。'],
  ['2025-01-21','1222379697','年度业绩预告','预计 2024 年归母净亏损 6.57 亿至 7.47 亿元。'],
  ['2025-03-11','1222758156','股票交易异常波动','3 月 7 日和 10 日收盘涨幅偏离值累计达到 20% 以上。'],
  ['2025-03-13','1222777928','股票交易再次异常波动','3 月 11、12 日收盘涨幅偏离值累计达到 20% 以上。公司披露近期经营情况及环境未发生重大变化。'],
  ['2025-10-21','1224720827','第三季度报告','前三季度营收同比下降 13.27%，归母净亏损约 3.88 亿元。'],
  ['2025-11-18','1224811502','实控人拟变更','公司于 17 日收到通知，18 日披露拟变更实际控制人。'],
  ['2026-01-07','1224921937','实控人变更','相关股权划转已签约并完成工商变更，公司控股股东不变，实际控制人变更。'],
  ['2026-01-24','1224947059','年度业绩预告','预计 2025 年归母净亏损 8.965 亿至 11.465 亿元。'],
  ['2026-04-24','1225170435','年度报告摘要','2025 年归母净亏损约 10.95 亿元。'],
  ['2026-10-29','1225633025','第三季度报告','前三季度营收同比下降 7.92%，归母净亏损约 3.85 亿元。'],
  ['2026-11-20','1225679943','股票交易异常波动','11 月 17 至 19 日收盘跌幅偏离值累计 20.32%。']
 ];
 function archive(code,first,existing){
  if(code!=='000665'||!first)return [];
  const listed=new Set(existing.filter(v=>v.kind==='notice').map(v=>v.date));
  return lessons.filter(([day])=>day>=first&&!listed.has(day)).map(([date,id,caption,excerpt])=>({
   code,kind:'notice',source:'巨潮资讯网',date,title:'湖北广电 · '+caption,
   summary:'学堂选录 · '+excerpt,url:'https://static.cninfo.com.cn/finalpage/'+date+'/'+id+'.PDF'
  }));
 }
 target.StockClock={valid,classify,limit,visible,archive};
})(globalThis);
