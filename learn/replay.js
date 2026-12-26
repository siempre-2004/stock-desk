'use strict';
// Integer fen in the data and calculation, yuan only in the user interface.
function lessonPnl(cost, close, qty, prior){
  const change=(close-cost)*qty;
  return {change, net:prior+change, pct:100*(close/cost-1), recover:100*(cost/close-1)};
}
if(typeof module!=='undefined')module.exports=lessonPnl;

function makeReplay(box,docs){
  const $=q=>box.querySelector(q);
  const money=n=>(n/100).toFixed(2);
  const pct=n=>(n>0?'+':'')+n.toFixed(2)+'%';
  const signed=n=>(n>0?'+':'')+money(n);
  const tone=n=>n>0?'hs-red':n<0?'hs-green':'';
  let entry,current,identity,visible;
  function mount(){
    box.innerHTML=`<div class="rp-head"><h3>同一段走势，买入价不同会怎样？</h3><button class="hs-to-plot">回看日线 ↑</button></div>
      <p id="rp-start"></p>
      <div class="hs-actions" id="rp-options"></div>
      <div class="rp-inputs">
        <label>假设买入价 / 元<input id="rp-price" type="number" step=".01" inputmode="decimal" autocomplete="off"></label>
        <label>股数<input id="rp-qty" type="number" min="1" max="10000000" step="1" value="100" inputmode="numeric" autocomplete="off"></label>
        <label>此前盈利 / 元<input id="rp-prior" type="number" min="0" max="100000000" step=".01" value="300" inputmode="decimal" autocomplete="off"></label>
      </div>
      <div class="hs-actions" id="rp-days" role="group" aria-label="揭晓后续交易日"></div>
      <div id="rp-output" aria-live="polite"></div>
      <p class="rp-disclaimer">只做假设练习。盘中无法预知当天的最高价和收盘价，图上出现的价格也未必能成交。按未复权收盘价计算账面价差，不计税费、分红及其他交易。输入仅在本页试算。</p>`;
    $('#rp-start').textContent=`${entry[0]} 的成交区间是 ${money(entry[3])} 至 ${money(entry[2])} 元。先按当天最高价试一次，再换成收盘价。`;
    $('#rp-options').innerHTML=[[2,'盘中最高'],[1,'开盘'],[4,'收盘']].map(([i,k])=>`<button data-price="${i}">${k} ${money(entry[i])}</button>`).join('');
    const price=$('#rp-price');
    price.min=money(entry[3]);price.max=money(entry[2]);price.value=price.max;
    box.oninput=calculate;
    $('#rp-options').onclick=e=>{
      if(!e.target.dataset.price)return;
      price.value=money(entry[+e.target.dataset.price]);calculate();
    };
  }
  function calculate(){
    const price=$('#rp-price'),qty=$('#rp-qty'),prior=$('#rp-prior');
    const cost=Math.round(price.valueAsNumber*100),balance=Math.round(prior.valueAsNumber*100);
    const out=$('#rp-output');
    box.querySelectorAll('[data-price]').forEach(b=>b.setAttribute('aria-pressed',String(cost===entry[+b.dataset.price])));
    if([price,qty,prior].some(x=>!x.value||!x.validity.valid)){
      out.textContent=`买入价需在 ${money(entry[3])} 至 ${money(entry[2])} 元之间。股数请填 1 至 1000 万的整数，此前盈利可填 0 至 1 亿元。金额最多两位小数。`;
      return;
    }
    const last=current[4],count=qty.valueAsNumber;
    const {change,net,pct:rate,recover}=lessonPnl(cost,last,count,balance);
    const below=visible.find(row=>(row[4]-cost)*count+balance<0);
    const insight=net<0?`到 ${below[0]} 收盘，累计盈亏首次转负。现在比起初的本金少了 ${money(-net)} 元。`:
      (net===0?'两笔合计刚好持平。':change<0?`这笔浮亏抵掉了此前盈利中的 ${money(-change)} 元，还剩 ${money(net)} 元。`:'把此前盈利加到这笔账面盈亏上，就是两笔合计。');
    const gap=last<cost?`从 ${money(last)} 元涨回 ${money(cost)} 元，需要涨 ${recover.toFixed(2)}%。跌幅用买入价作分母，回本涨幅用现在的价格作分母。`:'收盘价已达到或超过假设的买入价。';
    out.innerHTML=`<div class="rp-stats">
      <div>${current[0]} 收盘<b>${money(last)} 元</b></div>
      <div>相对买入价<b class="${tone(change)}">${pct(rate)}</b></div>
      <div>这笔账面盈亏<b class="${tone(change)}">${signed(change)} 元</b></div>
      <div>加上此前盈利<b class="${tone(net)}">${signed(net)} 元</b></div>
      </div>
      <p><b>算一遍</b>　（${money(last)} − ${money(cost)}）× ${count} = ${signed(change)} 元。${insight}</p>
      <p>${gap}</p>${lessonBalanceChart(visible,cost,count,balance)}`;
  }
  const announcements=[
    ['2021-10-27','1211385014','三季报','前三季度营收同比下降 7.02%，归母净亏损约 1.97 亿元。先对照业绩与股价各自的变化。'],
    ['2022-01-11','1212134827','股价异动','1 月 7 日、10 日收盘涨幅偏离值累计达到 20% 以上。偏离值衡量与基准之间的差距。'],
    ['2022-01-21','1212227702','股价异动','1 月 19、20 日收盘涨幅偏离值累计达到 20% 以上。公司称近期经营情况及内外部经营环境未发生重大变化。'],
    ['2022-01-26','1212275886','股价异动','1 月 21、24、25 日收盘跌幅偏离值累计超过 20%。这份公告到 26 日才披露。'],
    ['2022-01-29','1212307536','年度业绩预告','公司预计 2021 年归母净亏损 3.5 亿至 4.5 亿元。留意预告的发布日期。'],
    ['2022-04-26','1213103822','年报','2021 年归母净亏损约 4.46 亿元。对比预告区间，再想想 1 月下旬能否知道这个确切数字。'],
    ['2024-10-29','1221540571','三季报','2024 年前三季度归母净亏损约 3.50 亿元。读图时把价格变化和企业经营表现分开。'],
    ['2025-01-21','1222379697','年度业绩预告','预计 2024 年归母净亏损 6.57 亿至 7.47 亿元。留意这是初步测算。'],
    ['2025-03-11','1222758156','股价异动','3 月 7 日和 10 日收盘涨幅偏离值累计达到 20% 以上。偏离值是与基准比较的结果。'],
    ['2025-03-13','1222777928','再次异动','3 月 11、12 日收盘涨幅偏离值累计达到 20% 以上。公司披露近期经营情况及环境未发生重大变化。'],
    ['2025-10-21','1224720827','三季报','前三季度营收同比下降 13.27%，归母净亏损约 3.88 亿元。'],
    ['2025-11-18','1224811502','实控人拟变更','公司于 17 日收到通知，18 日披露拟变更实际控制人。不能假定 17 日交易时已读到公告。'],
    ['2026-01-07','1224921937','实控人变更','相关股权划转已签约并完成工商变更，公司控股股东不变，实际控制人变更。利润是否改善仍需查财报。'],
    ['2026-01-24','1224947059','年度业绩预告','预计 2025 年归母净亏损 8.965 亿至 11.465 亿元。1 月 14 日还看不到这份预告。'],
    ['2026-04-24','1225170435','年报摘要','2025 年归母净亏损约 10.95 亿元。把最终结果与 1 月预告的范围对照。'],
    ['2026-10-29','1225633025','三季报','前三季度营收同比下降 7.92%，归母净亏损约 3.85 亿元。'],
    ['2026-11-20','1225679943','股价异动','11 月 17 至 19 日收盘跌幅偏离值累计 20.32%。这个数不能直接当作持仓亏损比例。']
  ];
  const pairs=[
    ['601857','601111','一次增产消息，分别怎么影响油气生产和航空燃油成本？'],
    ['002003','002891','两根十字线，都是开盘和收盘同价。先比较各自离前低多远，再翻到第 5 天。'],
    ['603338','603069','同一天出现向下缺口。先找前一个交易日的最低价，再观察后面 5 天的最高价。'],
    ['600529','603208','两只股票都放量了。比较今天的成交量与前 5 日均量，再看实体长短。'],
    ['000811','000665','盘中冲高，收盘离最高点有多远？用百分比比较两只价格不同的股票。']
  ];
  const external=(url,title)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${title} ↗</a>`;
  function context(stock,samples,date){
    const code=stock.symbol.slice(2);
    const pair=pairs.find(p=>p.includes(code));
    docs.hidden=!pair;
    if(!pair){docs.replaceChildren();return;}
    let content='';
    if(code==='000665'){
      const items=announcements.filter(([day])=>day<=date&&day>=stock.rows[0][0]).slice(-5);
      content=`<h3>这一天能看到哪些公告？</h3><p>截至 ${date} 的选录公告，最多显示最近 5 份，按披露日期排列。同一天的文件可能在盘后才出现，不能假设下单前就已读到。</p>
        ${items.length?items.map(([day,id,title,summary])=>`<div class="rp-event"><time>${day}</time>
        ${external('https://static.cninfo.com.cn/finalpage/'+day+'/'+id+'.PDF',title)}<span>${summary}</span></div>`).join(''):'<p>这个日期之前，本节还没有选录公告。</p>'}
        <div class="hs-refs">换个时间练习
        ${['2022-01-21','2024-12-19','2025-03-13','2025-11-17','2026-01-14','2026-11-16'].filter(d=>d!==entry[0]).map(d=>`<a href="#history/000665/candle/${d}">${d} →</a>`).join('')}</div>`;
    }else if(pair===pairs[0]){
      content=`<h3>油价与两家公司的利润</h3><p>中国石油既有开采业务也有炼化业务，中国国航需要采购航油。比较收入和成本，再查运输需求、汇率等其他因素。同一天的股价变化不能单独证明因果。</p>
        <div class="hs-refs">
        ${date>='2025-05-03'?external('https://www.opec.org/pr-detail/563-03-may-2025.html','5 月 3 日增产计划') : ''}
        ${date>='2025-04-01'?external('https://webresource.airchina.com.cn/airchinacms/2/upload/resources/file/10109.pdf#page=42','中国国航 2024 年报')+external('https://www.petrochina.com.cn/petrochina/rdxx/202503/b8750418435d4da380a6b13d5725ebe9/files/4ed3388fde7b4f4a922b2de43d6225d6.pdf#page=15','中国石油 2024 年报'):''}</div>`;
    }
    const other=samples.find(s=>s.symbol.endsWith(pair[code===pair[0]?1:0]));
    docs.innerHTML=content+`<div class="rp-pair"><div><b>对照练习</b>　${pair[2]}</div><a href="#history/${other.symbol.slice(2)}/candle/${other.anchor}">看${other.name} →</a></div>`;
  }
  return {update(stock,samples,start,shown,step){
    entry=stock.rows[start];current=stock.rows[shown];
    const id=stock.symbol+entry[0];
    context(stock,samples,current[0]);
    box.hidden=step!==4;
    if(identity!==id){identity=null;box.replaceChildren();}
    if(box.hidden)return;
    if(!identity){mount();identity=id;}
    visible=stock.rows.slice(start,shown+1);
    const remaining=stock.rows.length-start-1;
    const days=[0,1,5,20,60,120].filter(n=>n<=remaining);
    if(!days.includes(remaining))days.push(remaining);
    $('#rp-days').innerHTML=days.map(n=>`<button data-move="${n}" aria-pressed="${shown===start+n}">${n===remaining&&remaining>0?'至 '+stock.rows.at(-1)[0]:n?'第 '+n+' 天':'当天'}</button>`).join('')+
      `<button data-move="${shown-start+1}" class="rp-next" ${shown===stock.rows.length-1?'disabled':''}>再看一天 →</button><small>按交易日计算</small>`;
    calculate();
  }};
}

// Render only the closes already revealed in the exercise.
function lessonBalanceChart(visible,cost,count,balance){
  if(visible.length<2)return '';
  const values=visible.map(r=>(r[4]-cost)*count+balance);
  const low=Math.min(0,...values),high=Math.max(0,...values);
  const x=i=>8+284*i/(values.length-1);
  const y=v=>high===low?56:10+92*(high-v)/(high-low);
  const curve=values.map((v,i)=>[x(i),y(v)].join(',')).join(' ');
  const first=values.findIndex(v=>v<0);
  const start=visible[0][0].slice(5),end=visible.at(-1)[0].slice(5);
  const label=first<0?'这段时间内，收盘时累计盈亏没有转负。':`${visible[first][0]} 是图中第一个累计亏损的收盘日。`;
  const price=(cost-balance/count)/100;
  const threshold=price>0?`以这组数字计算，股价每跌 1 分，账面就少 ${(count/100).toFixed(2)} 元。收盘价低于约 ${price.toFixed(2)} 元时，这笔浮亏就超过此前盈利。`:'按这组数字，此前盈利已达到或超过假设投入的金额。';
  return `<div class="rp-trend"><div><b>每天收盘后的累计盈亏</b><small>虚线为 0 元${first>=0?'，橙点标出首次转负':''}</small>
    <svg viewBox="0 0 300 128" role="img" aria-label="累计盈亏。${label}">
      <path d="M8 ${y(0)} H292" fill="none" stroke="#698375" stroke-dasharray="4 4"/>
      <polyline fill="none" stroke="#165644" points="${curve}" stroke-width="2.2" stroke-linejoin="round"/>
      ${values.map((v,i)=>values.length<10||i===0||i===values.length-1||i===first?`<circle cx="${x(i)}" cy="${y(v)}" r="${i===first?4:2.7}" fill="${i===first?'#c16b12':'#185d4c'}"><title>${visible[i][0]} · ${(v/100).toFixed(2)} 元</title></circle>`:'').join('')}
      <text x="8" y="122">${start}</text><text x="292" y="122" text-anchor="end">${end}</text>
    </svg></div>
    <div><p>${threshold}</p><p>这段时间按收盘价算，累计盈亏最低为 ${(Math.min(...values)/100).toFixed(2)} 元。换一个股数，再观察这条线和 0 元的位置。</p></div></div>`;
}
