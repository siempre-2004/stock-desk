(() => {
  'use strict';
  const root = document.getElementById('lessonChart');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = 'true';

  // Prices in fen and volume in 10,000 shares. All 50 sessions are invented.
  const closes = [
    1230,1244,1220,1192,1208,1186,1215,1248,1237,1260,
    1286,1278,1303,1320,1299,1311,1287,1258,1274,1264,
    1235,1218,1240,1273,1257,1268,1306,1331,1319,1347,
    1378,1365,1341,1326,1339,1311,1331,1355,1386,1369,
    1378,1402,1385,1363,1371,1347,1364,1393,1388,1412
  ];
  const special = 41;
  const rows = closes.map((close, i) => {
    if (i === special) return {open:1428, high:1438, low:1389, close, vol:82};
    const open = (closes[i-1] ?? 1211) + [4,-6,9,3,-7,8,-4,6,-5][i%9];
    const high = Math.max(open, close) + 4 + (i*13)%16;
    const low = Math.min(open, close) - 5 - (i*19)%17;
    const vol = Math.round(14 + (i*7)%21 + Math.abs(close-open)*0.84 + (i%13===0 ? 13 : 0));
    return {open, high, low, close, vol};
  });
  const sum = (i,n) => closes.slice(i+1-n,i+1).reduce((a,b) => a+b,0);
  const average = (i,n) => i+1<n ? null : sum(i,n)/n;
  const price = x => (Math.round(x)/100).toFixed(2);
  const rising = '#cc4245', falling = '#118061', flat = '#65766f';
  const color = x => x > 0 ? rising : x < 0 ? falling : flat;
  const lineColor = {5:'#ae680c', 10:'#6351bf'};
  const visible = {5:true,10:true};
  let index = rows.length - 1;
  let replay=false, limit=rows.length;

  root.innerHTML = `
  <style>
    #lessonChart{container-type:inline-size;min-width:0;color:var(--ink);font-size:14px;line-height:1.55;font-variant-numeric:tabular-nums}
    #lessonChart .kc-board{padding:18px 22px 20px;background:var(--card);border-radius:16px;border:1px solid var(--line);overflow-wrap:anywhere}
    #lessonChart .kc-row,#lessonChart .kc-row>div,#lessonChart .kc-tools,#lessonChart .kc-days{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    #lessonChart .kc-row{justify-content:space-between}
    #lessonChart .kc-label{font-size:13px;font-weight:650;color:#875211;background:#fff2d6;padding:4px 10px;border-radius:6px}
    #lessonChart button{padding:5px 10px;line-height:1.4;min-height:34px;background:var(--card);border:1px solid var(--line);border-radius:8px;font-size:13px;font-weight:550;color:var(--ink)}
    #lessonChart button:hover:not(:disabled){background:var(--bg);border-color:#aebab4}
    #lessonChart button:disabled{opacity:.42;cursor:default}
    #lessonChart button.kc-example{color:var(--brand);background:var(--tint);border-color:transparent}
    #lessonChart .kc-replay{padding:10px 0 0;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    #lessonChart .kc-replay .kc-start{background:var(--brand);border-color:var(--brand);color:white}
    #lessonChart .kc-replay .kc-start:hover{background:#154c40}
    #lessonChart .kc-replay small{flex:1;min-width:145px;line-height:1.55}
    #lessonChart .kc-compare{color:var(--brand);background:#eff6f0;padding:12px 14px;border-radius:10px;display:block;font-size:14px;line-height:1.75;margin:10px 0 14px}
    #lessonChart .kc-compare span{display:block;color:#385349}
    #lessonChart .kc-head{margin:16px 0 12px}
    #lessonChart .kc-days b{min-width:65px;text-align:center;font-size:15px}
    #lessonChart .kc-days button{min-width:36px;font-size:16px;padding:3px 6px}
    #lessonChart .kc-change{font-weight:600;white-space:nowrap}
    #lessonChart small{font-size:12px;color:var(--muted);font-weight:400}
    #lessonChart .kc-values{background:var(--bg);border-radius:10px;padding:10px 12px;display:grid;grid-template-columns:repeat(5,1fr);gap:4px}
    #lessonChart .kc-values span{font-size:13px;color:var(--muted)}
    #lessonChart .kc-values b{font-size:17px;color:var(--ink);display:block;font-weight:600;white-space:nowrap}
    #lessonChart .kc-tools{margin:14px 0 0;gap:6px}
    #lessonChart [data-ma]{display:flex;align-items:center;gap:6px;min-width:106px;justify-content:center}
    #lessonChart [data-ma]::before{content:"";width:15px;height:3px;background:var(--ma);border-radius:4px}
    #lessonChart [aria-pressed=false]{color:var(--muted);text-decoration:line-through}
    #lessonChart [aria-pressed=false]::before{background:#c9cecb}
    #lessonChart .kc-tools small{margin-left:auto}
    #lessonChart .kc-plot{margin-top:5px;cursor:crosshair;outline-offset:1px;touch-action:pan-y}
    #lessonChart svg{display:block;width:100%;height:auto;fill:none;stroke:none;stroke-width:1;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
    #lessonChart svg text{fill:var(--muted);font-family:inherit;font-size:11.5px;stroke:none}
    #lessonChart .kc-notes{display:grid;grid-template-columns:1fr 1fr;gap:12px 24px;border-top:1px solid var(--line);padding-top:16px}
    #lessonChart .kc-notes b{font-size:15px;font-weight:650}
    #lessonChart p{margin:4px 0 0;font-size:14px;line-height:1.75;color:#43584f}
    #lessonChart details{padding:10px 14px;margin-top:14px;background:var(--bg);border-radius:10px}
    #lessonChart summary{color:var(--brand);cursor:pointer;font-weight:600;font-size:14px}
    #lessonChart .kc-math p{margin-top:10px}
    @container(max-width:540px){
      #lessonChart .kc-board{padding:13px}
      #lessonChart .kc-row,#lessonChart .kc-row>div{gap:6px}
      #lessonChart .kc-head{margin:12px 0}
      #lessonChart .kc-notes{grid-template-columns:1fr}
      #lessonChart .kc-values{padding:8px;gap:1px}
      #lessonChart .kc-values b{font-size:14px}
      #lessonChart .kc-values span{font-size:12px}
      #lessonChart .kc-tools small{margin-left:0;width:100%}
      #lessonChart .kc-example{font-size:12px}
      #lessonChart .kc-label{font-size:12px;padding:4px 7px}
    }
    @container(max-width:355px){
      #lessonChart .kc-head{flex-direction:column;align-items:flex-start}
      #lessonChart .kc-values b{font-size:13px}
      #lessonChart .kc-values{padding:8px 4px}
      #lessonChart [data-ma]{min-width:0;flex:1;padding-inline:4px}
      #lessonChart .kc-example{width:100%}
    }
  </style>
  <div class="kc-board">
    <div class="kc-row">
      <span class="kc-label">虚构行情 · 50 个交易日</span>
      <button type="button" class="kc-example">收了阴线，怎么还涨了？ ↗</button>
    </div>
    <div class="kc-replay">
      <button class="kc-start" type="button" aria-pressed="false">逐日回放</button>
      <button class="kc-next" type="button" hidden>揭晓下一天 →</button>
      <small class="kc-prompt">从第 20 天开始，先盖住后面的走势。</small>
    </div>
    <div class="kc-row kc-head">
      <div class="kc-days">
        <button type="button" aria-label="上一个交易日" data-step="-1">←</button>
        <b id="kc-day"></b>
        <button type="button" aria-label="下一个交易日" data-step="1">→</button>
      </div>
      <div><small>较昨收</small><span class="kc-change"></span></div>
    </div>
    <div class="kc-values"></div>
    <div class="kc-tools">
      <button type="button" data-ma="5" style="--ma:${lineColor[5]}" aria-pressed="true" aria-label="显示五日均线"></button>
      <button type="button" data-ma="10" style="--ma:${lineColor[10]}" aria-pressed="true" aria-label="显示十日均线"></button>
      <small>点选或悬停看某一天，也可用 ← → 键</small>
    </div>
    <div class="kc-plot" role="slider" aria-label="选择交易日，价格单位为元" aria-valuemin="1" aria-valuemax="50" tabindex="0"></div>
    <div class="kc-compare" hidden></div>
    <div class="kc-notes"><div class="kc-body"></div><div class="kc-delta"></div></div>
    <details>
      <summary>均线怎么算？展开看这一天的算式</summary>
      <div class="kc-math"></div>
    </details>
  </div>`;

  const $ = sel => root.querySelector(sel);
  const plot = $('.kc-plot');
  const times = [5,10];
  const button = n => $(`[data-ma="${n}"]`);
  let geometry;
  function draw() {
    const w = Math.max(180, Math.round(plot.getBoundingClientRect().width));
    const h = w<450 ? 280 : 324;
    const left = 43, right = w-5, top = 14, floor = h-108, base = h-29, barH = 48;
    const history=rows.slice(0,limit);
    const step = (right-left)/limit;
    const x = i => left+(i+.5)*step;
    const width = Math.max(1.7, Math.min(20, step*.68));
    geometry = {left, step, w};
    const bottom = Math.floor(Math.min(...history.map(r=>r.low))/50)*50;
    const upper = Math.ceil(Math.max(...history.map(r=>r.high))/50)*50;
    const y = p => floor-(p-bottom)/(upper-bottom)*(floor-top);
    const line = (x1,y1,x2,y2,stroke,more='') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" ${more}/>`;
    const text = (x,y,label,anchor='end') => `<text x="${x}" y="${y}" text-anchor="${anchor}">${label}</text>`;
    let html = '';
    for (let p = bottom; p <= upper; p+=50) {
      html += line(left,y(p),right,y(p),'var(--line)')+text(left-7,y(p)+4,price(p));
    }
    html += text(0, floor+21, '成交量（万股）','start');
    html += text(left-7,base-barH+5,'100')+text(left-7,base+3,'0');
    html += line(left,base,right,base,'var(--line)')+line(left,base-barH,right,base-barH,'var(--line)');
    html += `<rect x="${x(index)-step/2}" y="${top}" width="${step}" height="${base-top}" fill="var(--brand)" opacity=".08"/>`;
    for (const [i,r] of history.entries()) {
      const c = color(r.close-r.open);
      const body = Math.max(1.5,Math.abs(y(r.close)-y(r.open)));
      const v = barH*r.vol/100;
      html += line(x(i),y(r.low),x(i),y(r.high),c,'stroke-width="1.15"');
      html += `<rect x="${x(i)-width/2}" width="${width}" y="${y(Math.max(r.close,r.open))}" height="${body}" fill="${c}"/>
        <rect x="${x(i)-width/2}" width="${width}" y="${base-v}" height="${v}" fill="${c}" opacity="${i===index?1:.72}"/>`;
    }
    for (const n of times) if (visible[n]) {
      const points = history.slice(n-1).map((_,j)=>`${x(j+n-1)},${y(average(j+n-1,n))}`).join(' ');
      html += `<polyline points="${points}" stroke="${lineColor[n]}" stroke-width="${w<450?1.5:1.9}" fill="none"/>`;
    }
    html += line(x(index),top,x(index),base,'var(--brand)','stroke-dasharray="3,4"');
    html += `<circle cx="${x(index)}" cy="${y(rows[index].close)}" r="3.6" stroke="white" stroke-width="1.5" fill="${color(rows[index].close-rows[index].open)}"/>`;
    const mark = Math.min(right-21,Math.max(left+12,x(index)));
    for (const d of [1,10,20,30,40,50]) {
      if(d>limit)continue;
      const tx = Math.min(right-7,x(d-1));
      if (Math.abs(tx-mark)>32) html += text(tx,base+20,d,'middle');
    }
    html += `<rect x="${mark-21}" y="${base+5}" width="42" height="21" rx="5" fill="var(--brand)"/>
      <text x="${mark}" y="${base+20}" text-anchor="middle" style="fill:white">第${index+1}天</text>`;
    plot.innerHTML = `<svg aria-hidden="true" viewBox="0 0 ${w} ${h}">${html}</svg>`;
  }

  function show(next) {
    index = Math.max(0,Math.min(limit-1,next));
    const {open,close,high,low,vol} = rows[index];
    const diff = close-open, prior = closes[index-1], delta = close-prior;
    const sign = delta>0?'+':(delta<0?'−':'');
    const daily = index ? `${sign}${price(Math.abs(delta))} 元（${sign}${(100*Math.abs(delta)/prior).toFixed(2)}%）` : '暂无前收盘价';
    const day = `第 ${index+1} 天`;
    $('#kc-day').textContent = day;
    $('[data-step="-1"]').disabled = index===0;
    $('[data-step="1"]').disabled = index===limit-1;
    plot.setAttribute('aria-valuemax',limit);
    $('.kc-compare').hidden=!replay;
    if(replay){
      const history=rows.slice(Math.max(index-5,0),index);
      const panel=$('.kc-compare');
      if(history.length<5)panel.textContent='到第 6 天，就可以和前 5 个交易日做比较。';
      else{
        const high5=Math.max(...history.map(r=>r.high));
        const avg=history.reduce((sum,r)=>sum+r.vol,0)/5;
        const ratio=(vol/avg).toFixed(2);
        panel.innerHTML='<b>第 '+(index+1)+' 天收盘'+(close>high5?'超过':close===high5?'等于':'低于')+
          '前 5 天的最高价 '+price(high5)+' 元</b><span>前 5 天日均成交 '+avg.toFixed(1)+' 万股，今天成交 '+
          vol+' 万股，约为均量的 '+ratio+' 倍。</span>';
      }
    }
    $('.kc-change').textContent = daily;
    $('.kc-change').style.color = color(delta);
    const fields = [['开盘',price(open)],['最高',price(high)],['最低',price(low)],['收盘',price(close)],['成交量',vol+'万股']];
    $('.kc-values').innerHTML = fields.map(([k,v])=>`<span>${k}<b>${v}</b></span>`).join('');
    plot.setAttribute('aria-valuenow',index+1);
    plot.setAttribute('aria-valuetext',`${day}，${fields.map(f=>f.join(' ')).join('，')}，较昨收${daily}`);
    const candle = diff>0?'阳线':diff<0?'阴线':'十字线';
    const direction = diff>0?'高':diff<0?'低':'持平';
    const body = diff ? `收盘比开盘${direction} ${price(Math.abs(diff))} 元，这段差价就是${diff>0?'红':'绿'}色实体。` : '收盘与开盘相同，实体缩成了一条横线。';
    $('.kc-body').innerHTML = `<b>看开盘和收盘，今天是<span style="color:${color(diff)}">${candle}</span></b>
      <p>${body}实体往上到最高价是上影线，长 ${price(high-Math.max(open,close))} 元。往下到最低价是下影线，长 ${price(Math.min(open,close)-low)} 元。</p>`;
    const verdict = !index ? '第一天还不能算涨跌幅' : delta>0 ? (diff<0?'收了阴线，收盘价却比昨天高':'与昨天相比，今天上涨了') : delta<0 ? (diff>0?'收了阳线，收盘价却比昨天低':'与昨天相比，今天下跌了') : '今天收盘和昨天一样';
    const why = index ? `${open>prior?'今天高开':open<prior?'今天低开':'今天平开'}，开盘价是 ${price(open)} 元。收盘价 ${price(close)} 元${delta?'比昨收 '+price(prior)+' 元'+(delta>0?'高':'低')+' '+price(Math.abs(delta))+' 元':'等于昨收'}。涨跌幅 = ${sign}${price(Math.abs(delta))} ÷ ${price(prior)} ≈ ${sign}${(100*Math.abs(delta)/prior).toFixed(2)}%。` : '这里只给出了今天的价格，缺少昨天的收盘价，所以不能用今天的开盘价代替它。';
    $('.kc-delta').innerHTML = `<b>${verdict}</b><p>${why}下方量柱和同一天的 K 线同色，柱高代表成交的股数。</p>`;
    $('.kc-math').innerHTML = times.map(n=>{
      const value = average(index,n);
      button(n).textContent = `MA${n} ${value===null?'—':price(value)}`;
      if (value===null) return `<p>目前只有 ${index+1} 天的数据，还差 ${n-index-1} 天才能算出 MA${n}。</p>`;
      const formula = closes.slice(index+1-n,index+1).map(price).join(' + ');
      return `<p><b>${n} 日均线 MA${n}</b>　把第 ${index+2-n} 天到第 ${index+1} 天的收盘价相加，再除以 ${n}。<br>（${formula}）÷ ${n} ≈ <strong style="color:${lineColor[n]}">${price(value)} 元</strong></p>`;
    }).join('')+'<p>每过一个交易日，去掉最早一天，添上最新一天。把每天的平均价连起来就是均线。它记录过去的价格，不能告诉你明天会怎么走。</p>';
    draw();
  }
  root.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>show(index+Number(b.dataset.step)));
  function review(active,end,selected=end-1){
    replay=active;
    root.closest('#chart')?.classList.toggle('replaying',active);
    limit=end;
    $('.kc-start').textContent=active?'退出回放':'逐日回放';
    $('.kc-start').setAttribute('aria-pressed',String(active));
    $('.kc-example').hidden=active;
    $('.kc-label').textContent=active?'虚构行情 · 已揭晓 '+end+' 天':'虚构行情 · 50 个交易日';
    $('.kc-next').hidden=!active;
    $('.kc-next').textContent=end===rows.length?'从第 20 天重来':'揭晓下一天 →';
    $('.kc-prompt').textContent=active?(end===rows.length?'已看到最后一天。回头看，哪些判断有数据支持？':
      '先描述第 '+end+' 天收盘价和成交量的变化，再揭晓下一天。'):'从第 20 天开始，先盖住后面的走势。';
    show(selected);
  }
  $('.kc-start').onclick=()=>review(!replay,replay?rows.length:20);
  $('.kc-next').onclick=()=>review(true,limit===rows.length?20:limit+1);
  $('.kc-example').onclick=()=>show(special);
  for (const n of times) button(n).onclick=()=>{
    visible[n] = !visible[n];
    button(n).setAttribute('aria-pressed',String(visible[n]));
    draw();
  };
  plot.addEventListener('keydown',e=>{
    const moves = {ArrowLeft:index-1,ArrowRight:index+1,ArrowDown:index-1,ArrowUp:index+1,Home:0,End:limit-1};
    if (Object.hasOwn(moves,e.key)) { e.preventDefault(); show(moves[e.key]); }
  });
  function point(e) {
    const rect = plot.getBoundingClientRect();
    const pos = (e.clientX-rect.left)*geometry.w/rect.width-geometry.left;
    if (pos<0 || pos>=geometry.step*limit) return;
    const i = Math.floor(pos/geometry.step);
    if (i!==index) show(i);
  }
  plot.addEventListener('pointermove',e=>{ if(e.pointerType==='mouse') point(e); });
  plot.addEventListener('click',point);
  show(index);
  if ('ResizeObserver' in window) new ResizeObserver(draw).observe(plot);
  else window.addEventListener('resize',draw);
})();
