// Editorial paths are questions to check. Links to an industry never assert a customer or supplier relationship.
((root)=>{
'use strict';
const themes={
 oil:{name:'原油',label:'油价变了，谁的账会变？',flow:'产量与库存 → 原油与航油报价',topic:'能源',source:'oil',example:'2025-05-03',calendar:['crude','opec'],match:/原油|油价|油價|石油|OPEC|航油|柴油|布伦特|霍尔木兹|crude oil/i,
 routes:[
 ['开采与炼化','实际售价',['炼化及贸易','油气开采Ⅱ'],'601857','中国石油既卖原油，也要采购原料。先看每桶实际卖了多少钱，再比较炼油业务的原料成本和成品油售价。','成品油提价跟不上原料涨幅，炼化利润就可能受压。','中国石油年报','https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0423/2026042301798_c.pdf#page=24'],
 ['航空运输','燃油开支',['航空机场'],'601111','中国国航买的是航油。先查实际航油采购价、加油量和结算汇率，再看燃油附加费与客座率。','即使每吨航油更便宜，增加航班也可能使总开支上升。机场与航空公司的成本结构还有区别。','国航年报','https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0424/2026042402938_c.pdf#page=30'],
 ['油田服务','钻井订单',['油服工程'],'002828','核对油企的勘探开发预算，再看服务公司的在手订单与开工率。','即使油价上涨，客户也可能暂时维持原有预算。']
 ]},
 shipping:{name:'航运',label:'商船绕行，运费由谁承担？',flow:'航道受阻 → 航程与可用运力',topic:'航运',example:'2023-12-15',calendar:['pmi'],match:/航运|航運|海运|海運|港口|海事|商船|苏伊士|红海|运费|霍尔木兹|shipping|seaborne|freight/i,
 routes:[
 ['船公司','运费与油耗',['航运港口'],'600428','核对船型与实际航线。绕行可能占用更多运力，还会增加燃油和租船成本。','内贸船可能不走这条航线，长约也可能锁定运价。','联合国贸发会议','https://unctad.org/news/high-freight-rates-strain-global-supply-chains-threaten-vulnerable-economies'],
 ['出口制造','交付与报价',['纺织制造','服装家纺','家居用品'],'603889','把客户所在地、交货日期和贸易条款放在一起，先确定谁承担海运费用。','如果买方承担运费，出口商更需要关注延期交货。'],
 ['仓储物流','库存周转',['物流'],'603066','看库存停留时间和新增仓储需求，区分运营仓库和向仓库卖设备的企业。','货物短期滞留未必带来新仓库和设备订单。']
 ]},
 rates:{name:'利率',label:'海外降息，企业借钱就便宜吗？',flow:'央行决定 → 债券利率与汇率',source:'fed',example:'2024-09-19',calendar:['fed','ecb','cpi','jobs'],match:/利率|议息|加息|降息|货币政策|通胀|通脹|美债|国债|CPI|FOMC|interest rate/i,
 routes:[
 ['航空融资','外币负债',['航空机场'],'601111','查外币借款和租赁负债，再核对利率是否浮动、何时重定价，以及同币种收入。','汇率波动可能抵消利息变化，固定利率借款也不会立刻重定价。','国航年报','https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0424/2026042402938_c.pdf#page=30'],
 ['境内融资','利息费用',['电视广播Ⅱ','基础建设','房地产开发'],'000665','以湖北广电为例，先翻年报借款附注，查币种、到期日和利率，再与国内融资条件对照。','若主要是境内人民币融资，直接套用美国利率变化可能完全不适用。','美联储说明','https://www.federalreserve.gov/econres/notes/feds-notes/international-spillovers-of-tighter-monetary-policy-20221222.html'],
 ['银行信贷','息差变化',['银行Ⅱ'],'600036','比较贷款和存款的币种结构、期限与重定价速度。','资产端和负债端可能同时变动，海外政策利率也不等于本地贷款利率。']
 ]},
 chips:{name:'芯片',label:'出口许可改变，订单会转向谁？',flow:'许可与规格 → 设备和芯片交付',topic:'半导体',example:'2024-12-02',calendar:['profit'],match:/芯片|晶片|晶圆|半导体|半導體|儲存|存储|HBM|DRAM|NAND|semiconductor|wafer/i,
 routes:[
 ['晶圆制造','产能利用',['半导体'],'688981','对照受限产品的技术规格、设备来源与获批条件，再核对晶圆出货量和产能利用率。','存储芯片的热度未必对应这家公司的工艺或订单。','中芯国际季报','https://www.smics.com/uploads/681c73d5/ER_SC.pdf#page=5'],
 ['测试设备','客户验收',['半导体','通用设备'],'300604','查客户扩产预算、设备验证与验收进度。名单包含同业和其他业务，需要先查产品用途。','客户试用一台设备，与批量采购并确认收入相隔多个步骤。'],
 ['电子材料','订单验证',['电子化学品Ⅱ','元件'],'','查材料是否通过工厂验证，再比较采购量、单价和良率。','并非所有元件和化学品都用于受影响的芯片。']
 ]},
 trade:{name:'外贸',label:'加征关税，谁来消化成本？',flow:'税则与原产地 → 到岸价格',topic:'外贸',example:'2025-05-12',calendar:['pmi','ppi'],match:/关税|關稅|贸易政策|贸易壁垒|反补贴|贸易数据|tariff|duties|export restrictions/i,
 routes:[
 ['纺织服装','订单毛利',['纺织制造','服装家纺'],'002394','查税则编码、出口市场和生产地，再看品牌商与供应商如何分摊成本。','产品获豁免或实际产地不在征税范围，结论就会不同。','世贸组织','https://www.wto.org/english/res_e/booksp_e/trade_outlook25_e.pdf#page=21'],
 ['机械出口','海外渠道',['工程机械','专用设备'],'603338','区分整机出口与海外组装，查经销库存、当地售价和零部件来源。','短期发货增加也可能是政策生效前备货。'],
 ['医疗用品','订单持续性',['医疗器械','医药商业'],'603880','查具体器械或耗材是否在清单内，核对客户、海外收入与替代来源。','只做境内分销的公司未必直接面对进口税。']
 ]},
 ev:{name:'汽车',label:'整车出口遇阻，电池会少卖吗？',flow:'市场准入 → 车型销量与装车量',topic:'汽车',example:'2024-10-29',calendar:['pmi','profit'],match:/电动汽车|电动车|電動車|汽車|新能源汽车|电池|electric vehicles?|batter(y|ies)/i,
 routes:[
 ['整车','地区销量',['乘用车','商用车'],'002594','确认政策适用的是纯电还是混动、乘用还是商用，再对照生产地和当地注册量。','一个地区的销量下降，可能被其他市场消化。'],
 ['动力电池','装车需求',['电池','能源金属'],'300750','先找车型的实际供应商，再看每辆车的电池容量、材料体系和装车量。','车辆卖得更多，若平均电池变小，总需求未必同步上升。','国际能源署','https://www.iea.org/reports/global-ev-outlook-2026/electric-vehicle-batteries'],
 ['零部件','配套份额',['汽车零部件','电机Ⅱ'],'002126','查项目定点、量产日期和单车配套金额，再看海外工厂交付。','同一车型不同版本可能用不同供应商。']
 ]}
};
const safe=s=>typeof s==='string'&&/^https?:\/\//i.test(s);
function news(feed,k){
 const theme=themes[k];return root.PulseRules.world(feed).filter(r=>theme.match.test(r.title));
}
function notices(feed,code){
 const seen=new Set();
 return [...(feed?.companyItems||[]),...(feed?.items||[])].filter(r=>r.kind==='notice'&&safe(r.url)&&r.code===code&&!seen.has(r.url)&&seen.add(r.url)).sort((a,b)=>b.date.localeCompare(a.date));
}
function stockList(market,industry,preferred,term=''){
 const ids=market?.groups?.[industry]||[];
 const s=term.toLowerCase().trim();
 return ids.map(code=>({code,name:market.names[code],quote:market.quotes[code]}))
  .filter(r=>!s||r.name.toLowerCase().includes(s)||r.code.includes(s))
  .sort((a,b)=>Number(b.code===preferred)-Number(a.code===preferred)||a.code.localeCompare(b.code));
}
function archive(events,key){
 const t=themes[key];
 return events.filter(r=>(r.group===t.source&&!!t.source||r.group==='context'&&r.topic===t.topic&&!!t.topic)&&safe(r.url))
  .sort((a,b)=>b.date.localeCompare(a.date));
}
// Use the first common trading-day close strictly after the date. Never bridge an unobserved session.
function trace(meta,rows,date,term){
 if(![1,5,20].includes(term))throw Error('invalid horizon');
 const start=meta.days.findIndex(d=>d>date);
 if(start<0||!meta.days[start+term])return {error:'后续未满'};
 const base=meta.days[start],end=meta.days[start+term];
 const i=rows?.findIndex(r=>r[0]===base);
 if(i==null||i<0||rows[i+term]?.[0]!==end)return {error:'停牌或缺日线'};
 const span=rows.slice(i,i+term+1);
 if(span.some((r,j)=>r[0]!==meta.days[start+j]||!Number.isSafeInteger(r[4])||r[4]<=0))return {error:'日线不完整'};
 if(span.some(r=>r[6]))return {error:'跨除权息'};
 const values=span.map(r=>100*(r[4]/span[0][4]-1));
 return {base,end,pct:values.at(-1),values};
}
root.Chains={themes,stockList,notices,news,trace,archive};
})(globalThis);
