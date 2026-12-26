/* A self-contained reading exercise. The historical report is the only data
   source. Hypothetical prices never come from, or go to, a quote service. */
(() => {
  'use strict';
  function mount(){
    const root=document.getElementById('fundLab');
    if (!root || root.dataset.mounted) return;
    root.dataset.mounted='true';
    const report='https://static.cninfo.com.cn/finalpage/2025-03-15/1222806982.PDF';
    const ref=(page,name)=>`<a href="${report}#page=${page}" target="_blank" rel="noopener noreferrer">${name} ↗</a>`;
    // CATL FY2024, consolidated statements. Amounts in CNY thousands except EPS and share count.
    // Order matches the left-to-right timeline in the lesson, not the PDF columns.
    const years=[
      {year:2023, sales:400917045, cost:323982130, profit:46761034, parent:44121248, recurring:40091674,
       incoming:446407497, outgoing:353581373, operations:92826124,
       assets:717168041, debt:497284890, equity:219883151, book:197708052, eps:10.06, shares:4399041236},
      {year:2024, sales:362012554, cost:273518959, profit:54006794, parent:50744682, recurring:44992919,
       incoming:444879417, outgoing:347889072, operations:96990345,
       assets:786658123, debt:513201949, equity:273456174, book:246930033, eps:11.58, shares:4403466458}
    ];
    years.forEach(y=>{
      y.gross=y.sales-y.cost;
      y.bvps=y.book*1000/y.shares;
    });
    const [prior,current]=years;
    const fmt=(n,d=2)=>n.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
    const pct=n=>fmt(n*100)+'%';
    const yi=n=>fmt(n/100000);
    const get=selector=>root.querySelector(selector);
    const buttons=selector=>[...root.querySelectorAll(selector)];
    const topics=[
      {
        name:'利润表',
        title:'营收少了，利润为什么还能增长？',
        intro:'先在合并利润表找到营业收入，减去与它对应的营业成本，得到毛利。别误用“营业总成本”，它还包括销售、管理、研发等费用。',
        rows:[['营业收入','sales'],['营业成本','cost'],['毛利（计算）','gross'],['归母净利润','parent'],['扣非归母净利润','recurring']],
        chart:['每 100 元营收，扣掉营业成本还剩多少？','gross','sales','元'],
        explain:`宁德时代 2024 年营收少了 ${yi(prior.sales-current.sales)} 亿元，营业成本少了 ${yi(prior.cost-current.cost)} 亿元。两者相减，毛利反而多了 <b>${yi(current.gross-prior.gross)} 亿元</b>。`,
        check:'接着看归母净利润，也就是归上市公司股东的那部分净利润。剔除非经常性损益后，利润仍然增长。要解释全部变化，还得看费用、减值、其他收益和税费。',
        question:'2024 年每 100 元营业收入，大约有多少元毛利？',
        options:['14.02 元','24.44 元','75.56 元'],right:1,
        why:['14.02 元对应的是归母净利润占营收的比例。先用营收减去营业成本。','毛利率 = 毛利 ÷ 营收。884.94 ÷ 3,620.13 ≈ 24.44%。这笔钱还没扣完各项费用和税。','75.56 元对应营业成本。用 100 元减去这部分，再看看还剩多少。'],
        sources:[[119,'合并利润表 119–120 页'],[9,'扣非数据 9 页']]
      },
      {
        name:'现金流量表',
        title:'账上的利润，和收到的钱差在哪儿？',
        intro:'货卖出去，满足收入确认条件就能记收入，客户可能下个月才付钱。翻到合并现金流量表，用经营活动现金流入减去流出，看这门生意实际净流入多少现金。',
        rows:[['经营现金流入','incoming'],['经营现金流出','outgoing'],['经营现金流净额','operations'],['合并净利润','profit']],
        chart:['经营现金流净额相当于合并净利润的几倍？','operations','profit','倍'],
        explain:`2024 年经营现金流净额比合并净利润多 <b>${yi(current.operations-current.profit)} 亿元</b>。看第 202 页的调节表，固定资产折旧加回 224.38 亿元，经营性应付项目增加带来 312.07 亿元的正向调整，存货增加则减去 166.07 亿元。其余调整见年报。`,
        check:'折旧会减少利润，当期无需再付这笔现金。应付项目增加可能意味着付款推迟。仅凭一年经营现金流高于利润，无法判断以后还能收到多少钱。',
        question:'核对 2024 年经营现金流净额时，调节表从哪一项开始？',
        options:['合并净利润 540.07 亿元','归母净利润 507.45 亿元','营业收入 3,620.13 亿元'],right:0,
        why:['现金流量表覆盖整个合并范围，应从含少数股东损益的合并净利润开始，再逐项调整。','归母净利润只属于母公司股东。回到第 202 页，核对开头的“净利润”。','营收还没有扣成本、费用和税费。调节表从合并利润表更靠下的位置开始。'],
        sources:[[123,'合并现金流量表 123 页'],[120,'合并净利润 120 页'],[202,'调节表 202 页']]
      },
      {
        name:'资产负债表',
        title:'负债增加了，负债率怎么还会下降？',
        intro:'前两张表记录全年发生的变化。资产负债表看的是某一天的余额，这里对比两个年末。先找资产总计，再核对负债合计加上所有者权益合计能否对上。',
        rows:[['资产总计','assets'],['负债合计','debt'],['所有者权益','equity'],['其中归母净资产','book']],
        chart:['每 100 元资产中，有多少元对应负债？','debt','assets','元'],
        explain:`资产负债率 = 负债合计 ÷ 资产总计。2024 年末，负债同比增长 ${pct(current.debt/prior.debt-1)}，资产增长 ${pct(current.assets/prior.assets-1)}。分母增加得更快，负债率下降了 <b>${fmt((prior.debt/prior.assets-current.debt/current.assets)*100)} 个百分点</b>。`,
        check:'短期借款、应付账款和合同负债都记在负债里，偿付方式各不相同。判断还款压力时，可以再看一年内到期的债务、可动用的现金和经营现金流。',
        question:'用 2024 年末的总资产减去总负债，得到什么？',
        options:['归母净资产 2,469.30 亿元','可动用现金 2,734.56 亿元','所有者权益 2,734.56 亿元'],right:2,
        why:['归母净资产还需要从全部所有者权益里扣除少数股东权益。','资产里也有厂房、设备和应收账款。两项相减的结果并不等于现金。','7,866.58 − 5,132.02 = 2,734.56 亿元。再扣除约 265.26 亿元少数股东权益，才是归母净资产。'],
        sources:[[115,'合并资产负债表 115–116 页'],[9,'年末数据 9 页']]
      },
      {
        name:'估值试算',
        title:'换个股价，估值会变多少？',
        intro:'这里的股价完全是假设。先拖动股价，再保持价格不变、切换年份。用股价除以每股收益算 PE，除以每股净资产算 PB。',
        explain:'市盈率（PE）衡量股价相当于多少倍每股收益。市净率（PB）比较股价和每股账面净资产。后者受行业资产结构影响很大，厂房、设备较多的公司与软件公司不能简单比高低。',
        check:'利润接近零时，PE 会剧烈变化。企业亏损时，常规 PE 参考意义有限。低倍数也可能反映未来盈利走弱的预期。本例只用历史年报练习，不代表当前估值或合理价格。',
        question:'假设股价不变，每股收益增加一倍，每股净资产不变，会发生什么？',
        options:['PE 和 PB 都减半','PE 减半，PB 不变','PE 翻倍，PB 不变'],right:1,
        why:['每股净资产没变，市净率的分母就没有变化。','PE 的分母翻倍，股价不变，所以 PE 减半。PB 的分子和分母都没变。','每股收益在 PE 公式的分母，比较 100 ÷ 5 和 100 ÷ 10 的结果。'],
        sources:[[9,'每股收益与归母净资产 9 页'],[95,'股份总数 95 页']]
      }
    ];
    let step=0, raw=false, year=1, price=200;
    const picked=topics.map(()=>-1);
    root.innerHTML=`
      <style>
        #fundLab{grid-column:1/-1;min-width:0;max-width:100%;font-size:15px;line-height:1.75;color:var(--ink);font-variant-numeric:tabular-nums;scroll-margin-top:12px}
        #fundLab .fl-layout{display:grid;grid-template-columns:minmax(0,2.1fr) minmax(288px,1fr);gap:20px;align-items:start}
        #fundLab .fl-panel{min-width:0;border:1px solid var(--line);border-radius:16px;background:var(--card);padding:22px 26px}
        #fundLab .fl-row,#fundLab .fl-source{display:flex;align-items:center;justify-content:space-between;gap:6px 12px;flex-wrap:wrap}
        #fundLab h2{font-size:21px;font-weight:650;line-height:1.5;letter-spacing:0}
        #fundLab h3{font-size:16px;font-weight:630;line-height:1.6;margin:0}
        #fundLab p{line-height:1.8;color:#43584f;margin:8px 0 0;overflow-wrap:anywhere}
        #fundLab a,#fundLab .fl-reset{font-size:13px;font-weight:550;color:var(--brand);text-decoration:underline;text-underline-offset:4px;text-decoration-color:#b3cbc0}
        #fundLab a:hover,#fundLab .fl-reset:hover{text-decoration-color:var(--brand)}
        #fundLab .fl-brand{font-size:14px;color:var(--brand);font-weight:620}
        #fundLab .fl-small,#fundLab .fl-source{font-size:13px;color:var(--muted);line-height:1.7}
        #fundLab .fl-steps,#fundLab .fl-options{display:flex;border-radius:11px;background:#f1f4ef;padding:4px;gap:2px}
        #fundLab .fl-steps{margin:15px 0 20px}
        #fundLab .fl-steps button,#fundLab .fl-options button{flex:1;min-height:36px;border-radius:8px;font-size:14px;white-space:nowrap;color:#52675a;line-height:1.5}
        #fundLab .fl-options button{min-height:30px;font-size:13px;padding:0 12px}
        #fundLab .fl-steps button:hover,#fundLab .fl-options button:hover{color:var(--brand)}
        #fundLab :is(.fl-steps,.fl-options) button[aria-pressed=true]{color:var(--brand);background:var(--card);font-weight:650;box-shadow:0 1px 3px #25483425}
        #fundLab .fl-meta{padding-top:15px}
        #fundLab table{width:100%;border-collapse:collapse;font-size:14px;line-height:1.6}
        #fundLab th,#fundLab td{padding:9px 2px;text-align:right;border-bottom:1px solid var(--line);white-space:nowrap;font-weight:500}
        #fundLab th:first-child{text-align:left}
        #fundLab td:nth-child(3){font-weight:650;color:var(--brand)}
        #fundLab thead th{font-weight:400;font-size:13px;color:var(--muted)}
        #fundLab .fl-chart,#fundLab .fl-answer,#fundLab .fl-sim{margin-top:16px;border-radius:12px;padding:15px 18px;background:var(--bg)}
        #fundLab .fl-meter{display:grid;grid-template-columns:auto 1fr auto;align-items:center;font-size:13px;gap:8px 14px;margin-top:12px}
        #fundLab .fl-track{display:block;height:14px;border-radius:4px;overflow:hidden;background:#dfe7df}
        #fundLab .fl-track i{display:block;height:100%;background:#609481}
        #fundLab .fl-track:last-of-type i{background:var(--brand)}
        #fundLab .fl-meter span{text-align:right}
        #fundLab .fl-source{justify-content:flex-start;gap:4px 15px;margin-top:16px}
        #fundLab .fl-insight{border-top:1px solid var(--line);margin-top:18px;padding-top:16px}
        #fundLab .fl-choice{width:100%;padding:10px 12px;min-height:44px;text-align:left;border:1px solid var(--line);margin-top:9px;border-radius:10px;line-height:1.6}
        #fundLab .fl-choice:hover{border-color:var(--brand)}
        #fundLab .fl-choice[aria-pressed=true]{color:var(--brand);background:var(--tint);border-color:#468f78}
        #fundLab .fl-choice[aria-pressed=true][data-miss]{color:#884808;border-color:#dcaa64;background:#fff6e6}
        #fundLab .fl-answer{margin:12px 0 0;font-size:14px;padding:12px 14px}
        #fundLab .fl-answer:empty{display:none}
        #fundLab .fl-next{display:block;width:100%;min-height:44px;padding:8px 12px;background:var(--brand);border-radius:10px;color:#fff;font-weight:550;margin-top:18px}
        #fundLab .fl-next:hover{background:#104336}
        #fundLab .fl-sim input{width:100%;accent-color:var(--brand);cursor:pointer;margin:8px 0 0;height:28px}
        #fundLab .fl-price{margin-top:20px}
        #fundLab .fl-price output{font-size:22px;font-weight:650;color:var(--brand)}
        #fundLab .fl-results{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:17px 0}
        #fundLab .fl-results div{padding:14px 16px;border:1px solid var(--line);border-radius:11px}
        #fundLab .fl-results output{display:block;font-weight:650;font-size:25px;color:var(--brand);margin:3px 0}
        #fundLab .fl-results small{font-size:13px;color:#496154}
        #fundLab details{font-size:14px;margin-top:13px}
        #fundLab summary{font-weight:550;color:var(--brand);cursor:pointer}
        @media(max-width:940px){
          #fundLab .fl-layout{grid-template-columns:minmax(0,1fr);gap:14px}
          #fundLab .fl-panel{padding:18px}
        }
        @media(max-width:555px){
          #fundLab{font-size:14px}
          #fundLab .fl-panel{padding:16px 13px}
          #fundLab .fl-steps{margin:12px 0 15px}
          #fundLab .fl-steps button{font-size:clamp(12px,3.35vw,14px)}
          #fundLab .fl-brand{font-size:13px}
          #fundLab h2{font-size:18px}
          #fundLab h3{font-size:15px}
          #fundLab table{font-size:clamp(11.5px,3.27vw,14px)}
          #fundLab thead th{font-size:12px}
          #fundLab th,#fundLab td{padding:9px 1px}
          #fundLab .fl-chart,#fundLab .fl-sim{padding:12px}
          #fundLab .fl-meter{gap:7px 10px}
          #fundLab .fl-small,#fundLab .fl-source,#fundLab a,#fundLab .fl-results small{font-size:12px}
          #fundLab .fl-results div{padding:10px}
          #fundLab .fl-results output{font-size:21px}
          #fundLab table.fl-raw :is(th,td):last-child{display:none}
        }
        @media(max-width:370px){
          #fundLab .fl-steps button{font-size:11.5px}
          #fundLab .fl-options button{padding-inline:7px}
          #fundLab .fl-results{gap:6px}
          #fundLab .fl-results div{padding:8px}
          #fundLab .fl-results small{font-size:11px}
        }
      </style>
      <div class="fl-layout">
        <div class="fl-panel">
          <div class="fl-row">
            <span class="fl-brand">宁德时代　300750</span>
            ${ref(9,'2024 年报 · 巨潮资讯')}
          </div>
          <div class="fl-steps" role="group" aria-label="财报学习步骤">
            ${topics.map((t,i)=>`<button type="button" data-step="${i}">${t.name}</button>`).join('')}
          </div>
          <div class="fl-report"></div>
        </div>
        <aside class="fl-panel" aria-label="随堂练习"></aside>
      </div>`;
    const pressed=(selector,active)=>buttons(selector).forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===active)));
    function renderTable(){
      const topic=topics[step];
      const unit=raw?'千元':'亿元';
      const cell=n=>raw?fmt(n,0):yi(n);
      const suffix=step===2?' 年末':' 年';
      pressed('[data-unit]',Number(raw));
      get('.fl-table').innerHTML=`
        <table class="${raw?'fl-raw':''}" aria-label="宁德时代合并${topic.name}节选，单位${unit}">
          <thead><tr><th scope="col">项目 · ${unit}</th><th scope="col">2023${suffix}</th><th scope="col">2024${suffix}</th><th scope="col">同比</th></tr></thead>
          <tbody>${topic.rows.map(([label,key])=>{
            const change=current[key]/prior[key]-1;
            return `<tr><th scope="row">${label}</th><td>${cell(prior[key])}</td><td>${cell(current[key])}</td><td>${change>0?'+':''}${pct(change)}</td></tr>`;
          }).join('')}</tbody>
        </table>`;
    }
    function figures(topic){
      const [headline,top,bottom,unit]=topic.chart;
      const ratios=years.map(y=>y[top]/y[bottom]*(unit==='元'?100:1));
      return `<div class="fl-row fl-meta">
        <span class="fl-small">合并报表 · ${step===2?'12 月 31 日':'全年'}</span>
        <div class="fl-options" role="group" aria-label="表格金额单位">
          <button type="button" data-unit>亿元</button><button type="button" data-unit>千元</button>
        </div>
      </div>
      <div class="fl-table"></div>
      <div class="fl-chart">
        <h3>${headline}</h3>
        <span class="fl-small">${['深色为毛利，浅色为营业成本','每条底色的全宽代表 2 倍','深色为负债，浅色为所有者权益'][step]}</span>
        <div class="fl-meter">${years.map((y,i)=>`
          <span>${y.year}${step===2?' 年末':''}</span>
          <div class="fl-track" aria-hidden="true"><i style="width:${100*ratios[i]/(unit==='元'?100:2)}%"></i></div>
          <span>${fmt(ratios[i])} ${unit}</span>`).join('')}
        </div>
      </div>
      <p>${topic.explain}</p>
      <details>
        <summary>怎样和原表核对？</summary>
        <p>点“千元”切回年报单位。1 亿元等于 100,000 千元，表里的同比用未四舍五入的原数计算。${[
          '第 119 页的“营业成本”在“营业总成本”下面。毛利由收入减去这行成本算出，归母净利润在第 120 页。',
          '第 123 页用两项小计做减法。再看第 202 页“将净利润调节为经营活动现金流量”，从合并净利润出发加减各项，结果应相同。',
          '用第 115 页的资产总计减去第 116 页的负债合计。第 116 页下方另起了一张母公司报表，不要和上面的合并数据混用。'
        ][step]}</p>
      </details>`;
    }
    function valuation(){
      return `
        <div class="fl-sim">
          <div class="fl-row">
            <b>选择财报年度</b>
            <div class="fl-options" role="group" aria-label="选择估值所用年度">
              ${years.map(y=>`<button type="button" data-year>${y.year} 年</button>`).join('')}
            </div>
          </div>
          <label for="fl-price" class="fl-row fl-price">假设股价 <output id="fl-yuan" for="fl-price"></output></label>
          <input type="range" min="50" max="400" step="1" value="${price}" id="fl-price" aria-label="假设每股价格（元）">
          <div class="fl-row fl-small"><span>50 元</span><button type="button" class="fl-reset">恢复 200 元</button><span>400 元</span></div>
        </div>
        <div class="fl-results">
          <div>静态市盈率 PE<output id="fl-pe" for="fl-price"></output><small id="fl-eps"></small></div>
          <div>市净率 PB<output id="fl-pb" for="fl-price"></output><small id="fl-bvps"></small></div>
        </div>
        <p id="fl-compare"></p>
        <details><summary>看每股数据和计算口径</summary>
          <p>PE = 假设股价 ÷ 年报基本每股收益。第 9 页的基本每股收益按加权平均股数计算。这里没有使用最近四个季度的滚动盈利。</p>
          <p id="fl-basis"></p>
          <p>按选定年度的股本做历史练习，未调整此后的增发或送转。若报价软件采用不同报告期、股本或复权口径，所显示的倍数也可能不同。</p>
        </details>`;
    }
    function updateValuation(){
      const y=years[year], other=years[1-year];
      pressed('[data-year]',year);
      get('#fl-yuan').textContent=price+' 元';
      get('#fl-price').setAttribute('aria-valuetext',price+' 元');
      get('#fl-pe').textContent=fmt(price/y.eps)+' 倍';
      get('#fl-pb').textContent=fmt(price/y.bvps)+' 倍';
      get('#fl-eps').textContent=price+' ÷ '+fmt(y.eps);
      get('#fl-bvps').textContent=price+' ÷ '+fmt(y.bvps,4);
      get('#fl-compare').textContent=`同为每股 ${price} 元，若改用 ${other.year} 年数据，PE 为 ${fmt(price/other.eps)} 倍，PB 为 ${fmt(price/other.bvps)} 倍。2024 年每股收益与每股净资产都提高了，所以同价下两个倍数都更低。`;
      get('#fl-basis').textContent=`PB = 假设股价 ÷ 每股净资产。用 ${y.year} 年末归母净资产 ${fmt(y.book,0)} 千元乘 1,000 转成元，再除以第 95 页年末股份总数 ${fmt(y.shares,0)} 股，得到约 ${fmt(y.bvps)} 元。计算 PB 时保留未舍入的数值。`;
    }
    const correct=i=>picked[i]===topics[i].right;
    function feedback(){
      const t=topics[step], choice=picked[step];
      pressed('.fl-choice',choice);
      get('.fl-answer').textContent=choice===-1?'':(correct(step)?'答对了。':'再想一想。')+t.why[choice];
      get('.fl-count').textContent=`已答对 ${picked.filter((_,i)=>correct(i)).length} / ${topics.length}`;
      get('.fl-next').textContent=step<3?'下一步 · '+topics[step+1].name:topics.every((_,i)=>correct(i))?'重新练习':'回顾未答对的题';
    }
    function render(){
      const t=topics[step];
      pressed('[data-step]',step);
      get('.fl-report').innerHTML=`
        <h2 tabindex="-1">${t.title}</h2><p>${t.intro}</p>
        ${t.rows?figures(t):valuation()}
        <div class="fl-source"><span>年报原文</span>${t.sources.map(pair=>ref(...pair)).join('')}</div>`;
      if(t.rows){
        renderTable();
        buttons('[data-unit]').forEach((b,i)=>b.onclick=()=>{raw=Boolean(i);renderTable();});
      } else {
        updateValuation();
        buttons('[data-year]').forEach((b,i)=>b.onclick=()=>{year=i;updateValuation();});
        get('#fl-price').oninput=e=>{price=Number(e.target.value);updateValuation();};
        get('.fl-reset').onclick=()=>{price=200;get('#fl-price').value=price;updateValuation();};
      }
      get('aside').innerHTML=`
        <div class="fl-row"><h3>随堂练习 · ${step+1}</h3><span class="fl-small fl-count"></span></div>
        <p id="fl-question">${t.question}</p>
        <div role="group" aria-labelledby="fl-question">
          ${t.options.map((label,i)=>`<button type="button" class="fl-choice" ${i!==t.right?'data-miss':''}>${label}</button>`).join('')}
        </div>
        <p class="fl-answer" role="status"></p>
        <div class="fl-insight"><h3>${step===3?'别只看倍数':'接下来查什么？'}</h3><p>${t.check}</p></div>
        <button type="button" class="fl-next"></button>`;
      buttons('.fl-choice').forEach((btn,i)=>btn.onclick=()=>{picked[step]=i;feedback();});
      feedback();
      get('.fl-next').onclick=()=>{
        if(step<3) step++;
        else{
          step=topics.findIndex((_,i)=>!correct(i));
          if(step===-1){picked.fill(-1);step=0;year=1;price=200;raw=false;}
        }
        render();
        get('h2').focus({preventScroll:true});
        root.scrollIntoView({block:'start'});
      };
    }
    buttons('[data-step]').forEach((b,i)=>b.onclick=()=>{step=i;render();});
    render();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
})();
