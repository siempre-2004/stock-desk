'use strict';
window.riskViews=function({db,n,a,box,btn,select,muted,pct,delta,tone,price,sub,saveCSV,ranges,within}){
 const get=window.readDeskArchive,F=window.Factors,C=window.Chase;
 const signed=v=>Number.isFinite(v)?(v>0?'+':'')+v.toFixed(2):'—';
 const amount=v=>v==null?'—':Math.abs(v)>=1e8?(v/1e8).toFixed(2)+' 亿元':(v/1e4).toFixed(1)+' 万元';
 const eligible=r=>!F.training(r);
 const pageYears=['2024','2025','2026'];
 const rate=(h,count)=>pct(count?h/count:null);
 const text=s=>n('p','',s);
 const example=(c,d,blind=false)=>'#case/'+c+'/day-'+d+(blind?'/practice':'');
 const ratio=(k,v)=>box('proportion',n('small','',k),n('b','',v));
 let promise,data,chosen='2026-11-13',year='late';
 function load(host,show){
  host.replaceChildren(muted('正在核对财报日期、资金流向和跨年样本…'));
  promise??=Promise.all([get('earnings.json'),get('flows.bin',true)])
   .then(([reports,flows])=>F.study(db,reports,flows,LabEngine.run(db,5)));
  promise.then(result=>{
   if(!host.isConnected)return;
   data=result;host.replaceChildren();show();
  }).catch(err=>{
   promise=null;
   host.replaceChildren(muted('无法完整读取指标。'+err.message),btn('重新加载',()=>load(host,show),'goLab'));
  });
 }
 function table(head,rows){
  const t=n('table','annual');const h=t.createTHead().insertRow();
  for(const s of head)h.append(n('th','',s));
  const b=t.createTBody();
  for(const row of rows){const tr=b.insertRow();for(const value of row)tr.insertCell().append(value);}
  return t;
 }
 function fold(title,...nodes){
  const d=n('details','why');d.append(n('summary','',title),...nodes);return d;
 }
 function tabs(host,active){
  const tab=box('risk-tabs');
  for(const [route,label] of [['#risk','回撤分布'],['#model','跨年验证'],['#risk/rows','追高记录']]){
   const link=a(route,label);if(active===route)link.setAttribute('aria-current','page');tab.append(link);
  }
  host.append(tab);
 }
 function rules(){
  return fold('什么算追高？哪些日期没算？',
   text('当日收盘比 5 个交易日前高至少 8%，且不低于近 20 个交易日最高价的 97%。成交量达到此前 5 日均量的 1.5 倍会标记放量。触发规则本身不要求放量。'),
   text('从触发日收盘往后看 20 个交易日，任何一天的收盘比起点低至少 10%，就记一次。另算从区间内较早收盘高点到随后低点的最大回撤，包含起点，不用盘中价。'),
   text('2021–2026 年共 60 股。每只股票按时间先后取样，上个窗口结束日可再入样。触发日和第 20 日必须在同一年，前 19 日到后 20 日要有连续日线且没有权益标记。'),
   muted('全样本剔除记录　'+Object.entries(data.excluded).map(([s,c])=>s+' '+c).join('、')+'。'),
   muted('持仓期缺失与权益变动需事后核对，选股也有幸存者偏差。多只股票可能同日波动。未复权，未模拟实际成交、费用与分红。'));
 }
 function definitions(){
  return fold('五项指标用的是什么数据？',
   text('成交量用当天股数除以前 5 日平均股数，建模时取自然对数。MACD 用 12、26 日指数均线之差 DIF 和 9 日信号线 DEA，柱值是差值的两倍，拟合时按收盘价归一。'),
   text('资金流向取前一个交易日为止的 5 日，按新浪超大单与大单净额之和除以同期四档统计金额。缺一天就留空。分单是成交分类，不能据此判断机构持仓。'),
   text('行业强弱用同组其他股票的 5 日平均涨跌，减去其余行业样本的平均涨跌，单位为百分点。剔除缺日线及权益变动，要求至少 3 只同组、30 只组外。分组沿用这 60 只教学股，和全市场指数有差别。'),
   text('财报取基准日之前已披露、报告期最近的累计营业收入同比和归母净利润占营业收入比例。公告当天暂不用。距报告期末超过 240 天或数据有疑点则留空，不拿后来的报告填补。无法完全排除历史修订。'),
   muted('开高低收和成交量由新浪与腾讯核对，财报主要核对东方财富和新浪。资金流向仅来自新浪。'));
 }
 function snapshot(parent,stock,i){
  const host=box('factor-panel');parent.append(host);
  load(host,()=>{
   const r=data.f(stock,i),rep=r.report;
   host.append(sub('当时能看到什么',r.date),muted(stock.sector+' · 近 5 日 '+delta(r.move)+'，距 20 日高点 '+delta(r.gap)+'。'));
   const add=(name,v,s,link)=>{
    const el=fold('',text(s));
    el.firstChild.append(n('span','',name),n('b','',v));
    if(link)el.append(link);host.append(el);
   };
   add('成交量',r.volume.toFixed(2)+' 倍',r.loud?'成交量达到了此前 5 日均量的 1.5 倍。成交活跃，买卖双方都在参与。':'今天比的是此前 5 日的均量，未达到 1.5 倍。');
   add('MACD 柱',r.hist.toFixed(3),'DIF '+r.dif.toFixed(3)+'，DEA '+r.dea.toFixed(3)+'。柱子为正说明 DIF 高于 DEA，不能保证接下来上涨。');
   add('大单净额',r.net==null?'数据不全':amount(r.net),'截至 '+r.flowEnd+' 的前 5 日，大单与超大单合计'+(r.flow==null?'存在缺失。':'占新浪四档统计金额的 '+delta(r.flow)+'。')+'不含基准日，不能据此认定机构在加仓。',
    a('https://vip.stock.finance.sina.com.cn/moneyflow/#!ssfx!'+(stock.code.startsWith('6')?'sh':'sz')+stock.code,'查看新浪资金流向 ↗','original'));
   add('行业相对强弱',r.edge==null?'样本不足':signed(r.edge)+' 个百分点','同组另 '+r.members+' 只近 5 日平均 '+delta(r.peer)+'，其他行业样本平均 '+delta(r.market)+'。这里没有把这只股票自己算进去。');
   const note=rep?rep[1]+' 披露，截至 '+rep[0]+'，'+(r.margin==null?'核对未通过或已过期。':'年初累计营收 '+amount(rep[2])+'，同比 '+delta(rep[4])+'。归母净利润 '+amount(rep[3])+'，占营收 '+signed(r.margin)+'%。'):'未找到可用报告。';
   add('累计归母净利',r.margin==null?'数据不全':amount(rep[3]),note,rep?.[6]?a('https://data.eastmoney.com/notices/detail/'+stock.code+'/'+rep[6]+'.html','核对当期公告 ↗','original'):null);
   host.append(text(r.hit?'收盘满足追高条件。':'这天的收盘未同时满足两条追高条件。'));
   if(r.hit&&r.x&&!F.training(r))host.append(muted('按早期样本拟合的风险分数为 '+pct(data.riskModel.predict(r.x))+'。模型跨年验证未超过固定基准，仅供复核。'));
   host.append(a('#risk/rows/'+stock.code,'查看'+stock.name+'的追高记录 ›','goLab'));
  });
 }
 function curve(r){
  const area=box('path-chart');
  const p=r.closes.map(v=>C.pct(v,r.base)),hi=Math.max(...p,0)+3,lo=Math.min(...p,-10)-3;
  const x=i=>36+13.4*i,y=z=>12+(hi-z)*122/(hi-lo);
  const line=p.map((z,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(z).toFixed(1)).join('');
  const labels=[0,-10,-20,-30,-40].filter(z=>z>lo+1).map(z=>
   '<path d="M36 '+y(z)+'H310" stroke="'+(z===-10?'#f4b86e':'#ffffff2e')+'" stroke-dasharray="3 3"/><text x="31" y="'+(y(z)+3.8)+'" text-anchor="end">'+z+'%</text>').join('');
  area.innerHTML='<svg role="img" aria-label="从起点收盘到随后第 20 日相对涨跌，最低 '+delta(r.dip)+'" viewBox="0 0 320 158"><defs><linearGradient id="dipFill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#65baff" stop-opacity=".4"/><stop offset="1" stop-color="#2987ff" stop-opacity="0"/></linearGradient></defs>'+labels+
   '<path fill="url(#dipFill)" d="'+line+'V138H36Z"/><path d="'+line+'" fill="none" stroke="#89d3ff" stroke-width="2.4" stroke-linejoin="round"/>'+
   [0,r.first,r.trough,20].filter(Boolean).map(i=>'<circle cx="'+x(i)+'" cy="'+y(p[i])+'" r="3.5" fill="'+(i===r.first?'#ffce8b':'white')+'"/>').join('')+
   [0,5,10,15,20].map(i=>'<text x="'+x(i)+'" y="153" text-anchor="middle">'+(i?'+'+i:'起点')+'</text>').join('')+'</svg>';
  return area;
 }
 function hubei(){
  const pane=box('hubei');
  const paint=()=>{
   const stock=data.byCode.get('000665'),i=stock.lookup.get(chosen);
   const r={...data.f(stock,i),...C.path(stock.rows,i)};
   const dates=select('湖北广电复盘日',[['2026-11-13','2026-11-13'],['2026-11-16','2026-11-16'],['2025-03-13','2025-03-13']],chosen,v=>{chosen=v;paint();});
   pane.replaceChildren(box('sub',n('h3','','湖北广电 · 000665'),dates));
   pane.append(box('risk-plot',n('small','','随后 20 日最低收盘相对起点'),box('plot-top',n('strong','',delta(r.dip)),n('span','',price(r.base)+' → '+price(r.low)+' 元')),curve(r),
    box('plot-caption',n('span','','首次跌满 10%　'+r.firstDate.slice(5)),n('span','','低点　'+r.troughDate.slice(5)))),
    box('mini-facts',ratio('5 日涨幅',delta(r.move)),ratio('成交量',r.volume.toFixed(2)+' 倍'),ratio('距 20 日高',delta(r.gap))));
   if(chosen==='2026-11-13'){
    pane.append(text('收盘触发追高条件，次日还涨到 4.74 元。第 3 个交易日收盘已比起点低逾 10%。从次日高收盘到 12 月 7 日，最大回撤 '+delta(r.dd)+'。'),
     muted('五项指标给出的分数是 '+pct(data.riskModel.predict(r.x))+'，低于训练期警戒线 '+pct(data.riskModel.prior)+'。模型漏报了这次下跌。'));
   }else if(chosen==='2026-11-16'){
    pane.append(text('盘中冲到 5.04 元，收盘回到 4.74 元。离高点超过 3%，这天没有触发。成交比前五日活跃得多，但收盘没能守在高点附近。'),
     muted('此前五日大单合计净流入 '+amount(r.net)+'，仍然没挡住随后的下跌。此处单独复盘，不重复计入统计。'));
   }else pane.append(text('这是工具区原来的看线案例。5 日内涨幅已超过一半。此前 5 日的资金数据有缺口，不给模型分数。'),
    muted('3 月 10 日已触发，3 月 13 日与前一次窗口重叠。这里只练习看图，不重复计数。'));
   pane.append(box('pair',a(example(stock.code,chosen,true),'隐藏后续，逐日练习 ›','switchCo'),a(example(stock.code,chosen),'查看五项指标 ›','switchCo')));
  };paint();return pane;
 }
 function main(host){
  const left=box('results'),right=hubei();
  const wrap=box('duo risk-layout',left,right);
  function draw(){
   const rows=data.risks.filter(r=>within(r.date,year)),s=C.stats(rows);
   const period=select('按信号年份',ranges,year,v=>{year=v;draw();});
   left.replaceChildren(box('sub',n('h2','','追高后的 20 天'),period),
    box('rate-focus',n('strong','',pct(s.rate)),text(s.hits+' / '+s.n+' 次信号，随后有一天收盘比起点低至少 10%。')),
    muted('来自 '+s.days+' 个交易日。到第 20 天仍跌至少 10% 的有 '+s.final+' 次，期间跌满 10% 后又回到起点或更高的有 '+s.recover+' 次。'));
   const groups=[['放量',rows.filter(r=>r.loud)],['未放量',rows.filter(r=>!r.loud)]];
   for(const [k,g] of groups){
    const u=C.stats(g),line=box('track',n('i'));line.firstChild.style.width=(u.rate*100)+'%';
    left.append(box('rate risk-rate',box('measure',n('span','',k),n('small','',u.hits+' / '+u.n)),line,n('b','',pct(u.rate))));
   }
   left.append(muted('放量指成交量达到此前 5 日均量的 1.5 倍。2021–2023 年放量组跌满 10% 的比例较低，2024–2026 年则较高。'),rules(),
    a('#model','这五项指标能提前发现风险吗？　›','goLab'),a('#risk/rows/all/'+year,'核对这段时间的每一次信号　›','goLab'));
  }
  draw();host.append(wrap);
  const years=box('risk-years',sub('逐年核对','60 只股票'));
  years.append(table(['年份','信号','曾跌 ≥10%','放量组','未放量组'],ranges.slice(3).map(([yr])=>{
   const r=data.risks.filter(x=>x.date.startsWith(yr)),s=C.stats(r);
   return [a('#risk/rows/all/'+yr,yr,'original'),String(s.n),pct(s.rate),pct(C.stats(r.filter(x=>x.loud)).rate),pct(C.stats(r.filter(x=>!x.loud)).rate)];
  })),muted('放量组和未放量组均显示组内曾跌满 10% 的比例。风险率只描述这一批历史信号，不能推算个人账户的损益。'));
  host.append(years);
 }
 const fHeaders=['成交量倍数','DIF','DEA','MACD柱','前5日大单净额元','前5日大单净额占比%','同行领先其他组百分点','财报截止日','披露日期','累计营收元','累计归母净利润元','累计营收同比%','归母净利润占营收%'];
 const cells=f=>[f.volume,f.dif,f.dea,f.hist,f.net,f.flow,f.edge,...(f.report?.slice(0,4)||['','','','']),f.growth,f.margin];
 function model(host){
  const left=box('results'),right=box('results'),tested=data.cases.filter(eligible),events=data.events.filter(eligible);
  const prior=data.riskModel.prior,S=F.riskStats(tested,prior),N=F.eventStats(events);
  const group=(list,year)=>year==='合计'?list:list.filter(r=>r.date.startsWith(year));
  const notice=n('p','model-intro','用 2021–2023 年拟合，固定参数后逐年检验 2024–2026 年。剔除跨年窗口和资料不全的记录，两组模型在同一批股票和日期上比较。');
  host.append(notice,box('duo risk-layout',left,right));
  left.append(n('h2','','追高风险能提前识别吗？'),
   box('rate-focus',n('strong','',rate(S.hit,S.alarms)),text('发出 '+S.alarms+' 次预警，其中 '+S.hit+' 次在随后 20 日收盘跌幅达到 10%。')),
   text('没有预警的 '+(S.n-S.alarms)+' 次中，'+(S.incidents-S.hit)+' 次仍跌满 10%（'+rate(S.incidents-S.hit,S.n-S.alarms)+'）。模型没有把风险较高的信号稳定地区分出来。'),
   table(['年度','样本','实际发生','预警','报中'],[...pageYears,'合计'].map(y=>{
    const s=F.riskStats(group(tested,y),prior);return [y,s.n,s.incidents,s.alarms,s.hit];
   })),
   muted('在 '+data.risks.filter(eligible).length+' 条验证信号中，'+S.n+' 条指标齐全。模型分数达到训练期的发生比例 '+pct(prior)+' 就记为预警。'),
   fold('概率误差和漏报怎么看？',text('预警覆盖了 '+S.hit+' / '+S.incidents+' 次实际下跌，漏掉 '+(S.incidents-S.hit)+' 次，误报 '+(S.alarms-S.hit)+' 次。'),
    text('把模型分数与实际结果（发生为 1，否则为 0）之差平方后求平均，称为 Brier 分数，越低越好。模型为 '+S.brier.toFixed(5)+'，每次都给训练期平均值为 '+S.baseline.toFixed(5)+'。')),
   a('#risk/rows/all/late/miss','逐笔查看漏报的案例　›','goLab'));
  right.append(n('h2','','加入指标后，涨跌猜得更准吗？'),
   box('rate-focus',n('strong','',rate(N.full,N.n)),text('新闻和价格模型加入五项指标后，猜对 '+N.full+' / '+N.n+' 次第 5 日方向。')),
   text('用同样的拟合方法，只给新闻、5 日涨跌方向和 20 日均线位置，命中 '+N.basic+' 次（'+rate(N.basic,N.n)+'）。加入指标后少猜对 '+(N.basic-N.full)+' 次。'),
   table(['年度','样本','基础','加指标','固定猜跌'],[...pageYears,'合计'].map(y=>{
    const q=F.eventStats(group(events,y));return [y,q.n,rate(q.basic,q.n),rate(q.full,q.n),rate(q.down,q.n)];
   })),
   muted('共 '+N.news+' 个事件。固定猜涨命中 '+rate(N.up,N.n)+'。原来的三票规则在这批样本上命中 '+rate(N.old,N.n)+'，与未筛选的六年结果口径不同。'),
   fold('怎样避免把后来的消息算进去？',text('美联储调息和原油供应消息均取发布日期之后首个交易日收盘为基准。价格、行业和成交量只用截至基准日的信息，资金和财报再延迟使用。收平算未命中，方向模型拟合时排除平盘。'),
    text('60 只股票和新闻为人工选取，过去的行情已经被看过。这是按年份隔离的历史检验，没有全新的实盘盲测。同一条消息影响多只股票，不能当成完全独立的预测。')),
   btn('导出 '+N.n+' 条方向验证记录 ↓',()=>saveCSV([['股票代码','事件日','事件','基准日','核对日','实际涨跌%','基础判涨分数','加指标判涨分数','原三票方向',...fHeaders],...events.map(r=>[symbol(r.code),r.e.date,r.e.title,r.baseDay,r.end,r.change,r.p0,r.p1,r.combo,...cells(r.feature)])],'StockDesk-event-validation'),'download'));
  host.append(definitions(),fold('拟合方法与样本数',text('两项任务分别用带 L2 正则的逻辑回归。回撤模型使用 '+data.riskModel.n+' 条早期追高记录，新闻方向模型用 '+data.full.n+' 条早期非平盘记录。五类指标合计六个变量，财报占两个。方向模型分数达到 50% 判涨。'),
   text('均值、标准差只取训练期。标准化值限制在正负 3 以内。正则系数 0.05，截距不惩罚。模型没有交易成本和成交条件，命中率不等于盈利概率。'),
   a('https://github.com/siempre-2004/stock-desk/blob/main/lab/factors.js','查看计算代码 ↗','goLab')));
 }
 const symbol=c=>(c.startsWith('6')?'SH':'SZ')+c;
 function logs(host,request){
  const parts=location.hash.split('/');
  const state={code:data.byCode.has(request)?request:'all',range:ranges.some(([y])=>y===parts[3])?parts[3]:'all',kind:parts[4]||'all'};
  const left=box('aside'),right=box('maincol');host.append(box('duo',left,right));
  const options=[['all','全部信号'],['hit','曾跌满 10%'],['miss','模型漏报'],['false','模型误报'],['loud','放量'],['skip','指标不全']];
  if(!options.some(([k])=>k===state.kind))state.kind='all';
  function filter(k,v){state[k]=v;history.replaceState(null,'','#risk/rows/'+state.code+'/'+state.range+'/'+state.kind);draw();}
  const filtered=r=>state.kind==='all'||state.kind==='hit'&&r.first||state.kind==='loud'&&r.loud||state.kind==='skip'&&!r.x||
   eligible(r)&&r.x&&(state.kind==='miss'?r.first&&r.prob<data.riskModel.prior:state.kind==='false'&&!r.first&&r.prob>=data.riskModel.prior);
  function draw(){
   const rows=data.risks.filter(r=>(state.code==='all'||state.code===r.code)&&within(r.date,state.range)&&filtered(r)).sort((a,b)=>b.date.localeCompare(a.date)||a.code.localeCompare(b.code));
   const stats=C.stats(rows);
   const exp=btn('导出 CSV ↓',()=>saveCSV([['代码','名称','触发日','起点收盘元','近5日涨幅%','距20日高点%','5日后%','20日后%','到期日','最低收盘日','最低收盘元','最低相对起点%','首次跌满10%','最大回撤%','回撤起点','回撤终点','验证期风险分数',...fHeaders],
    ...rows.map(r=>[symbol(r.code),data.byCode.get(r.code).name,r.date,price(r.base),r.move,r.gap,r.d5,r.d20,r.end,r.troughDate,price(r.low),r.dip,r.firstDate,r.dd,r.peak,r.bottom,eligible(r)?r.prob:'',...cells(r.feature)])],'StockDesk-chase'),'download');
   exp.disabled=!rows.length;
   left.replaceChildren(box('sub',n('h2','','追高记录'),exp),box('filters',
    select('选择追高股票',[['all','全部股票'],...db.stocks.map(s=>[s.code,s.name+' '+s.code])],state.code,v=>filter('code',v)),
    select('筛选触发年份',ranges,state.range,v=>filter('range',v))),
    box('pair',select('筛选回撤情况',options,state.kind,v=>filter('kind',v)),n('small','',stats.hits+' / '+stats.n+' 曾跌满 10%')),
    muted('按触发日倒序。点股票看当天五项指标、历史新闻和真实 K 线。漏报和误报只在验证期计算。'),rules());
   right.replaceChildren();
   let offset=0;
   const more=btn('再看 20 条 ↓',batch,'more');
   function batch(){
    more.remove();
    for(const r of rows.slice(offset,offset+20)){
     const item=a(example(r.code,r.date),'','result-row');
     item.append(box('line',n('b','',data.byCode.get(r.code).name),n('small','',r.date),n('b',tone(r.dip),delta(r.dip))),
      text('起点 '+price(r.base)+' 元，随后最低收盘 '+price(r.low)+' 元（第 '+r.trough+' 日）'),
      n('small','','量 '+r.volume.toFixed(2)+' 倍　最大回撤 '+delta(r.dd)+'　'+(!r.x?'指标不全':F.training(r)?'训练期':r.prob>=data.riskModel.prior?'已预警':'未预警')+' ›'));
     right.append(item);offset++;
    }
    if(offset<rows.length)right.append(more);
   }
   batch();if(!rows.length)right.append(muted('当前条件下没有记录。'),a('#risk/rows','清除筛选 ›','goLab'));
  }
  draw();
 }
 function screen(root,page,category,code){
  const host=box('risk-hub');root.append(host);
  load(host,()=>{
   const active=page==='model'?'#model':category==='rows'?'#risk/rows':'#risk';
   tabs(host,active);
   if(page==='model')model(host);else if(category==='rows')logs(host,code);else main(host);
  });
 }
 return {screen,snapshot};
};
