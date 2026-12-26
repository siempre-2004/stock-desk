'use strict';
// A single continuous history keeps the indicator seed and session counts consistent.
function hubeiSessions(host,samples){
  const long=samples.find(s=>s.symbol==='sz000665'&&s.anchor==='2025-03-13');
  if(!long)return ()=>{};
  const featured=['2025-03-13','2025-11-17','2026-01-14','2026-11-16'];
  const months=new Map();
  for(const r of long.rows){
    if(r[0]<'2025-01-01')continue;
    const m=r[0].slice(0,7);
    if(!months.has(m)||r[2]>months.get(m)[0][2])months.set(m,[r]);
    else if(r[2]===months.get(m)[0][2])months.get(m).push(r);
  }
  host.innerHTML=`<div class="hb-head"><b>湖北广电 · 四段走势</b><span>2025 年 1 月至 2026 年 12 月 25 日</span></div>
    <div class="hb-featured">${featured.map(d=>`<button data-day="${d}">${d}</button>`).join('')}</div>
    <details><summary>记得大概价位？按月找高点</summary>
      <p>这里会看到后来的价格。每格列出当月最高成交价和日期，并列时可分别查看。选中日期进入练习。实际成交以券商记录为准。</p>
      ${['2025','2026'].map(y=>`<b>${y} 年</b><div class="hb-months">
        ${[...months].filter(([m])=>m.startsWith(y)).flatMap(([,rows])=>rows).map(r=>`<button data-day="${r[0]}"><small>${r[0].slice(5)}</small>${(r[2]/100).toFixed(2)} 元</button>`).join('')}
      </div>`).join('')}
      <p>2026 年 12 月仅统计到 25 日。如果买在月内其他交易日，可关闭此页后在图下方切换日期。</p>
    </details>`;
  return (stock,day)=>{
    host.hidden=stock.symbol!=='sz000665';
    for(const b of host.querySelectorAll('button'))b.setAttribute('aria-pressed',String(day===b.dataset.day));
  };
}
