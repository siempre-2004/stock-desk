// Purely local arithmetic. Prices are stored as ten-thousandths of one yuan.
(() => {
  'use strict';
  const root = document.getElementById('costLab');
  if (!root || root.dataset.mounted) return;
  root.dataset.mounted = 'true';
  const defaults = [
    ['cost', '原持仓均价', '元', '12.50'],
    ['price', '当前股价', '元', '10.00'],
    ['qty', '原有股数', '股', '1000'],
    ['buy', '假设加买', '股', '1000'],
    ['sell', '假设卖出', '股', '500']
  ];
  const fields = defaults.map(([id, name, unit, value]) => `
    <label class="cl-field"><span>${name}</span><span class="cl-input"><input
      id="cl-${id}" type="text" inputmode="${unit === '元' ? 'decimal' : 'numeric'}"
      value="${value}" autocomplete="off" maxlength="16" spellcheck="false"
      aria-label="${name}（${unit}）" aria-describedby="cl-error"><span>${unit}</span></span></label>`);
  root.innerHTML = `
    <style>
      #costLab{color:var(--ink,#192b25);font-size:14px;line-height:1.55;min-width:0;font-variant-numeric:tabular-nums;max-width:100%}
      #costLab [hidden]{display:none!important}
      #costLab .cl-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
      #costLab h3{margin:0;color:var(--ink);font-size:clamp(18px,2.1vw,22px);line-height:1.4;letter-spacing:0;font-weight:650}
      #costLab .cl-reset,#costLab .cl-all{font:inherit;font-size:13px;font-weight:550;white-space:nowrap;cursor:pointer;color:var(--brand,#185d4c);background:none;border:0;padding:7px 0}
      #costLab .cl-reset:hover,#costLab .cl-all:hover{text-decoration:underline}
      #costLab .cl-note{font-size:13px;line-height:1.7;color:var(--muted,#66766e);margin:7px 0 0}
      #costLab .cl-fields{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:14px;margin:18px 0 8px}
      #costLab .cl-field{display:block;min-width:0;font-size:13px;font-weight:500;line-height:1.5;color:var(--ink)}
      #costLab .cl-input{display:flex;align-items:center;gap:5px;margin-top:6px;border:1px solid var(--line,#dbe2dc);border-radius:8px;font-size:12px;color:var(--muted);padding:0 10px;background:var(--card,#fff)}
      #costLab .cl-input:focus-within{border-color:var(--brand);box-shadow:0 0 0 2px var(--tint,#eff5f1)}
      #costLab .cl-input:has([aria-invalid=true]){border-color:#b74939}
      #costLab .cl-input input{width:100%;min-width:0;height:42px;border:0;border-radius:0;font:inherit;font-size:16px;font-weight:550;color:var(--ink);padding:0;background:none;outline:0}
      #costLab .cl-help{display:flex;gap:10px;justify-content:space-between;align-items:center;margin-bottom:13px;font-size:12px;color:var(--muted)}
      #costLab .cl-all{padding:3px 0}
      #costLab #cl-error{color:#a53621;font-size:14px;margin:12px 0}
      #costLab .cl-summary{background:var(--tint,#edf5ef);color:var(--brand);padding:14px 16px;border-radius:10px;font-size:14px;line-height:1.75;overflow-wrap:anywhere}
      #costLab .cl-summary strong{font-weight:700}
      #costLab .cl-wrap{overflow:auto;max-width:100%;margin:16px 0 8px}
      #costLab table{display:table;border-spacing:0;border-collapse:collapse;min-width:100%;width:100%;font-size:14px;color:var(--ink);margin:0;line-height:1.45}
      #costLab th,#costLab td{text-align:right;font-size:inherit;white-space:nowrap;border:none;border-bottom:1px solid var(--line,#dae3df);padding:11px 12px;font-weight:500;background:var(--card,#fff);color:inherit}
      #costLab tr>:first-child{text-align:left;padding-left:4px;position:sticky;left:0;z-index:1}
      #costLab thead th{font-weight:650;color:var(--brand)}
      #costLab tbody th{color:var(--muted);font-weight:400}
      #costLab .cl-strong>*{background:var(--bg,#f8f9f6);font-weight:650;color:var(--ink)}
      #costLab .cl-down{color:#10715a}
      #costLab .cl-up{color:#ab4436}
      #costLab .cl-risk>*{vertical-align:top;border-bottom:0}
      #costLab .cl-risk small{display:block;margin-top:5px;color:var(--muted);font-size:12px;font-weight:400}
      #costLab .cl-track{display:block;margin-top:8px;height:5px;border-radius:6px;background:var(--line,#dbe3df);overflow:hidden}
      #costLab .cl-track i{display:block;background:var(--brand);height:100%;border-radius:6px}
      #costLab .cl-why{color:var(--ink);font-size:14px;line-height:1.8;margin:12px 0 0}
      #costLab .cl-why b{color:var(--brand)}
      #costLab details{border-top:1px solid var(--line,#dae3df);margin-top:16px;padding-top:12px;font-size:13px;color:var(--muted)}
      #costLab summary{cursor:pointer;color:var(--brand);font-weight:600}
      #costLab details p{line-height:1.75;margin:7px 0 0}
      @media(max-width:770px){
        #costLab .cl-fields{grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}
        #costLab .cl-field{grid-column:span 2}
        #costLab .cl-field:nth-child(n+4){grid-column:span 3}
        #costLab .cl-input{padding:0 7px;gap:2px}
        #costLab table{font-size:13px}
        #costLab th,#costLab td{padding:10px 6px}
        #costLab .cl-risk small{font-size:11px}
      }
      @media(max-width:480px){
        #costLab .cl-fields{gap:9px 7px}
        #costLab table{font-size:12px}
        #costLab th,#costLab td{padding:10px 4px;letter-spacing:-.2px}
        #costLab tr>:first-child{padding-left:0}
        #costLab .cl-risk small{font-size:10px}
        #costLab .cl-summary{padding:11px 12px}
      }
    </style>
    <div class="cl-head"><h3>股价跌了，怎么算回本？</h3><button type="button" class="cl-reset">重置示例</button></div>
    <p class="cl-note">试着改几个数字。三种情景各自从原持仓出发，都假设能按现价成交，不计税费、分红和此前的交易盈亏。</p>
    <div class="cl-fields">${fields.join('')}</div>
    <div class="cl-help"><span>金额单位为元，股数按单股模拟。</span><button type="button" class="cl-all">模拟全部卖出</button></div>
    <p role="alert" id="cl-error" hidden></p>
    <div class="cl-output">
      <div class="cl-summary" role="status" aria-atomic="true"></div>
      <div class="cl-wrap" tabindex="0" role="region" aria-label="三种情景对比，可横向滚动">
        <table aria-label="三种情景的持仓、盈亏与回本比较">
          <thead><tr><th scope="col">比较项目</th><th scope="col">不动</th><th scope="col">加买</th><th scope="col">卖出</th></tr></thead>
          <tbody></tbody>
        </table>
      </div>
      <div class="cl-explain"></div>
    </div>
    <details><summary>这些数字怎么算？</summary>
      <p>本次现金收支以你的账户为准。买入是支出，卖出是收入。卖出按原均价结转成本，剩余股份的均价不变。加买后的均价等于买入总金额除以总股数。</p>
      <p>已实现盈亏是卖出股数乘以现价与原均价之差。剩余股份按当前股价计算浮动盈亏。两项相加，就是这笔交易的总盈亏。</p>
      <p>整笔回本价＝（原投入＋加买支出－卖出收入）÷ 剩余股数。所需涨幅＝（整笔回本价 ÷ 现价－1）× 100%。如果卖出收入已覆盖原投入，剩余股票跌到零也不会亏损。</p>
      <p>图中横条比较股价再跌 10% 时各情景新增的损失。数值根据未舍入的理论价格计算，实际成交受交易规则和费用影响。这里只做数学演示，不连接券商，不保存输入。</p>
    </details>`;
  const el = selector => root.querySelector(selector);
  const inputs = defaults.map(([id]) => el('#cl-' + id));
  const priceFormat = new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:4});
  const amountFormat = new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const qtyFormat = new Intl.NumberFormat('zh-CN');
  const price = num => priceFormat.format(num / 10000);
  const cash = num => Math.abs(num) > 0 && Math.abs(num) < 50 ? '不足0.01' : amountFormat.format(Math.abs(num)/10000);
  const signed = num => (num > 0 ? '+' : num < 0 ? '−' : '') + cash(num);
  const pnl = value => `<span class="${value>0?'cl-up':value<0?'cl-down':''}">${signed(value)}</span>`;
  const percent = value => value > 0 && value < .005 ? '<0.01%' : amountFormat.format(value) + '%';
  function render() {
    const errors = [];
    const nums = defaults.map(([id, name, unit], i) => {
      const field = inputs[i], raw = field.value.trim(), value = Number(raw);
      const invalid = unit === '元'
        ? (!/^(?:\d+(?:\.\d{0,4})?|\.\d{1,4})$/.test(raw) || value <= 0 || value > 100000)
        : (!/^\d+$/.test(raw) || value > 1000000 || (id==='qty' && value === 0));
      field.setAttribute('aria-invalid',String(invalid));
      if (invalid) errors.push(unit === '元' ? name + '请输入大于 0、至多 100,000 元的数字，最多四位小数。'
        : name + '请输入 ' + (id === 'qty' ? '1' : '0') + ' 到 1,000,000 之间的整数。');
      return unit === '元' ? Math.round(value * 10000) : value;
    });
    const [cost, now, qty, buy, sell] = nums;
    if (!errors.length && sell > qty) {
      inputs[4].setAttribute('aria-invalid','true');
      errors.push('卖出股数不能超过原有的 ' + qtyFormat.format(qty) + ' 股。');
    }
    el('#cl-error').textContent = errors[0] || '';
    el('#cl-error').hidden = !errors.length;
    el('.cl-output').hidden = errors.length > 0;
    if (errors.length) return;
    const total = (now - cost) * qty;
    function scenario(change) {
      const units = qty + change;
      const cashflow = -now * change;
      const realized = (now - cost) * Math.max(-change, 0);
      const book = cost * qty + (change > 0 ? change * now : change * cost);
      const net = cost * qty - cashflow;
      const extra = now * units / 10;
      return {units,cashflow,realized,unrealized:total-realized,extra,
        average:units ? price(book/units) : '—',
        target:units ? (net <= 0 ? '0.00' : price(net/units)) : '已清仓',
        need:!units ? '—' : total >= 0 ? '无需上涨' : percent(-total/(units*now)*100)};
    }
    const cases = [scenario(0), scenario(buy), scenario(-sell)];
    const state = total < 0 ? '亏损' : total > 0 ? '盈利' : '盈亏';
    el('.cl-summary').innerHTML = `按现价成交的这一刻，三种情景的总${state}都是 <strong>${cash(total)} 元</strong>。` +
      (buy ? `加买后均价从 ${price(cost)} 元变成 ${cases[1].average} 元，但${total < 0 ? '原来的亏损还在' : '总盈亏没有变化'}。` : '调整加买或卖出股数，看看股价变化后的差别。');
    const row = (label, fn, cls='') => `<tr class="${cls}"><th scope="row">${label}</th>${cases.map(c=>'<td>'+fn(c)+'</td>').join('')}</tr>`;
    el('tbody').innerHTML =
      row('剩余股数',c=>qtyFormat.format(c.units)) +
      row('本次净收支',c=>signed(c.cashflow)) +
      row('持仓均价',c=>c.average) +
      row('已实现盈亏',c=>pnl(c.realized)) +
      row('浮动盈亏',c=>pnl(c.unrealized)) +
      row('当前总盈亏',()=>pnl(total),'cl-strong') +
      row('整笔回本价',c=>c.target) +
      row('还需上涨',c=>c.need) +
      row('再跌 10%<small>届时总盈亏</small>',c=>`${pnl(total-c.extra)}
        <small>${c.extra ? '再少 '+cash(c.extra) : '不再变化'}</small>
        <span class="cl-track" aria-hidden="true"><i style="width:${100*c.units/(qty+buy)}%"></i></span>`,'cl-strong cl-risk');
    const reduced = cases[2];
    let explanation;
    if (sell === qty) {
      explanation = `全部卖出后，总盈亏锁定为 ${signed(total)} 元。手中没有剩余股票，后续涨跌不会再改变这笔交易的结果。`;
    } else if (!sell) {
      explanation = '卖出股数是 0，所以这一列和不动的结果相同。';
    } else {
      explanation = `卖出 ${qtyFormat.format(sell)} 股后，剩余股票的均价仍是 ${price(cost)} 元。`;
      if (total < 0) explanation += `已卖出的部分亏了 ${cash(reduced.realized)} 元，剩下的 ${qtyFormat.format(reduced.units)} 股要涨到约 ${reduced.target} 元，才能把这部分也赚回来。`;
      else if (reduced.cashflow >= cost*qty) explanation += '卖出所得已经覆盖原投入，剩余股票的价格即使跌到零，整笔交易也不会亏。';
      else if (total > 0) explanation += `卖出部分已盈利 ${cash(reduced.realized)} 元，计入这笔收益后，整笔交易的回本价约为 ${reduced.target} 元。`;
      else explanation += '卖出部分刚好持平，整笔回本价等于持仓均价。';
    }
    el('.cl-explain').innerHTML = `<p class="cl-why"><b>为什么回本价会变？</b> ${explanation}</p>
      <p class="cl-note">如果从现价再跌 10%，${buy ? '加买后会比不动多损失 '+cash(now*buy/10)+' 元。' : '加买股数为零，风险与不动相同。'}${sell ? '卖出后会比不动少损失 '+cash(now*sell/10)+' 元。' : ''}横条越长，表示这次下跌造成的额外损失越大。</p>`;
  }
  root.addEventListener('input',render);
  el('.cl-all').addEventListener('click',()=>{inputs[4].value=inputs[2].value;render();});
  el('.cl-reset').addEventListener('click',()=>{defaults.forEach((v,i)=>{inputs[i].value=v[3];});render();});
  render();
})();
