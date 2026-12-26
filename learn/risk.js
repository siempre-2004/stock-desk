(() => {
  'use strict';
  const lab = document.getElementById('riskLab');
  if (!lab || lab.dataset.ready) return;
  lab.dataset.ready = 'true';

  // This is a fixed, fictitious cash account. Prices are in fen.
  const capital = 20000, entry = 1000, lotSize = 100;
  const amount = new Intl.NumberFormat('zh-CN', {maximumFractionDigits:2});
  const balanceFormat = new Intl.NumberFormat('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2});
  const yuan = x => amount.format(x) + ' 元';
  const price = x => (x/100).toFixed(2);
  const pct = x => amount.format(x * 100) + '%';
  const slider = (key, label, min, max, step, initial) => `
    <div class="rk-slide"><div><label for="rk-${key}">${label}</label>
      <span id="rk-${key}-value"></span></div>
      <input type="range" id="rk-${key}" min="${min}" max="${max}" step="${step}" value="${initial}">
    </div>`;
  const link = (url, name) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${name} ↗</a>`;
  lab.innerHTML = `
    <style>
      #riskLab{grid-column:1/-1;min-width:0;width:100%;max-width:1260px;container-type:inline-size;container-name:rklab;font-variant-numeric:tabular-nums;color:var(--ink);font-size:14px;line-height:1.75;overflow-wrap:anywhere;--rk-warm:#985510;--rk-light:#fff4e3}
      #riskLab .rk-panes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
      #riskLab .rk-pane{background:var(--card);border-radius:16px;border:1px solid var(--line);padding:22px 24px;min-width:0}
      #riskLab .rk-top,#riskLab .rk-slide>div,#riskLab .rk-control{display:flex;gap:6px 12px;align-items:center;justify-content:space-between;flex-wrap:wrap}
      #riskLab h2{font-size:20px;line-height:1.5;font-weight:650;letter-spacing:0;margin:0}
      #riskLab p{margin:8px 0 0;font-size:14px;line-height:1.76;color:#40574c}
      #riskLab .rk-caption{font-size:13px;color:var(--muted);line-height:1.68}
      #riskLab button{font:inherit;border:1px solid var(--line);border-radius:9px;padding:8px 13px;background:var(--card);cursor:pointer}
      #riskLab button:hover,#riskLab button[aria-pressed=true]{color:var(--brand);border-color:#468f78;background:var(--tint)}
      #riskLab button.rk-reset{padding:5px 10px;color:var(--brand);font-size:13px;white-space:nowrap}
      #riskLab .rk-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 24px;margin-top:18px}
      #riskLab .rk-slide{min-width:0}
      #riskLab .rk-slide>div{line-height:1.55;font-size:14px;gap:2px 6px}
      #riskLab .rk-slide span{font-weight:620;color:var(--brand);white-space:nowrap}
      #riskLab .rk-slide label{font-weight:500;cursor:pointer}
      #riskLab input{accent-color:var(--brand);cursor:pointer}
      #riskLab input[type=range]{display:block;padding:0;width:100%;height:34px;margin:0;touch-action:pan-y}
      #riskLab .rk-meter{display:grid;grid-template-columns:auto minmax(0,1fr) max-content;gap:12px;align-items:center;line-height:1.45;font-size:13px;margin:4px 0 11px}
      #riskLab .rk-meter b{font-size:14px;font-weight:600;text-align:right}
      #riskLab .rk-meter i{display:block;height:10px;border-radius:4px;background:#edf0eb;overflow:hidden}
      #riskLab .rk-meter em{display:block;height:100%;background:var(--brand);border-radius:4px}
      #riskLab .rk-meter .rk-budget-bar{background:repeating-linear-gradient(130deg,#aebeb5 0 3px,#dce5df 3px 6px)}
      #riskLab .rk-meter .rk-gap-bar{background:#bd7937}
      #riskLab .rk-box{background:var(--bg);border-radius:11px;padding:14px 15px;margin-top:12px}
      #riskLab .rk-fact{background:var(--tint);border-radius:10px;color:var(--brand);font-size:14px;line-height:1.75;padding:12px 14px;margin-top:12px}
      #riskLab .rk-over{color:#754108;background:var(--rk-light)}
      #riskLab details{font-size:13px;color:var(--muted);margin:14px 0 0}
      #riskLab summary{font-weight:600;color:var(--brand);cursor:pointer;line-height:1.65;padding:3px 0}
      #riskLab details p{font-size:13px}
      #riskLab .rk-control{display:grid;grid-template-columns:minmax(135px,1fr) auto;gap:20px;margin-top:18px}
      #riskLab .rk-check{display:flex;gap:7px;align-items:center;cursor:pointer;font-size:13px;margin-bottom:7px}
      #riskLab .rk-check input{width:17px;height:17px;margin:0}
      #riskLab .rk-legend{display:flex;flex-wrap:wrap;gap:4px 18px;font-size:12px;margin:0 0 10px}
      #riskLab .rk-legend span{display:inline-flex;align-items:center;gap:6px}
      #riskLab .rk-legend i{width:18px;border-top:3px solid var(--brand)}
      #riskLab .rk-legend span+span i{border-top:3px dashed var(--rk-warm)}
      #riskLab .rk-plot{height:138px;margin:16px 3px 26px 49px;position:relative;color:var(--muted);font-size:11.5px;line-height:1.4}
      #riskLab .rk-plot svg{display:block;width:100%;height:100%;position:absolute;inset:0;stroke:none;fill:none;overflow:visible}
      #riskLab .rk-axis{position:absolute;left:0;right:0;border-top:1px solid #dfe6dc}
      #riskLab .rk-axis span{position:absolute;right:calc(100% + 8px);top:0;white-space:nowrap;transform:translateY(-55%)}
      #riskLab .rk-x{position:absolute;top:calc(100% + 9px);white-space:nowrap}
      #riskLab .rk-dot{position:absolute;width:6px;height:6px;transform:translate(-50%,-50%);border-radius:50%;background:#fff;border:1.75px solid currentColor}
      #riskLab .rk-trough{position:absolute;left:71%;top:0;bottom:0;border-left:1px dashed #bfcfc1}
      #riskLab table{width:100%;border-spacing:0;border-collapse:collapse;font-size:13px;line-height:1.55;margin-top:6px}
      #riskLab th,#riskLab td{padding:9px 0 9px 5px;text-align:right;white-space:nowrap;border-bottom:1px solid var(--line);font-size:inherit;background:none}
      #riskLab th{font-weight:500;color:var(--muted)}
      #riskLab tr>:first-child{padding-left:0;text-align:left}
      #riskLab tr>:last-child{font-weight:650}
      #riskLab tbody th{color:var(--brand);font-weight:600}
      #riskLab tbody tr+tr th{color:var(--rk-warm)}
      #riskLab .rk-lower{margin-top:18px;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:30px}
      #riskLab .rk-answers{display:flex;flex-wrap:wrap;gap:8px;margin-top:13px}
      #riskLab .rk-answers button{text-align:left;font-size:14px;line-height:1.6}
      #riskLab .rk-answers button[aria-pressed=true]:not([data-correct]){color:var(--rk-warm);border-color:#d39753;background:var(--rk-light)}
      #riskLab .rk-links{display:flex;flex-wrap:wrap;gap:7px 17px;margin-top:13px;font-size:13px}
      #riskLab a{color:var(--brand);font-weight:570;text-decoration:underline;text-underline-offset:4px;text-decoration-color:#adc9b9}
      #riskLab a:hover{text-decoration-color:var(--brand)}
      @container rklab (max-width:970px){
        #riskLab .rk-panes,#riskLab .rk-lower{grid-template-columns:minmax(0,1fr);gap:14px}
        #riskLab .rk-pane{padding:18px}
        #riskLab .rk-lower{margin-top:14px;gap:18px}
        #riskLab .rk-rules{border-top:1px solid var(--line);padding-top:16px}
      }
      @container rklab (max-width:555px){
        #riskLab .rk-pane{padding:16px 13px}
        #riskLab h2{font-size:18px}
        #riskLab .rk-box{padding:12px 10px}
        #riskLab .rk-meter{gap:9px}
        #riskLab .rk-fact{padding:11px 12px}
        #riskLab .rk-controls{column-gap:15px;margin-top:13px}
        #riskLab .rk-slide>div{display:block;font-size:13px}
        #riskLab .rk-slide span{display:block;white-space:normal;margin-top:3px;font-size:14px}
        #riskLab .rk-control{gap:8px;margin-top:14px}
        #riskLab .rk-control .rk-slide>div{display:flex}
        #riskLab .rk-control .rk-slide span{margin-top:0}
        #riskLab .rk-plot{height:126px}
        #riskLab .rk-answers button{font-size:13px;padding:9px 10px}
        #riskLab table{font-size:12px}
      }
      @container rklab (max-width:350px){
        #riskLab .rk-top{align-items:flex-start}
        #riskLab .rk-control{grid-template-columns:minmax(0,1fr);gap:2px}
        #riskLab .rk-plot{margin-left:46px;font-size:11px}
        #riskLab .rk-slide span{font-size:13px}
        #riskLab th,#riskLab td{padding-left:3px}
      }
    </style>
    <div class="rk-panes">
      <div class="rk-pane">
        <div class="rk-top"><h2>这笔交易可能亏多少？</h2><button class="rk-reset" type="button">重置示例</button></div>
        <p>假设账户有 2 万元，买入一只虚构的沪市主板股票，每股 10 元，当天也收在 10 元。先给这笔交易定个亏损预算，再拖动股数试试。</p>
        <div class="rk-controls">
          ${slider('budget','单笔亏损预算',50,1000,50,200)}
          ${slider('lots','持股数量与仓位',1,20,1,4)}
          ${slider('plan','计划止损价',920,990,10,950)}
          ${slider('gap','跳空后成交价',900,940,10,920)}
        </div>
        <p class="rk-caption">假设次日一次卖完。第一种情况按计划价成交。第二种遇到跳空低开，开盘价已经低于计划价，只能按更低的价格成交。</p>
        <div class="rk-box">
          <div class="rk-meter">
            <span>亏损预算</span><i><em class="rk-budget-bar"></em></i><b id="rk-limit"></b>
            <span>按计划亏</span><i><em class="rk-plan-bar"></em></i><b id="rk-normal"></b>
            <span>跳空后亏</span><i><em class="rk-gap-bar"></em></i><b id="rk-jump"></b>
          </div>
          <p class="rk-caption" id="rk-working"></p>
        </div>
        <div class="rk-fact" id="rk-result" role="status" aria-atomic="true"></div>
        <details><summary>如果跌停，卖单一直没成交呢？</summary>
          <p id="rk-unsold"></p>
          <p>这是连续两个交易日收在跌停价的假设。只要还没卖出，账面亏损就可能继续变化。</p>
        </details>
      </div>
      <div class="rk-pane">
        <h2>连亏几次，回撤有多大？</h2>
        <p>把前面的交易重复几次，每次都按当时的账户余额保持相同仓位。比较两种情况，一种每次按计划价成交，另一种每次都遇到跳空。</p>
        <div class="rk-control">
          ${slider('count','连亏次数',1,12,1,5)}
          <label class="rk-check"><input id="rk-bounce" type="checkbox" checked>随后收复一半亏损</label>
        </div>
        <div class="rk-box">
          <div class="rk-legend"><span><i></i>按计划价</span><span><i></i>跳空后</span><span>账户余额（元）· 纵轴自动缩放</span></div>
          <div class="rk-plot" role="img"></div>
        </div>
        <table aria-label="两种成交情景的期末余额和回撤">
          <thead><tr><th scope="col">情景</th><th scope="col">期末余额</th><th scope="col">当前回撤</th><th scope="col">最大回撤</th></tr></thead>
          <tbody></tbody>
        </table>
        <p id="rk-explain"></p>
        <details><summary>为什么不能把单次亏损直接乘以次数？</summary>
          <p id="rk-math"></p>
          <p>这个连亏模型只算比例，不按整手取整。回升情景假设账户随后赚回此前亏损的一半，期间没有额外入金。这些走势只用来算账，不代表实际发生的概率。</p>
        </details>
      </div>
    </div>
    <div class="rk-pane rk-lower">
      <div>
        <h2>连亏之后，最想做什么？</h2>
        <p>小林连亏三笔，看到朋友晒出盈利截图，马上想把下一笔仓位翻倍。哪句话最能帮他检查自己的判断？</p>
        <div class="rk-answers" role="group" aria-label="复盘练习">
          <button type="button" aria-pressed="false">已经连亏三笔，该轮到我赚了吧？</button>
          <button type="button" aria-pressed="false" data-correct>如果前三笔没亏，我还会加倍吗？</button>
          <button type="button" aria-pressed="false">朋友这次赚了多少？</button>
        </div>
        <div class="rk-fact" id="rk-review" role="status" hidden></div>
      </div>
      <div class="rk-rules">
        <h2>实盘有哪些限制？</h2>
        <p>本例按沪市普通主板 A 股竞价买入，每手 100 股。当天新买的股票当天不能卖。即使到了计划止损价，买单不足也可能只成交一部分，甚至卖不出去。</p>
        <p class="rk-caption">假设适用通常的 10% 涨跌幅限制，不考虑上市初期等例外，不使用杠杆，忽略税费和分红。示例数字仅供练习，不构成仓位或交易建议。</p>
        <div class="rk-links">
          ${link('https://www.sse.com.cn/lawandrules/sselawsrules2025/stocks/exchange/c/c_20260424_10816482.shtml','上交所交易规则')}
          ${link('https://www.amac.org.cn/businessservices_2025/fundevaluationbusiness/jjpjjgxxpl/201805/P020191231577007860128.pdf#page=9','最大回撤定义（PDF）')}
        </div>
      </div>
    </div>`;

  const el = selector => lab.querySelector(selector);
  const control = key => el('#rk-' + key);
  function display(key, label) {
    control(key + '-value').textContent = label;
    control(key).setAttribute('aria-valuetext', label);
  }

  // Drawdowns use a running peak. Recovering part of the losses changes
  // the current drawdown but never erases a past low.
  function path(loss, count, bounce) {
    const values = [capital], lossRate = loss / capital;
    for (let i=0; i<count; i++) values.push(values.at(-1)*(1-lossRate));
    const low = values.at(-1);
    if (bounce) values.push(low + (capital-low)/2);
    let peak = capital, draw = 0, worst = 0;
    for (const balance of values) {
      peak = Math.max(peak, balance);
      draw = (peak-balance)/peak;
      worst = Math.max(worst, draw);
    }
    return {values, low, draw, worst, last:values.at(-1)};
  }

  function plot(normal, jump, count, bounce) {
    const scale = capital-jump.low;
    const step = scale > 10000 ? 1000 : scale > 1000 ? 100 : scale > 100 ? 10 : 1;
    const floor = Math.max(0,capital - Math.ceil(scale*1.08/step)*step);
    const y = balance => (capital-balance)/(capital-floor)*100;
    const x = i => i>count ? 100 : i/count*(bounce ? 71 : 100);
    const line = (series,color,dash) => {
      const points = series.values.map((n,i)=>x(i)+','+y(n)).join(' ');
      return `<polyline vector-effect="non-scaling-stroke" stroke="${color}" stroke-width="2.5" ${dash ? 'stroke-dasharray="6 4"' : ''} points="${points}"/>`;
    };
    const dots = (series,color) => series.values.map((n,i)=>
      `<i class="rk-dot" aria-hidden="true" style="color:${color};left:${x(i)}%;top:${y(n)}%"></i>`).join('');
    const grid = [capital, (floor+capital)/2, floor].map(val=>
      `<div class="rk-axis" style="top:${y(val)}%"><span>${amount.format(val)}</span></div>`).join('');
    const plotArea = el('.rk-plot');
    plotArea.innerHTML = grid +
      '<span class="rk-x" style="left:0">起点</span>' +
      (bounce ? '<div class="rk-trough"></div><span class="rk-x" style="left:71%;transform:translateX(-70%)">第 '+count+' 笔</span>' : '') +
      '<span class="rk-x" style="right:0">'+(bounce ? '回升后' : '第 '+count+' 笔')+'</span>' +
      `<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">${line(normal,'#185d4c',false)}${line(jump,'#985510',true)}</svg>` + dots(normal,'#185d4c') + dots(jump,'#985510');
    plotArea.setAttribute('aria-label',`账户从 2 万元起步，连亏 ${count} 笔后，按计划成交剩 ${yuan(normal.low)}，跳空后成交剩 ${yuan(jump.low)}。${bounce?'接着两条线各收复一半损失。':''}`);
    const row = (label, series) => `<tr><th scope="row">${label}</th><td>${balanceFormat.format(series.last)}</td><td>${pct(series.draw)}</td><td>${pct(series.worst)}</td></tr>`;
    el('tbody').innerHTML = row('按计划',normal) + row('跳空后',jump);
  }

  function update() {
    const budget = +control('budget').value, lots = +control('lots').value;
    const plan = +control('plan').value;
    // In the gap scenario the opening trade must be strictly below the planned exit.
    control('gap').max = plan-10;
    const gap = +control('gap').value, count = +control('count').value;
    const bounce = control('bounce').checked;
    const shares = lots*lotSize, invested = shares*entry/100;
    const loss = priceInFen => (entry-priceInFen)*shares/100;
    const normal = loss(plan), jump = loss(gap);
    display('budget', yuan(budget)+' · '+pct(budget/capital));
    display('lots', amount.format(shares)+' 股 · '+pct(invested/capital));
    display('plan', price(plan)+' 元');
    display('gap', price(gap)+' 元');
    display('count', count+' 笔');
    const scale = Math.max(budget,jump);
    for (const [id, bar, value] of [['limit','budget',budget], ['normal','plan',normal], ['jump','gap',jump]]) {
      control(id).textContent = yuan(value);
      el('.rk-'+bar+'-bar').style.width = 100*value/scale + '%';
    }
    control('working').textContent = `投入 ${yuan(invested)}，即 ${pct(invested/capital)} 仓位。计划每股亏 ${price(entry-plan)} 元，跳空后每股亏 ${price(entry-gap)} 元。每股多亏 ${price(plan-gap)} 元，${amount.format(shares)} 股就多亏 ${yuan(jump-normal)}。`;
    const normalText = normal===budget ? '刚好用完预算' : normal<budget ? '低于预算' : '已经超出预算 '+yuan(normal-budget);
    const gapText = jump===budget ? '刚好用完预算' : jump<budget ? '仍比预算少 '+yuan(budget-jump) : '超出预算 '+yuan(jump-budget);
    const result = control('result');
    result.classList.toggle('rk-over',jump>budget);
    result.innerHTML = `按计划成交${normalText}。若开盘直接跌到 ${price(gap)} 元并成交，损失就占账户的 <strong>${pct(jump/capital)}</strong>，${gapText}。只改预算，实际亏损不会变。`;
    control('unsold').textContent = `假设次日跌停到 9.00 元，卖单没成交，账面亏损 ${yuan(loss(900))}。再过一个交易日又跌停到 8.10 元，仍然没卖出，账面亏损就变成 ${yuan(loss(810))}。`;
    const planned = path(normal,count,bounce), stressed = path(jump,count,bounce);
    plot(planned,stressed,count,bounce);
    control('explain').innerHTML = `最大回撤是一段时间内，账户从前期高点跌到后来低点的最大跌幅。跳空这条线从 2 万元降到 ${yuan(stressed.low)}，最大回撤为 <strong>${pct(stressed.worst)}</strong>。`+
      (bounce ? `之后收复一半亏损，当前回撤缩小到 ${pct(stressed.draw)}，最大回撤仍保留原来的记录。` : '账户仍在最低点，当前回撤等于最大回撤。勾选上方的回升情景再比较。');
    control('math').textContent = `按跳空价成交，股价跌 ${pct((entry-gap)/entry)}，乘以 ${pct(invested/capital)} 的仓位，账户每次损失当时余额的 ${pct(jump/capital)}。第一笔亏 ${yuan(jump)}，如果再亏一笔，损失就按剩下的 ${yuan(capital-jump)} 计算，约为 ${yuan((capital-jump)*jump/capital)}。这里每笔都按固定比例计算，因此金额会逐笔缩小。`;
  }

  const answers = [...lab.querySelectorAll('.rk-answers button')];
  const feedback = [
    '过去三次亏损没有提供下一次会盈利的证据。再问一句，假如前面三笔都是盈利，我还会把仓位翻倍吗？',
    '这个问题能把想扳回亏损的冲动和新证据分开。试着写下预估亏损和实际亏损，再查查差额来自仓位、成交价，还是其他原因。',
    '朋友的截图只展示了一次结果。换成自己的复盘记录，比较原先的判断、后来发生的事实，以及两者差在哪里。'
  ];
  answers.forEach((button,index)=>button.addEventListener('click',()=>{
    for (const option of answers) option.setAttribute('aria-pressed',String(option===button));
    const review = control('review');
    review.hidden = false;
    review.classList.toggle('rk-over',!button.hasAttribute('data-correct'));
    review.textContent = feedback[index];
  }));
  lab.addEventListener('input',update);
  el('.rk-reset').addEventListener('click',()=>{
    control('gap').max = control('plan').defaultValue-10;
    lab.querySelectorAll('input[type=range]').forEach(field=>{ field.value = field.defaultValue; });
    control('bounce').checked = true;
    answers.forEach(button=>button.setAttribute('aria-pressed','false'));
    control('review').hidden = true;
    lab.querySelectorAll('details').forEach(section=>{ section.open = false; });
    update();
  });
  update();
})();
