/* A snapshot of aligned end-of-day closes. Never label this as a live quote. */
(() => {
  const {node,icon,sheet}=window.Desk;
  const $=id=>document.getElementById(id);
  const names={sh000001:'上证指数',sz399001:'深证成指',sz399006:'创业板指'};
  const codes=Object.keys(names);
  const modal=sheet('indexSheet','指数收盘');
  const percent=n=>(n>0?'+':'')+n.toFixed(2)+'%';
  const fixed=n=>n.toFixed(2);
  const tone=n=>n>0?'positive':n<0?'negative':'';
  const date=d=>d.slice(5).replace('-','/');
  let batch,selected,period=20;
  function line(points,w,h,pad=3) {
    const low=Math.min(...points),high=Math.max(...points),span=(high-low)||1;
    const x=i=>i*w/(points.length-1);
    const y=n=>high===low?h/2:pad+(high-n)*(h-pad*2)/span;
    const path=points.map((v,i)=>(i?'L':'M')+fixed(x(i))+' '+fixed(y(v))).join(' ');
    return {path,x,y,low,high};
  }
  function ink(id,path,w,h){
    return `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="currentColor" stop-opacity=".21"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/></linearGradient></defs>
      <path d="${path}L${w} ${h}H0Z" fill="url(#${id})" stroke="none"/>
      <path d="${path}" vector-effect="non-scaling-stroke" stroke-width="1.6"/>`;
  }
  function show(index){
    selected=index;
    modal.label.textContent=names[index]+' · '+index.slice(2);
    modal.body.innerHTML=`<div class="q-price" aria-live="polite"></div><div class="q-period channels" role="group" aria-label="显示交易日数量"></div>
      <div class="q-plot" role="slider" aria-label="逐日查看收盘点位" tabindex="0"></div>
      <div class="q-stats"></div>
      <p class="fine">沿图左右滑动或按方向键查收盘点位。涨跌幅按相邻交易日收盘计算。</p>
      <p class="fine">仅展示新浪财经与腾讯行情核对一致的日线，非实时。收盘数据截至 ${batch.days.at(-1)}。</p>
      <a class="source-url" target="_blank" rel="noopener noreferrer" href="https://finance.sina.com.cn/realstock/company/${index}/nc.shtml">新浪财经行情 ${icon('link')}</a>`;
    const periods=modal.body.querySelector('.q-period');
    for(const n of [5,10,20,30].filter(v=>v<batch.days.length)){
      const b=node('button','',n+' 日');
      b.dataset.period=n;b.onclick=()=>{period=n;draw();};
      periods.append(b);
    }
    draw();modal.open();
  }
  function draw(){
    const body=modal.body,host=body.querySelector('.q-plot');
    const all=batch.closes[selected],days=batch.days.slice(-period),closes=all.slice(-period);
    const offset=all.length-closes.length,last=closes.length-1;
    const width=330,height=156;
    const {x,y,path,high,low}=line(closes,width,height,11);
    body.querySelectorAll('[data-period]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.period===period)));
    const cumulative=100*(closes[last]/all[offset-1]-1);
    body.querySelector('.q-stats').innerHTML=`<span>${period} 日涨跌<b class="${tone(cumulative)}">${percent(cumulative)}</b></span><span>最高收盘<b>${fixed(high)}</b></span><span>最低收盘<b>${fixed(low)}</b></span>`;
    host.innerHTML=`<svg viewBox="-5 0 340 162" class="${tone(cumulative)}" aria-hidden="true">
      <path d="M0 10H330M0 78H330M0 146H330" stroke="var(--line)" stroke-width=".8" stroke-dasharray="3 4"/>
      ${ink('index-area',path,width,height)}
      <g class="cursor"><path d="M0 0V156" stroke-dasharray="3 3" stroke="var(--muted)" stroke-width="1"/><circle r="4" fill="currentColor" stroke="var(--card)" stroke-width="2"/></g>
      </svg><div class="axis"><span>${date(days[0])}</span><span>${date(days[Math.floor(last/2)])}</span><span>${date(days[last])}</span></div>`;
    host.setAttribute('aria-valuemin',0);host.setAttribute('aria-valuemax',last);
    const cursor=host.querySelector('.cursor');
    let at;
    function inspect(i){
      i=Math.min(last,Math.max(0,i));
      if(at===i)return;
      at=i;
      const price=closes[i],prev=all[offset+i-1],delta=price-prev,pct=percent(delta/prev*100);
      body.querySelector('.q-price').innerHTML=`<span>${days[i]} 收盘</span><strong class="${tone(delta)}">${fixed(price)}</strong><b class="${tone(delta)}">${delta>0?'+':''}${fixed(delta)}　${pct}</b>`;
      cursor.setAttribute('transform','translate('+x(i)+' 0)');
      cursor.querySelector('circle').setAttribute('cy',y(price));
      host.setAttribute('aria-valuenow',i);host.setAttribute('aria-valuetext',days[i]+' 收盘 '+fixed(price)+' 点，'+pct);
    }
    const seek=e=>{
      const r=host.getBoundingClientRect();
      inspect(Math.round(((e.clientX-r.left)*340/r.width-5)*last/width));
    };
    host.onpointerdown=e=>{if(e.isPrimary&&e.button===0){host.setPointerCapture(e.pointerId);seek(e);}};
    host.onpointermove=e=>{if(host.hasPointerCapture(e.pointerId))seek(e);};
    host.onkeydown=e=>{
      const shift={ArrowLeft:at-1,ArrowRight:at+1,ArrowUp:at+1,ArrowDown:at-1,Home:0,End:last};
      if(Object.hasOwn(shift,e.key)){e.preventDefault();inspect(shift[e.key]);}
    };
    inspect(last);
  }
  window.drawMarket=(data,stamp)=>{
    const valid=data?.days?.length>=21&&data.days.length<=31&&data.days.every((d,i)=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<=stamp.slice(0,10)&&(!i||data.days[i-1]<d))&&
      codes.every(c=>Array.isArray(data.closes?.[c])&&data.closes[c].length===data.days.length&&data.closes[c].every(p=>Number.isFinite(p)&&p>0));
    if(!valid&&!batch){$('quotes').hidden=true;$('marketStamp').textContent='资讯更新';return;}
    if(!valid||data.days.at(-1)<(batch?.days.at(-1)||''))return;
    batch=data;
    period=period<data.days.length?period:20;
    const last=batch.days.at(-1),d=new Date(last+'T12:00:00+08:00');
    const stale=Date.now()-d.getTime()>4*86400000;
    $('marketStamp').textContent=(last.slice(0,4)!==stamp.slice(0,4)||stale?last:date(last))+' 收盘';
    $('marketStamp').append(node('small','',stale?'历史数据':'20 日走势'));
    $('quotes').hidden=false;
    $('quotes').replaceChildren(...codes.map(code=>{
      const points=batch.closes[code].slice(-20),price=points.at(-1),delta=price/points.at(-2)-1;
      const b=node('button','quote '+tone(delta));
      b.setAttribute('aria-haspopup','dialog');
      const pct=percent(delta*100);
      b.setAttribute('aria-label',names[code]+' '+last+' 收盘 '+fixed(price)+'，当日涨跌幅 '+pct+'，查看历史走势');
      b.innerHTML=`<span>${names[code]}</span><strong>${fixed(price)}</strong><b>${pct}</b>
        <svg aria-hidden="true" viewBox="0 0 108 28" preserveAspectRatio="none">${ink('spark-'+code,line(points,108,28).path,108,28)}</svg>`;
      b.onclick=()=>show(code);
      return b;
    }));
  };
})();
