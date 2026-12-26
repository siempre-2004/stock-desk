/* Public calendars checked on 2026-12-26. Dates below are the source's LOCAL dates.
   Do not add a release from a historical average or assign a time to an undated notice. */
((root)=>{
'use strict';
const cn='Asia/Shanghai',us='America/New_York',eu='Europe/Berlin';
const providers={
 nbs:['国家统计局','https://www.stats.gov.cn/xw/tjxw/tzgg/202512/t20251224_1962137.html',cn,'北京'],
 bls:['美国劳工统计局','https://www.bls.gov/schedule/2027/',us,'纽约'],
 eia:['美国能源信息署','https://www.eia.gov/petroleum/supply/weekly/schedule.php',us,'纽约'],
 fed:['美联储','https://www.federalreserve.gov/newsevents/pressreleases/monetary20261112a.htm',us,'纽约','https://www.federalreserve.gov/newsevents/pressreleases/monetary20250905a.htm'],
 ecb:['欧洲央行','https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html',eu,'法兰克福','https://www.ecb.europa.eu/press/pr/date/2022/html/ecb.pr220627~73acedf868.en.html'],
 opec:['OPEC','https://www.opec.org/pr-detail/628-29-november-2026.html',null,'']
};
const types={
 profit:['中国工业企业效益','中国','生产','nbs','2026 年前 11 个月，哪些行业的利润变化最大？','把行业利润和营收放在一起看。若收入增长、利润却下降，先找成本和单价的变化，再查公司自己的季报。','chips'],
 pmi:['中国采购经理指数','中国','生产','nbs','制造业新订单与生产是否同步？','先比较本月与上月的方向，再看新订单、库存和生产的差距。行业调查无法替代一家公司的订单。','shipping'],
 jobs:['美国非农就业报告','美国','就业','bls','新增就业和失业率说了同一件事吗？','先找非农就业人数和上月修订值，再读失业率与时薪。对照美元和美债收益率，检查市场对利率的预期有没有改变。','rates'],
 cpi:['美国消费者价格指数','美国','物价','bls','主要变化来自能源，还是更广泛的商品和服务？','把同比与环比分开，再看剔除食品和能源后的核心指标。油价的变化可能只解释其中一部分。','rates'],
 ppi:['美国生产者价格指数','美国','物价','bls','价格压力集中在哪些环节？','先核对最终需求中的商品与服务分项。美国生产者价格和国内公司的采购成本之间，还隔着合同、汇率和运费。','shipping'],
 crude:['美国原油库存周报','美国','能源','eia','商业原油库存变化来自需求还是供给？','把不含战略储备的原油库存、净进口和炼厂加工量放在一起看。库存下降也可能源于进口减少，先别急着判断需求。','oil'],
 fed:['美联储利率决议','美国','利率','fed','利率决定和之前的市场预期差多少？','读声明时先找目标利率区间，再对比上次措辞。观察美元和债券收益率，区分市场已消化的消息和意外变化。','rates'],
 ecb:['欧洲央行利率决议','欧洲','利率','ecb','欧元变动会怎样影响出口订单？','先查存款机制利率和通胀判断。再看出口公司的欧洲销售占比、结算币种与汇率套保，避免把欧元涨跌直接当成企业盈亏。','shipping'],
 opec:['OPEC+ 部长级会议','国际','能源','opec','是否有新的产量安排？','核对生效月份、实际产量和执行情况。会议安排可能提前，公告日期与原油交付日期也可能不同。','oil']
};
const pad=n=>String(n).padStart(2,'0');
const formatters=new Map();
function local(ms,zone=cn){
 if(!formatters.has(zone))formatters.set(zone,new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit'}));
 const v=Object.fromEntries(formatters.get(zone).formatToParts(ms).map(({type,value})=>[type,value]));
 return [v.year+'-'+v.month+'-'+v.day,v.hour+':'+v.minute];
}
// Resolve regional wall clock times through IANA zones. No scheduled release is during a DST transition.
function epoch(day,time,zone){
 const parsed=Date.parse(day+'T'+time+':00Z');
 let stamp=parsed;
 for(let i=0;i<3;i++){
  const [d,t]=local(stamp,zone);
  if(day===d&&time===t)return stamp;
  stamp+=parsed-Date.parse(d+'T'+t+':00Z');
 }
 throw Error('Unresolvable calendar time');
}
const events=[];
function add(key,day,clock,period=''){
 const [title,region,topic,source,ask,guide,caseId]=types[key];
 const [agency,url,zone,city,timing]=providers[source];
 const allDay=!clock;
 const at=epoch(day,clock||'00:00',zone||cn);
 const [date,time]=local(at);
 const until=at+(allDay?86400000:60000);
 events.push({id:key+'-'+day,key,day,clock,at,date,time:allDay?'待定':time,allDay,until,title,region,topic,agency,url,city,timing,period,ask,guide,caseId});
}
add('profit','2026-12-27','09:30','2026 年 1–11 月');
add('pmi','2026-12-31','09:30','2026 年 12 月');
const series={
 jobs:[8,5,5,2,7,4,2,6,3,8,5,3],
 cpi:[13,11,10,13,12,10,14,11,14,14,10,10],
 ppi:[14,12,12,14,13,11,15,10,10,15,12,15]
};
for(const [key,days] of Object.entries(series)){
 days.forEach((d,i)=>add(key,'2027-'+pad(i+1)+'-'+pad(d),'08:30',(i?'2027 年 '+i:'2026 年 12')+' 月'));
}
// Under the revised schedule, Oct 26–27 is strategy-only. No policy decision is scheduled then.
for(const d of ['01-27','03-17','04-28','06-09','07-28','09-15','11-17'])add('fed','2027-'+d,'14:00','暂定议程');
for(const d of ['02-04','03-18','04-29','06-10','07-22','09-09','10-28','12-16'])add('ecb','2027-'+d,'14:15','货币政策会议');
add('opec','2027-06-06',null,'第 43 次会议');
// EIA publishes a Wednesday rule with holiday overrides. Stop at the last listed exception.
const shifted=['01-21','02-18','06-03','07-08','09-09','10-14'].map(d=>'2027-'+d);
const iso=ms=>new Date(ms).toISOString().slice(0,10);
for(let wed=Date.UTC(2026,11,30);wed<=Date.UTC(2027,9,13);wed+=7*86400000){
 const thurs=iso(wed+86400000),delay=shifted.includes(thurs);
 add('crude',delay?thurs:iso(wed),delay?'12:00':'10:30','截至 '+iso(wed-5*86400000)+' 当周');
}
events.sort((a,b)=>a.at-b.at);
function filter({region='',topic='',month='',when='next'}={},now=Date.now()){
 return events.filter(e=>(!region||region===e.region)&&(!topic||topic===e.topic)&&(!month||e.date.startsWith(month))&&(when==='all'||(when==='next'?e.until>now:e.until<=now)));
}
function ics(rows,now=Date.now()){
 const dt=ms=>new Date(ms).toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
 const escape=s=>s.replace(/([\\,;])/g,'\\$1').replace(/\r?\n/g,'\\n');
 const utf8=new TextEncoder();
 const fold=s=>{
  let segment='',result='';
  for(const c of s){
   if(utf8.encode(segment+c).length>(result?74:75)){result+=segment+'\r\n ';segment='';}
   segment+=c;
  }
  return result+segment;
 };
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Stock Desk//Macro schedule//ZH','CALSCALE:GREGORIAN'];
 for(const e of rows){
  lines.push('BEGIN:VEVENT','UID:'+e.id+'@siempre-2004.github.io','DTSTAMP:'+dt(now),e.allDay?'DTSTART;VALUE=DATE:'+e.date.replace(/-/g,''):'DTSTART:'+dt(e.at),
   'SUMMARY:'+escape(e.title+(e.allDay?'（时间待定）':'')),
   'DESCRIPTION:'+escape([e.agency,e.period,'计划可能调整，请核对发布机构公告。',e.url].join('\n')),'URL:'+e.url,'TRANSP:TRANSPARENT','END:VEVENT');
 }
 return [...lines,'END:VCALENDAR',''].map(fold).join('\r\n');
}
root.DeskCalendar={events,local,ics,filter,providers};
})(globalThis);
