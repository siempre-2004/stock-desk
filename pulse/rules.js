// One set of editorial prompts for the world view and the stock page.
// Match a subject, never infer the sign, size or causality of a reported move.
((root)=>{
 'use strict';
 const names={'601857':'中国石油','601111':'中国国航','000665':'湖北广电','002594':'比亚迪','300750':'宁德时代','688981':'中芯国际','600519':'贵州茅台','000811':'冰轮环境','600529':'山东药玻','603208':'江山欧派','002003':'伟星股份','002891':'中宠股份','603338':'浙江鼎力','603069':'海汽集团'};
 const zones=[
  ['北美',20,31,/美国|美國|美股|美債|美债|美联储|聯儲|加拿大|美墨|美歐|美欧|美中|中美|United States|Federal Reserve/i],
  ['欧洲',52,21,/欧盟|欧洲|歐洲|歐盟|欧元|歐元|英国|英國|英法|德国|法國|欧股|歐股|俄乌|乌克兰|俄罗斯|europe|\bECB\b/i],
  ['亚太',82,35,/中国|中國|新疆|香港|日本|日经|日經|日股|東京|东京|韩国|韓國|南韩|韓股|澳洲|澳大利亚|印度|东南亚|新加坡|印尼|亚洲|人民币|人民幣|日圓|日元|台股|Japan|China/i],
  ['拉美',33,67,/巴西|拉美|墨西哥|智利|秘鲁|巴拿马|阿根廷|南美|委内瑞拉|Brazil/i],
  ['非洲',53,65,/非洲|尼日利亚|埃及|南非|苏丹|刚果|利比亚|索马里|摩洛哥|Africa/i],
  ['中东',64,42,/中东|中東|伊朗|以色列|黎巴嫩|加沙|巴勒斯坦|沙特|阿联酋|也门|霍尔木兹|红海|伊拉克|波斯湾|叙利亚|Middle East|Hormuz|Red Sea/i]
 ];
 const anchors={'美联储':'北美','美国能源信息署':'北美','美国劳工统计局':'北美','美国经济分析局':'北美','英国央行':'欧洲','欧洲央行':'欧洲','香港金管局':'亚太','日本央行':'亚太','三星电子新闻中心':'亚太','SK 海力士':'亚太','英伟达中文博客':'北美','苹果新闻中心':'北美'};
 function region(row){
  const found=zones.filter(z=>z[3].test(row.title.replace(/中[东東]呼吸[综綜]合[征症]/g,'')));
  if(found.length>1)return '跨地区';
  return found[0]?.[0]||anchors[row.source]||'跨地区';
 }
 const oil='https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0423/2026042301798_c.pdf#page=26';
 const air='https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0424/2026042402938_c.pdf#page=30';
 const topics=[
  ['原油与航油',/油價|油价|原油|航油|布伦特|布蘭特|石油|OPEC|crude oil|霍尔木兹|油組/i,'能源 · 航空',
   '供应变化会先影响原油报价。航空公司买的是航油，炼油成本和汇率也会改变实际支出。',
   '比较布伦特原油和航油的价格。若走势分开，不能用原油涨幅估算航司成本。',
   {'601857':'油价走高时，开采业务的销售收入可能增加。炼油业务还要看成品油售价能否覆盖原料涨价。','601111':'若航油也涨价，成本可能增加。按国航 2025 年报测算，其他变量不变，平均航油价上升 5% 对应全年航油成本增加约 25.02 亿元。燃油附加费能缓解部分压力。'},
   [['中国石油年报',oil],['国航年报',air]]],
  ['海运与供应',/红海|运河|商船|航运|航線|海运|海事|运费|港口|shipping|freight|seaborne/i,'航运 · 出口',
   '如果商船需要绕行，交付周期和运输费用可能增加。先确认消息涉及哪一条航线。',
   '核对航线运价、交付期和运费由谁承担。未经过该航线的货物可能不受影响。',{},
   [['联合国贸发会议','https://unctad.org/news/high-freight-rates-strain-global-supply-chains-threaten-vulnerable-economies']]],
  ['关税与贸易',/关税|關稅|贸易壁垒|反补贴|贸易政策|出口限制|反倾销|出口管制|tariff|duties|export restrictions/i,'出口 · 制造',
   '先看征税方、商品清单和生效日。覆盖到实际出口商品时，企业才需要权衡提价、利润和销量。',
   '对照公司出口地区与当地生产比例。调查、提案和正式执行要分开看。',{},
   [['世贸组织','https://www.wto.org/english/res_e/booksp_e/trade_outlook25_e.pdf#page=21']]],
  ['汇率与结算',/外汇|美元指數|美元指数|美元回|美元兑|美元兌|人民币汇率|汇率|匯率|离岸人民币|exchange rate/i,'航空 · 进出口',
   '关注公司用什么货币收钱、还债。美元指数变动时，美元兑人民币的变化可能不同。',
   '看美元兑人民币、外币收入和套期保值。汇率变动可能被同币种收入抵消。',
   {'601111':'国航有美元负债。如果人民币对美元走弱，折算成人民币的还款压力可能上升，还要看外币收入能抵消多少。'},
   [['国航年报',air]]],
  ['天然气与电力',/天然气|天然氣|液化气|LNG|natural gas|核电|核能|nuclear|电力|electricity/i,'燃气 · 电力',
   '库存、计划装机和实际供给是三个不同的量。先确认变化发生在哪个市场，再看当地能源报价。',
   '比较现货价与长期合同价。海外库存变化未必会改变国内企业的结算价。',{},[]],
  ['芯片与算力',/芯片|晶片|半导体|半導體|记忆体|記憶體|存储器|儲存|算力|晶圆|HBM|DRAM|NAND|semiconductor|wafer/i,'半导体 · 设备',
   '产品发布只是第一步。要看客户有没有下订单，以及订单落在哪一家工厂、哪种工艺。',
   '跟踪晶圆出货和产能利用率。存储芯片热度不能直接换算成其他芯片厂的订单。',
   {'688981':'可把中芯国际的晶圆出货量和产能利用率作对照。先查客户和工艺是否匹配，不能据此认定公司拿到订单。'},
   [['中芯国际季报','https://www.smics.com/uploads/681c73d5/ER_SC.pdf#page=5']]],
  ['汽车与电池',/电动车|电动汽车|新能源汽车|電動車|纯电动|电池|電池|electric vehicles?|batter(y|ies)/i,'整车 · 电池',
   '先区分整车销量和电池装车量。车型结构变化时，卖出的车增加并不一定带来等比例的电池需求。',
   '核对市场范围、车型、电池容量及实际供应商。当地销量不能直接代表全球销量。',
   {'002594':'将当地新车注册量与公司产销公告对照，分开看纯电与插混车型。','300750':'核对车型是否由公司供货，再看装车量和单价是否同步变化。'},
   [['国际能源署','https://www.iea.org/reports/global-ev-outlook-2026/electric-vehicle-batteries']]],
  ['利率与资金',/利率|加息|降息|降准|议息|貨幣政策|货币政策|通胀|通脹|CPI|PPI|国债|美债|債息|FOMC|inflation|interest rate/i,'金融 · 宏观',
   '先分清是会议纪要、市场预期还是已经落地的决定。只有实际融资利率变化，才会改变新借款成本。',
   '比较债券收益率和企业借款利率。已有固定利率贷款可能暂时没有变化。',{},[]],
  ['地区冲突',/冲突|战事|袭击|停火|制裁|战争|武装|军事|拦截|封锁|地缘|衝突|戰爭|襲擊|封鎖|軍事/,'运输 · 能源',
   '先确认港口、空域或能源设施是否真的受影响，再看运输和原料成本。',
   '核对停航公告、实际运量和价格。供应没有变化时，不宜从冲突标题推算股价。',{},[]],
  ['经济数据',/国内生产总值|进出口|贸易数据|GDP|个人收入|就业|非农|支出|消费|生产者价格|实际工资|薪资|服务贸易|payroll/i,'消费 · 出口',
   '先分清同比和环比、名义值和实际值。总量数据走强时，具体品类的需求可能仍在下降。',
   '看相应地区和品类的订单。单季数据可能受库存和基数影响。',{},[]]
 ];
 function analyze(row){
  const {title,date,url,source,summary}=row;
  const text=title+' '+(summary||'');
  const t=topics.find(e=>e[1].test(title))||topics.find(e=>e[1].test(text));
  let [theme,,industry,effect,check,exposure,refs]=t||['其他动态',null,'待核对','','',{},[]];
  if(theme==='汇率与结算'&&!/美元|美金|USD/i.test(text))exposure={};
  if(theme==='关税与贸易'&&/电动车|電動車|纯电动|电动汽车|electric vehicles?/i.test(text)){
   exposure={'002594':'对照比亚迪在涉事地区销售的车型、生产地与税则。若商品不在清单内，就不能套用这项税率。'};
  }
  if(theme==='天然气与电力'&&/天然气|天然氣|LNG|natural gas/i.test(text))exposure={'601857':'核对进口天然气采购成本与销售均价。采购合同、结算币种和价格调整时间都会改变价差。'};
  return {title,date,url,source,summary,region:region(row),theme,industry,effect,check,exposure,refs};
 }
 function world(feed){
  return (feed?.items||[]).filter(r=>r.kind==='world'&&r.title&&r.date&&/^https?:\/\//i.test(r.url)).map(analyze).sort((a,b)=>b.date.localeCompare(a.date));
 }
 function forStock(feed,code){
  return world(feed).filter(r=>Object.hasOwn(r.exposure,code)).map(r=>({...r,effect:r.exposure[code]}));
 }
 // Prioritise recent stories with a clear business channel; do not call old articles overnight news.
 function picks(rows,n=3){
  const used=new Set(),out=[];
  for(const r of rows.slice().sort((a,b)=>b.date.localeCompare(a.date)||Object.keys(b.exposure).length-Object.keys(a.exposure).length)){
   if(r.effect&&!used.has(r.theme)){out.push(r);used.add(r.theme);}
   if(out.length===n)break;
  }
  return out;
 }
 root.PulseRules={zones,names,analyze,world,forStock,picks};
})(globalThis);
