(() => {
  'use strict';
  const root=document.querySelector('#realLab');
  if(!root)return;
  const $=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
  const F=n=>n.toFixed(2),sign=n=>n>0?'+':'',pct=n=>sign(n)+F(n)+'%';
  const modes=['candle','volume','levels','ma','review'];
  const labels=['读 K 线','看量','找位置','学指标','复盘'];
  const tools={ma:'均线',macd:'MACD',kdj:'KDJ',rsi:'RSI',boll:'布林线'};
  const indicators={
    ma:[['ma5','MA5'],['ma10','MA10'],['ma20','MA20']],
    macd:[['dif','DIF'],['dea','DEA'],['hist','柱值']],
    kdj:[['k','K'],['d','D'],['j','J']],
    rsi:[['rsi','RSI 14']],
    boll:[['upper','上轨'],['ma20','中轨'],['lower','下轨']]
  };
  const names=['看开盘与收盘','对照前 5 日均量','标出前 20 日高低点','学习技术指标','逐日揭晓'];
  let samples,stock,step=0,mode='candle',start,origin,shown,series,geometry,note,answers=new Map(),forecast;
  const lessonDay=()=>series[start];
  const getNote=s=>caseNotes[s.symbol+'-'+s.anchor]||caseNotes[s.symbol];
  const group=i=>i<4?0:i<8?1:2;
  let category=0;
  let replay,markHubei,openCases,inspect;
  function showCards(){
    const query=$('#hs-find').value.trim().normalize('NFKC').toLowerCase();
    let matches=0;
    all('[data-case]').forEach((el,i)=>{
      const s=samples[i],g=getNote(s);
      el.hidden=query?![s.name,s.symbol,g.sector,g.skill,s.anchor,s.rows.length>300?'2025 2026 月度高点':''].join(' ').toLowerCase().includes(query):group(i)!==category;
      if(!el.hidden)matches++;
      el.setAttribute('aria-pressed',String(samples[i]===stock));
    });
    all('[data-category]').forEach((b,i)=>b.setAttribute('aria-pressed',String(!query&&category===i)));
    $('#hs-none').hidden=!!matches;
  }
  function mount(){
    root.innerHTML=`
      <dialog id="case-sheet" class="sheet-modal" aria-labelledby="case-title">
        <div class="sheet-head"><h2 id="case-title">选择股票案例</h2><button class="sheet-close" aria-label="关闭股票案例" autofocus></button></div>
        <div class="sheet-body">
          <div class="hs-find"><label><svg aria-hidden="true"><use href="#search"/></svg>
            <input type="search" id="hs-find" maxlength="32" autocomplete="off" placeholder="名称、代码或形态" aria-label="在案例中搜索股票、代码和形态"></label>
            <button id="hs-recall" aria-expanded="false">查旧股票</button>
          </div>
          <div id="hs-local" hidden></div>
          <div class="hs-groups" role="group" aria-label="案例分组">
            <button data-category="0">入门四课</button><button data-category="1">热点对照</button><button data-category="2">细分行业</button>
          </div>
          <p id="hs-none" hidden>案例库里没有匹配项。<button data-clear>清除搜索</button></p>
          <div class="hs-cases" role="group" aria-label="历史案例">${samples.map((s,i)=>`<button data-case="${i}">
            <span class="case-info"><strong>${s.name}</strong> <span>${s.symbol.slice(2)}</span>
              <small>${s.rows.length>300?'四段走势 · 2025 至 2026':getNote(s).skill+' · '+s.anchor.replaceAll('-','.')}</small></span>
            ${caseLine(s)}
            <svg class="case-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 5 5L20 6"/></svg>
          </button>`).join('')}</div>
          <small class="sheet-note">小图为截至案例日的历史收盘走势，最多展示 30 个交易日。</small>
        </div>
      </dialog>
      <dialog id="day-sheet" class="sheet-modal" aria-labelledby="day-title">
        <div class="sheet-head"><h2 id="day-title">湖北广电 · 历史片段</h2><button class="sheet-close" aria-label="关闭历史片段" autofocus></button></div>
        <div class="sheet-body"><div id="hb-days" hidden></div></div>
      </dialog>
      <div class="hs-grid">
        <div class="hs-board">
          <div class="hs-cap"><div><h2 id="hs-name"></h2><span id="hs-code"></span></div>
            <button id="case-open" aria-haspopup="dialog" aria-controls="case-sheet"><svg aria-hidden="true"><use href="#search"/></svg>换股票</button>
          </div>
          <div id="hs-values"></div>
          <div class="hs-bar" role="group" aria-label="看线步骤">${labels.map((s,i)=>`<button data-stage="${i}" title="${names[i]}">${s}</button>`).join('')}</div>
          <div id="hs-tabs" role="group" aria-label="在本段行情切换指标">${Object.entries(tools).map(([v,n])=>`<button data-indicator="${v}">${n}</button>`).join('')}</div>
          <div id="hs-legend"></div>
          <div id="hs-chart" tabindex="0" role="group" aria-label="历史日线图，按住横移查看行情，按左右键切换复盘起点"></div>
          <div class="hs-time">
            <button id="hs-earlier" aria-label="前一交易日"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>
            <label class="hs-date"><svg aria-hidden="true"><use href="#calendar"/></svg><span id="hs-day-label"></span><select id="hs-days" aria-label="选择复盘起点"></select></label>
            <button id="hs-later" aria-label="后一交易日"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>
            <button id="hs-reset">回到案例日</button>
          </div>
          <div class="hs-caption" id="hs-caption"></div>
          <div id="hs-check"><a id="hs-cutoff"></a><a id="hs-company">近期同行对比 ›</a></div>
          <button id="day-open" aria-haspopup="dialog" aria-controls="hb-days" hidden>四段历史走势与每月高点 <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>
        </div>
        <div class="hs-panel" id="hs-lesson"></div>
        <section id="hs-replay" hidden></section>
        <section id="hs-docs" hidden></section>
      </div>
      <details class="hs-sources">
        <summary>查看数据来源、计算方法与局限</summary>
        <div id="hs-source"></div>
        <p>使用历史实际成交价，未复权。涨跌幅按相邻两个交易日收盘价计算，首日不计算。案例区间经过选择，不跨越会影响相邻涨跌幅的分红送转日。未模拟税费、资金流和具体买卖成交。非实时行情，样本无法证明方法有效。</p>
        <p>图中均线和布林线包含当天收盘。布林线取 20 日总体标准差的两倍。前 5 日均量和前 20 日高低点均不包含当天。MACD 用首日收盘作指数均线初值，DEA 初值为 0，柱值为 DIF 与 DEA 差值的两倍。KDJ 从第 9 天开始，以 50 为 K、D 初值，两次平滑均给新值 1/3 权重。RSI 用最初 14 个涨跌幅度的简单平均初始化，再按 Wilder 方法平滑。各软件起算时间、复权和参数不同，数值可能有差异。</p>
        <p>个股样本保留最初 20 天作为计算基础，从第 21 天起可选复盘日。窗口随屏幕宽度缩放，早期均线和指标仍使用画面左侧未显示的历史数据。每个交易日仅使用当时已发生的价格和成交量。</p>
        <div class="hs-refs">
          <a href="https://www.schwab.com/learn/story/use-support-and-resistance-to-read-stock-charts">支撑和压力 ↗</a>
          <a href="https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/macd">MACD ↗</a>
          <a href="https://qhweb.eastmoney.com/help/2272411.html">KDJ ↗</a>
          <a href="https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/rsi">RSI ↗</a>
          <a href="https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/bollinger-bands">布林线 ↗</a>
        </div>
      </details>`;
    all('.hs-refs a').forEach(e=>{e.target='_blank';e.rel='noopener noreferrer';});
    $('#hs-find').oninput=()=>{
      if(!$('#hs-local').hidden)$('#hs-recall').click();
      showCards();
    };
    markHubei=hubeiSessions($('#hb-days'),samples);
    replay=makeReplay($('#hs-replay'),$('#hs-docs'));
    oldStockLookup($('#hs-local'),$('#hs-recall'),samples);
    const library=$('#case-sheet');
    openCases=attachSheet(library,$('#case-open'),()=>{
      category=group(samples.indexOf(stock));
      $('#hs-find').value='';
      showCards();
    });
    attachSheet($('#day-sheet'),$('#day-open'));
    library.addEventListener('close',()=>{
      if(!$('#hs-local').hidden)$('#ls-close').click();
      if(location.hash==='#history/lookup')saveLocation();
    });
    library.addEventListener('click',e=>{if(e.target.closest('#ls-list a'))library.close();});
    root.addEventListener('click',event=>{
      const b=event.target.closest('button');
      if(!b||b.disabled)return;
      const t=b.dataset;
      if(t.day){
        const target=samples.find(s=>s.symbol==='sz000665'&&s.rows.some(r=>r[0]===t.day));
        if(!target)return;
        if(stock!==target)choose(target);
        setDay(stock.rows.findIndex(r=>r[0]===t.day),true);
        $('#hb-days details').open=false;
        $('#day-sheet').close();focusChart();
        return;
      }
      if(t.category!=null||t.clear!=null){
        $('#hs-find').value='';
        if(t.category!=null)category=Number(t.category);
        showCards();return;
      }
      if(t.case!=null){
        library.close();
        choose(samples[Number(t.case)]);
        saveLocation();focusChart();return;
      }
      if(t.practice!=null){
        if(step!==4)go(4);$('#hs-replay').scrollIntoView();return;
      }
      if(t.evidence!=null){$('#hs-docs').scrollIntoView();return;}
      if(t.yesterday!=null){setDay(start-1,true);go(4);focusChart();return;}
      if(t.move!=null){
        shown=Math.min(stock.rows.length-1,start+Number(t.move));render();
        $('#hs-replay').scrollIntoView({block:'nearest'});return;
      }
      if(b.classList.contains('hs-open-lesson')){$('#hs-lesson').scrollIntoView();return;}
      if(b.classList.contains('hs-to-plot')){focusChart();return;}
      if(t.stage!=null){go(+t.stage);return;}
      if(t.indicator){go(3,t.indicator);return;}
      if(t.answer!=null){answers.set(mode,Number(t.answer));lesson();return;}
      if(t.forecast!=null){forecast=Number(t.forecast);lesson();return;}
      if(t.reveal!=null){
        shown=Math.min(stock.rows.length-1,Number(t.reveal)===1?shown+1:start+5);
        render();
        focusChart();return;
      }
      if(t.forward!=null){go(step+1);focusChart();return;}
      if(t.backward!=null){go(step-1);focusChart();return;}
      if(t.restart!=null){setDay(start,true);focusChart();return;}
      if(t.again!=null){shown=start;forecast=undefined;render();return;}
      if(t.proceed!=null){choose(samples[(samples.indexOf(stock)+1)%samples.length]);saveLocation();root.scrollIntoView();return;}
      if(b.id==='hs-reset')setDay(origin,true);
      if(b.id==='hs-earlier')setDay(start-1);
      if(b.id==='hs-later')setDay(start+1);
    });
    $('#hs-days').onchange=e=>setDay(Number(e.target.value));
    const host=$('#hs-chart');
    inspect=chartReader(host,()=>({geometry,series,step}),showQuote,setDay);
    host.onkeydown=e=>{
      if(step===4)return;
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();setDay(start+(e.key==='ArrowLeft'?-1:1));
      }
    };
    if(window.ResizeObserver)new ResizeObserver(()=>{if(host.clientWidth&&series)paint();}).observe(host);
    else window.addEventListener('resize',()=>{if(series)paint();});
  }
  function focusChart(){
    if($('.hs-board').getBoundingClientRect().top<0)window.scrollTo(0,0);
  }
  function choose(candidate){
    stock=candidate||samples[0];
    note=getNote(stock);
    category=group(samples.indexOf(stock));
    $('#hs-find').value='';
    showCards();
    origin=stock.rows.findIndex(v=>v[0]===stock.anchor);
    const sym=stock.symbol;
    const spans=stock.rows.length>300?[['2024-08-20','2024-12-31'],['2025-01-02','2025-12-31'],['2026-01-05','2026-12-25']]:[[stock.rows[0][0],stock.rows.at(-1)[0]]];
    const refs=spans.map(([first,last])=>`<a href="https://web.ifzq.gtimg.cn/appstock/app/kline/kline?param=${sym},day,${first},${last},300,">腾讯 · ${spans.length>1?first.slice(0,4):'日线数据'} ↗</a>`).join('');

    const kit=document.getElementById('toKit');
    if(kit)kit.href='../kit/#stock/'+sym.slice(2);
    $('#hs-name').textContent=stock.name;
    $('#hs-code').textContent=sym.slice(2)+' · '+note.sector;
    $('#hs-days').replaceChildren(...stock.rows.slice(20).map(([day],i)=>new Option(day,i+20)));
    $('#hs-source').innerHTML=`<p>${stock.name} · ${stock.rows[0][0]} 至 ${stock.rows.at(-1)[0]}，共 ${stock.rows.length} 个交易日。以新浪财经日线的股数为准，按万股展示。腾讯逐日核对开、高、低、收和按单位换算后的成交量，按手记录时允许不足一手的取整差异。</p>
      <div class="hs-refs"><a href="https://finance.sina.com.cn/realstock/company/${sym}/nc.shtml">新浪财经 · ${stock.name} ↗</a>${refs}<a href="https://github.com/siempre-2004/stock-desk/blob/main/tools/verify_history.py">核对脚本 ↗</a><a href="./history.json?v=5">课程数据 ↗</a></div>`;
    all('#hs-source a').forEach(e=>{e.target='_blank';e.rel='noopener noreferrer';});
    setDay(origin,true,false);
  }
  function saveLocation(){
    if(!root.closest('.lesson').hidden){
      const suffix=stock.rows[start][0]===stock.anchor&&samples.find(s=>s.symbol===stock.symbol)===stock?'':'/'+stock.rows[start][0];
      history.replaceState(null,'','#history/'+stock.symbol.slice(2)+'/'+mode+suffix);
    }
  }
  function setDay(i,reset=false,remember=true){
    start=Math.max(20,Math.min(stock.rows.length-1,i));
    if(caseNotes[stock.symbol+'-'+stock.rows[start][0]])origin=start;
    shown=start;answers.clear();forecast=undefined;
    if(reset){step=0;mode=modes[0];}
    if(remember)saveLocation();
    render();
  }
  function go(stage,which){
    step=stage;
    mode=which||modes[step];
    saveLocation();
    shown=start;forecast=undefined;
    render();
  }
  function paint(){
    inspect.reset();
    geometry=paintSession($('#hs-chart'),series,mode,start);
    if(step===4)$('#hs-caption').textContent=(geometry.first>start?'复盘起点已在画面左侧之外。':'竖虚线标出起点。')+'未揭晓的交易日不会参与绘图或指标计算。';
  }
  function showQuote(r,preview=false){
    const cls=r.change>0?'hs-red':r.change<0?'hs-green':'';
    const stats=[['开盘',r.o],['最高',r.h],['最低',r.l],['昨收',r.prev],['量 / 万股',r.v]];
    $('#hs-values').innerHTML=`<div class="hs-price"><strong class="${cls}">${F(r.c)}</strong><b class="${cls}">${r.change==null?'—':pct(r.change)}</b>
      <span>${r.date} 收盘<small>${preview?'查阅中':'历史日线'} · 不复权</small></span></div>
      <div class="hs-stats">${stats.map(([k,v])=>`<span>${k}<b>${v==null?'—':F(v)}</b></span>`).join('')}</div>`;
    const amount=v=>Number.isFinite(v)?F(v):'—';
    let legend='';
    if(mode==='volume')legend=r.base?'前 5 日均量 '+F(r.base)+' 万股　当日为均量的 '+F(r.v/r.base)+' 倍':'此前交易日不足 5 天';
    if(mode==='levels')legend='前 20 日　前高 '+amount(r.top)+'　前低 '+amount(r.bottom);
    if(step===4)legend='复盘起点 '+lessonDay().date+'　已揭晓 '+(shown-start)+' 个交易日';
    if(step===3)legend=indicators[mode].map(([key,title],i)=>`<span class="hs-ink${mode==='rsi'?1:i}">${title} ${amount(r[key])}</span>`).join('');
    $('#hs-legend').innerHTML=legend;
    $('#hs-legend').hidden=!legend;
  }
  function render(){
    series=stockLessonSeries(stock.rows.slice(0,shown+1));
    const r=series.at(-1);
    all('[data-stage]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===step)));
    all('[data-indicator]').forEach(b=>b.setAttribute('aria-pressed',String(mode===b.dataset.indicator)));
    $('#hs-tabs').hidden=step!==3;
    $('#hs-earlier').disabled=start===20;
    $('#hs-later').disabled=start===stock.rows.length-1;
    $('#hs-days').value=start;
    $('#hs-day-label').textContent=lessonDay().date.replaceAll('-','.');
    const code=stock.symbol.slice(2),day=stock.rows[shown][0];
    $('#hs-cutoff').href='../stock/#'+code+'/'+day;
    $('#hs-cutoff').textContent='核对 '+day+' 的 K 线与消息 ›';
    $('#hs-company').href='../tear/#'+code+'/5';
    $('#hs-reset').hidden=start===origin&&step===0;
    showQuote(r);
    if(step!==4)$('#hs-caption').innerHTML='<span>长按滑动查价，轻点切换日期。</span><button class="hs-open-lesson">看讲解 ↓</button>';
    $('#day-open').hidden=stock.symbol!=='sz000665';
    markHubei(stock,lessonDay().date);
    replay.update(stock,samples,start,shown,step);
    paint();lesson();
  }
  function lesson(){
    const dayNote=caseNotes[stock.symbol+'-'+lessonDay().date];
    const caseDay=start===origin||!!dayNote;
    note=dayNote||getNote(stock);
    const guide=$('#hs-lesson');
    const page=`<div class="hs-progress">第 ${step+1} 步 / 5 <button class="hs-to-plot">回看图 ↑</button><span>${caseDay?'案例日':'自由练习'} · ${lessonDay().date}</span></div>`;
    if(step===4){guide.innerHTML=page+review(caseDay);return;}
    const g=makeReading(step,mode,series,caseDay?note:null);
    const q=g.quiz,a=answers.get(mode);
    const inset=step===0?candleInset(lessonDay()):'';
    const choices=q?`<h4>${q.ask}</h4>
        <div class="hs-answers">${q.choices.map((choice,j)=>`<button data-answer="${j}" aria-pressed="${a===j}" class="${a===j?(j===q.correct?'pass':'attempt'):''}">${choice}</button>`).join('')}</div>
        <div aria-live="polite">${a!=null?`<p class="hs-feedback">${a===q.correct?'对了。':'再核对一下。'}${q.reason}</p>`:''}</div>`:'';
    const extra=`<p>${g.result}</p><p>${g.extra}</p>`;
    const source=caseDay&&stock.symbol==='sz300750'&&step===0?'<a class="hs-jump" href="#fundamentals">对照宁德时代年报 →</a>':'';
    const body=q&&a==null&&step!==3?`<details><summary>看计算提示</summary>${extra}</details>`:extra;
    const jump=step===0?'<div class="hs-actions"><button data-practice>按买入价复盘 ↓</button>'+(!$('#hs-docs').hidden?'<button data-evidence>当时的资料 ↓</button>':'')+(start>20?'<button data-yesterday>退回前一天</button>':'')+'</div>':'';
    guide.innerHTML=page+`<h3>${g.title}</h3><p>${g.intro}</p>${source}${jump}${inset}${choices}${body}
        ${step===3?'<p class="hs-tip">在图上方切换指标，日期保持不变。</p>':''}
        <div class="hs-controls">${step?'<button data-backward>上一步</button>':'<a class="hs-jump" href="#chart">先学基础</a>'}
          <button data-forward class="hs-primary">下一步 · ${labels[step+1]} →</button></div>`;
  }
  function review(caseDay){
    const r=lessonDay(),future=series.slice(start+1,start+6),n=future.length;
    const left=stock.rows.length-start-1;
    const change=day=>100*(day.c/r.c-1);
    let html=`<h3>把自己的判断和走势对照</h3><p>以 ${r.date} 收盘的 ${F(r.c)} 元为起点。先猜下一交易日的收盘价会怎样，再揭晓价格。这里检验的是判断依据。</p>`;
    html+='<button class="hs-linkto" data-practice>比较买入价与盈亏 ↓</button>';
    if(!left)return html+'<p>已到样本最后一天。请选择更早的日期，或切换股票案例。</p><button class="hs-primary" data-proceed>下一个案例 →</button>';
    if(shown-start>5)html+=`<p>日线图和下方试算已更新到第 ${shown-start} 个交易日。这里保留前 5 天，用来检查最初的判断。</p>`;
    const positions=['低于起点','持平','高于起点','还无法判断'];
    if(!n)html+=`<div class="hs-answers">${positions.map((t,i)=>`<button data-forecast="${i}" aria-pressed="${forecast===i}">${t}</button>`).join('')}</div>`;
    else{
      const answer=Math.sign(future[0].c-r.c)+1;
      const result=forecast===undefined||forecast===3?'':forecast===answer?'和你的判断一致。':'和你的判断不同。';
      html+=`<p class="hs-feedback">${forecast!==undefined?'你的选择是“'+positions[forecast]+'”。':''}下一交易日收盘${positions[answer]}。${result}</p>
        <div class="hs-results"><div><span>交易日</span><span>收盘价 / 元</span><span>较起点</span></div>
        ${future.map(d=>`<div><span>${d.date.slice(5)}</span><span>${F(d.c)}</span><b class="${d.c>r.c?'hs-red':d.c===r.c?'':'hs-green'}">${pct(change(d))}</b></div>`).join('')}</div>`;
      if(caseDay)html+=`<p>${note.recap}</p>`;
      if(n>=5){
        const high=Math.max(...future.map(d=>d.h)),low=Math.min(...future.map(d=>d.l));
        html+=`<p>随后 5 个交易日最高 ${F(high)} 元，最低 ${F(low)} 元。第 5 天收盘较起点 ${pct(change(future[4]))}。${caseDay?note.end:''}</p>`;
      }
    }
    const count=Math.min(5,left);
    html+=`<div class="hs-controls">${n<count?'<button class="hs-primary" data-reveal="1">揭晓下一天 →</button>':''}
      ${n+1<count?`<button data-reveal="5">看到第 ${count} 天</button>`:''}
      ${n===count?'<button data-proceed class="hs-primary">下一个案例 →</button>':''}
      ${n?'<button data-again>重来</button>':'<button data-backward>上一步</button>'}</div>
      <p class="hs-tip">这里只比较收盘价，不假设你能按这个价格成交。看过这段历史之后再选答案，不能用于测试预测能力。</p>`;
    return html;
  }
  function fromHash(){
    const [,code,requested,chosenDate]=location.hash.split('/');
    if(code==='lookup'){
      choose(samples[0]);
      openCases();
      if($('#hs-local').hidden)$('#hs-recall').click();
      $('#hs-local').scrollIntoView({block:'start'});return;
    }
    if(code==='sectors'){choose(samples[8]);openCases();return;}
    const match=samples.filter(s=>s.symbol.slice(2)===code);
    choose(match.find(s=>s.rows.some(r=>r[0]===chosenDate))||match[0]);
    const dateIndex=stock.rows.findIndex(v=>v[0]===chosenDate);
    if(dateIndex>=20)setDay(dateIndex,false,false);
    if(Object.hasOwn(tools,requested))go(3,requested);
    else if(modes.includes(requested))go(modes.indexOf(requested));
  }
  function sync(){
    if(!samples||(!location.hash.startsWith('#history')&&location.hash))return;
    fromHash();
  }
  async function load(){
    try{
      const response=await fetch('./history.json?v=5');
      if(!response.ok)throw Error('Missing history');
      const data=await response.json();
      if(!Array.isArray(data)||!data.length||!data.every(s=>getNote(s)&&/^(sh|sz)\d{6}$/.test(s.symbol)&&/^[\u3400-\u9fff]+$/.test(s.name)&&
        s.rows.length>25&&s.rows.every(([dt,...vs])=>/^\d{4}-\d\d-\d\d$/.test(dt)&&vs.length===5&&vs.every(v=>Number.isSafeInteger(v)&&v>0))&&
        s.rows.findIndex(r=>r[0]===s.anchor)>=20))throw Error('Invalid history');
      samples=data;mount();
      if(root.closest('.lesson').hidden)choose(samples[0]);else fromHash();
      window.addEventListener('hashchange',sync);
    }catch(error){
      console.error(error);
      root.innerHTML='<p>暂时无法读取历史数据。<button class="hs-primary">重新加载</button>　<a href="#chart">先学 K 线入门 →</a></p>';
      $('button').onclick=()=>location.reload();
    }
  }
  load();
})();
