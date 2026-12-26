// Pure computations. An event has a calendar date, not an assumed tradable timestamp.
((root)=>{
 'use strict';
 const cases=[
  {id:'june',date:'2025-05-03',title:'OPEC+ 八国计划 6 月日增产 41.1 万桶',source:'OPEC',url:'https://www.opec.org/pr-detail/563-03-may-2025.html',codes:['601857','601111'],question:'假期后第一天，两只股票一个涨、一个跌。到了第 5 天，方向还相反吗？',note:'供应计划仍可能调整。即使原油降价，航空公司的实际采购价也未必同步下降。'},
  {id:'may',date:'2025-04-03',title:'OPEC+ 八国计划 5 月日增产 41.1 万桶',source:'OPEC',url:'https://www.opec.org/pr-detail/557-03-april-2025.html',codes:['601857','601111'],question:'和下一次增产计划幅度相同，为什么两只股票这次首日都跌了？',note:'要同时看当周的大盘和贸易政策。仅凭一条增产消息解释不了两只股票的涨跌。'},
  {id:'hubei',date:'2026-11-13',title:'湖北广电放量收高，触发追高提醒',source:'历史行情',url:'https://igu888.com/hangqing/000665.html',codes:['000665'],question:'第 1 天还是红的，到了第 5 天呢？',note:'这是历史试算。11 月 13 日收盘 4.58 元，较 5 个交易日前上涨 11.98%，成交量约为前 5 日均量的 2.45 倍。下一交易日盘中一度到 5.04 元，收盘只有 4.74 元。盘中最高价和收盘价要分开看。'},
  {id:'tv',date:'2025-04-22',title:'超高清微型机顶盒千万级部署启动',source:'国家广电总局',url:'https://www.nrta.gov.cn/art/2025/4/22/art_112_70564.html',codes:['000665'],question:'全国启动部署，湖北广电拿到了多少订单？',note:'行业消息没有给出这家公司的订单金额。可以回看公司披露的合同、设备投入和付费用户变化。'},
  {id:'ev',date:'2024-10-30',title:'欧盟对中国纯电动汽车的最终反补贴税生效',source:'欧盟委员会',url:'https://trade.ec.europa.eu/access-to-markets/en/news/eu-commission-imposes-countervailing-duties-imports-battery-electric-vehicles-bevs-china',codes:['002594'],question:'这一天是生效日，市场在之前是否就已经知道了？',note:'核对公告和实施的时间差，再看比亚迪的产地、车型和出口目的地。不要把一地的税率套到全球销量上。'},
  {id:'fed',date:'2024-09-19',title:'美联储下调联邦基金利率目标区间 50 个基点',source:'美联储',url:'https://www.federalreserve.gov/newsevents/pressreleases/monetary20240918a.htm',codes:['600519','002594','000665'],question:'三只股票都经历了同一次降息，涨跌幅差多少？',note:'美国东部时间 9 月 18 日下午发布，北京时间已是 19 日凌晨。基准收盘已经包含当天反应，之后还会受国内政策等因素影响。'}
 ];
 const day=s=>Date.parse(s+'T00:00:00Z')/86400000;
 const move=(v,b)=>100*(v-b)/b;
 // Never bridge a gap between the course archive and recent daily quotes.
 function findSeries(groups,code,date){
  const choices=groups.filter(s=>s.code===code&&s.rows?.length).map(s=>{
   const i=s.rows.findLastIndex(r=>r[0]<=date);
   if(i<0||day(date)-day(s.rows[i][0])>12||date>s.rows.at(-1)[0]&&s.fixed)return null;
   const base=s.rows[i],tail=s.rows.slice(i,i+21);
   return {code,base,fixed:s.fixed,points:tail.map(r=>({date:r[0],close:r[4],change:move(r[4],base[4])}))};
  }).filter(Boolean);
  return choices.sort((a,b)=>b.base[0].localeCompare(a.base[0])||b.points.length-a.points.length)[0]||null;
 }
 // A historical control sample, computed separately from published observations.
 function replay(rows,code){
  const signals=[];
  for(let i=20;i<rows.length;i++){
   const prev=rows.slice(i-20,i).map(r=>r[4]),base=rows[i][4];
   const up=base>Math.max(...prev);
   if(!up&&base>=Math.min(...prev))continue;
   const results={};
   for(const j of [1,5,20])if(rows[i+j])results[j]={date:rows[i+j][0],close:rows[i+j][4]};
   const hit=results[5]?(up?results[5].close>base:results[5].close<base):null;
   signals.push({code,date:rows[i][0],base,level:up?Math.max(...prev):Math.min(...prev),direction:up?'up':'down',rule:up?'high20':'low20',results,hit});
   i+=4;
  }
  return signals;
 }
 root.EventStudy={cases,findSeries,replay,move};
})(globalThis);
