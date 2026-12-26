'use strict';
// Draw only the disclosed time window. SVG uses CSS-pixel coordinates so that
// the rightmost candle and labels stay legible on a phone.
function paintSession(host,bars,mode,anchor){
  const w=Math.max(210,Math.floor(host.getBoundingClientRect().width));
  const compact=w<490,osc=['macd','rsi','kdj'].includes(mode);
  const x0=compact?47:54,x1=w-6,height=compact?170:242;
  const pxBottom=height+12,volBase=pxBottom+(compact?85:106),volHeight=compact?54:69;
  const oscBase=volBase+(compact?115:132),oscH=compact?78:94;
  const H=(osc?oscBase:volBase)+30;
  const view=bars.slice(-(compact?24:40)),n=view.length,step=(x1-x0)/n;
  const at=i=>x0+(i+.5)*step,bw=Math.max(2,step*.62);
  const green='var(--fall, #008364)',red='var(--rise, #ce3341)',gray='var(--muted, #777782)',ochre='var(--ma5, #a36513)',purple='var(--ma10, #7c54cb)',blue='var(--ma20, #1e73bc)';
  const color=num=>num>0?red:num<0?green:gray;
  const grid='var(--line, #e8e8ed)',last=view.at(-1),first=bars.length-n;
  let svg='';
  const line=(x,y,X,Y,stroke,more='')=>{svg+=`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${stroke}" ${more}/>`;};
  const text=(x,y,t,align='end',fill='var(--muted, #65656e)')=>{svg+=`<text x="${x}" y="${y}" text-anchor="${align}" fill="${fill}">${t}</text>`;};
  const rect=(x,y,width,h,fill,extra='')=>{svg+=`<rect x="${x}" y="${y}" width="${width}" height="${h}" fill="${fill}" ${extra}/>`;};
  const path=(field,scale,stroke,strokeWidth=1.6)=>{
    const pts=view.map((v,i)=>Number.isFinite(v[field])?at(i)+','+scale(v[field]):null).filter(Boolean);
    if(pts.length>1)svg+=`<polyline points="${pts.join(' ')}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}"/>`;
    else if(pts.length===1)svg+=`<circle cx="${pts[0].split(',')[0]}" cy="${pts[0].split(',')[1]}" r="2" fill="${stroke}"/>`;
  };
  const extent=view.flatMap(v=>[v.l,v.h]);
  const bands=mode==='boll',level=mode==='levels';
  if(level)extent.push(last.bottom,last.top);
  if(bands)extent.push(...view.flatMap(v=>[v.upper,v.lower]).filter(Number.isFinite));
  if(mode==='ma')extent.push(...view.flatMap(v=>[v.ma5,v.ma10,v.ma20]).filter(Number.isFinite));
  const lo=Math.min(...extent),hi=Math.max(...extent),pad=(hi-lo)*.085||1;
  const y=p=>pxBottom-(p-lo+pad)/(hi-lo+2*pad)*height;
  const narrowLabel=z=>z.toFixed(hi>=1000&&hi-lo>=6?0:hi<20||hi-lo<.65?2:1);
  for(let k=0;k<=4;k++){
    const p=lo-pad+(hi-lo+2*pad)*k/4;
    line(x0,y(p),x1,y(p),grid);
    text(x0-6,y(p)+4,narrowLabel(p));
  }
  rect(at(n-1)-step/2,10,step,H-37,'var(--brand)','opacity=".07"');
  const dash='stroke-dasharray="4 3"';
  const tag=(i,Y,title,fill)=>{
    const tx=Math.max(x0,Math.min(x1-66,at(i)-30));
    rect(tx,Y-12,66,17,'var(--card)','rx="3" opacity=".96"');
    text(tx+33,Y,title,'middle',fill);
  };
  const maxVol=Math.max(...view.map(x=>x.v),mode==='volume'?last.base:0);
  const vy=v=>volBase-volHeight*v/maxVol;
  line(x0,volBase,x1,volBase,grid);
  line(x0,volBase-volHeight,x1,volBase-volHeight,grid);
  text(x0,volBase-volHeight-9,'成交量 · 万股','start');
  text(x0-6,volBase-volHeight+4,Math.ceil(maxVol));
  text(x0-6,volBase,'0');
  view.forEach((v,i)=>{
    const ink=color(v.c-v.o),x=at(i);
    line(x,y(v.h),x,y(v.l),ink,'stroke-width="1.2"');
    rect(x-bw/2,y(Math.max(v.c,v.o)),bw,Math.max(1.3,Math.abs(y(v.c)-y(v.o))),ink);
    rect(x-bw/2,vy(v.v),bw,volBase-vy(v.v),ink,'opacity=".70"');
  });
  if(mode==='ma'){path('ma5',y,ochre);path('ma10',y,purple);path('ma20',y,blue);}
  if(bands){path('upper',y,ochre);path('ma20',y,purple);path('lower',y,blue);}
  if(level||mode==='volume')svg+='<g class="day-overlay">';
  if(level){
    for(const [p,caption,ink] of [[last.top,'前高',ochre],[last.bottom,'前低',blue]]){
      line(x0,y(p),x1,y(p),ink,dash);tag(0,y(p)+3,caption+' '+p.toFixed(2),ink);
    }
  }
  if(mode==='volume'){
    const base=vy(last.base);
    line(at(n-6)-step/2,base,x1,base,ochre,dash);
    text(at(n-6)-step/2-4,base+3,'前 5 日均量','end',ochre);
    rect(at(n-6)-step/2,volBase-volHeight,5*step,volHeight,ochre,'opacity=".08"');
  }
  if(level||mode==='volume')svg+='</g>';
  if(osc){
    const type=mode==='macd',kdj=mode==='kdj';
    const vals=view.flatMap(v=>type?[v.hist,v.dif,v.dea]:kdj?[v.k,v.d,v.j]:[v.rsi]).filter(Number.isFinite);
    const top=type?Math.max(.01,...vals.map(Math.abs))*1.12:Math.max(...vals,100);
    const bot=type?-top:Math.min(...vals,0);
    const axis=p=>oscBase-oscH*(p-bot)/(top-bot);
    const ticks=type?[top,0,bot]:kdj?[80,50,20]:[70,50,30];
    text(x0,oscBase-oscH-9,type?'MACD · 12 / 26 / 9':kdj?'KDJ · 9 / 3 / 3':'RSI · 14','start');
    for(const t of ticks){
      line(x0,axis(t),x1,axis(t),type&&t===0?'var(--muted)':grid,dash);
      text(x0-5,axis(t)+3,type?t.toFixed(1):t);
    }
    if(type){
      view.forEach((v,i)=>rect(at(i)-bw/2,axis(Math.max(0,v.hist)),bw,Math.abs(axis(v.hist)-axis(0)),color(v.hist),'opacity=".64"'));
      path('dif',axis,ochre);path('dea',axis,purple);
    }else if(kdj){path('k',axis,ochre);path('d',axis,purple);path('j',axis,blue);}
    else path('rsi',axis,purple,2);
  }
  const ai=anchor-first;
  if(ai>=0&&ai<n-1){
    line(at(ai),9,at(ai),H-26,'var(--ink)',dash);
    tag(ai,12,'起点','var(--brand)');
  }
  line(at(n-1),10,at(n-1),H-26,'var(--brand)',dash+' opacity=".65"');
  // A small end marker locates the last disclosed close without hiding the wick.
  svg+=`<circle cx="${at(n-1)}" cy="${y(last.c)}" r="3" stroke="var(--card)" stroke-width="1.4" fill="${color(last.c-last.o)}"/>`;
  const day=d=>d.slice(5).replace('-','/');
  svg+='<g class="date-axis">';
  for (const i of (compact?[0,Math.floor(n/3),Math.floor(2*n/3),n-1]:[0,.2,.4,.6,.8,1].map(f=>Math.floor(f*(n-1))))){
    text(i===n-1?x1:i===0?x0:at(i),H-7,day(view[i].date),i===n-1?'end':i===0?'start':'middle');
  }
  svg+='</g>';
  host.innerHTML=`<svg role="img" aria-label="截至 ${last.date} 的日 K 线和成交量，最近 ${n} 个交易日" viewBox="0 0 ${w} ${H}">${svg}</svg>`;
  return {x0,x1,step,first,n,y,pxBottom,w,H,mode,vy,volBase,volHeight};
}

// Zoom to that day's high/low; place the four labels apart even for a doji.
function candleInset(r){
  const gap=r.h-r.l,scale=p=>gap>0?16+(r.h-p)*104/gap:68;
  const ink=r.c>r.o?'var(--rise, #ce3341)':r.c<r.o?'var(--fall, #008364)':'var(--muted, #777782)';
  const ticks=[['最高',r.h],['最低',r.l],['开盘',r.o],['收盘',r.c]];
  const labels=ticks.map(([label,price],j)=>{
    const left=j<2,top=left?j===0:(j===2?r.o>=r.c:r.c>r.o);
    const y=left?(top?16:120):(top?39:97),x=left?100:178;
    const stem=left?139:154;
    return `<path d="M${stem} ${scale(price)} L${x} ${y} h${left?-9:9}" fill="none" stroke="var(--muted)"/>
      <text x="${left?85:192}" y="${y+4}" text-anchor="${left?'end':'start'}">${label} ${price.toFixed(2)}</text>`;
  }).join('');
  return `<div class="hs-inset">
    <svg viewBox="0 0 280 136" role="img" aria-label="当日 K 线放大图，开盘 ${r.o}，收盘 ${r.c}，最高 ${r.h}，最低 ${r.l}">
      ${labels}<path d="M139 ${scale(r.h)}V${scale(r.l)}" stroke="${ink}" stroke-width="2"/>
      <rect x="124" y="${scale(Math.max(r.o,r.c))}" width="30" height="${Math.max(1.4,Math.abs(scale(r.c)-scale(r.o)))}" fill="${ink}"/>
    </svg>
    <div>当日放大图 · 股价单位为元</div>
  </div>`;
}
