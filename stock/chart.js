/* Daily OHLC in fen, volume in shares. Aggregate only the loaded sessions. */
'use strict';
function equityChart(host,report){
  const tone=n=>n>0?'var(--rise)':n<0?'var(--fall)':'var(--muted)';
  const tint=['var(--ma5)','var(--ma10)','var(--ma20)'];
  const decimal=n=>n.toFixed(2);
  let rows=[],events=[],bars=[],period='day',study='volume',limit=60,index=0,start=0,last=0;
  let geometry,dragging=null,stamp='',replay=false,dragWindow;
  function group(r){
    const d=r[0];
    if(period==='month')return d.slice(0,7);
    if(period!=='week')return d;
    const t=new Date(d+'T00:00:00Z');
    t.setUTCDate(t.getUTCDate()-(t.getUTCDay()+6)%7);
    return t.toISOString().slice(0,10);
  }
  function calculate(anchor,strict){
    const totals=[],first=[],labels=[];
    for(const row of rows){
      const key=group(row),prev=totals.at(-1);
      if(!prev||key!==labels.at(-1)){
        labels.push(key);first.push(row[0]);totals.push(row.slice());continue;
      }
      prev[0]=row[0];prev[2]=Math.max(prev[2],row[2]);prev[3]=Math.min(prev[3],row[3]);prev[4]=row[4];prev[5]+=row[5];
    }
    bars=stockLessonSeries(totals);
    bars.forEach((v,i)=>{
      v.begin=first[i];
      v.events=events.filter(e=>e.bar>=v.begin&&e.bar<=v.date);
    });
    index=!anchor?bars.length-1:strict?bars.findLastIndex(b=>b.date<=anchor):bars.findIndex(b=>b.date>=anchor);
    if(index<0)index=bars.length-1;
    start=Math.min(Math.max(0,bars.length-limit),Math.max(0,index-Math.floor(limit/2)));
    host.setAttribute('aria-valuemax',String(bars.length-1));
    draw();
  }
  function draw(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!bars.length||w<100||h<135)return;
    const area=Math.min(84,Math.max(47,h*.20)),base=h-24,sub=base-area,foot=sub-25,top=16;
    // In replay even the Y scale, volume and indicator ranges must omit later bars.
    if(replay)start=Math.max(0,index-limit+1);
    last=replay?index:Math.min(bars.length-1,start+limit-1);
    host.dataset.through=bars[last].date;
    const slice=bars.slice(start,last+1),n=slice.length,step=(w-(w>520?66:51)-5)/n;
    const x=i=>5+(i+.5)*step,edge=5+n*step;
    const size=Math.max(.78,Math.min(16,step*.68));
    const vals=slice.flatMap(b=>period==='line'?[b.c]:[b.h,b.l,b.ma5,b.ma10,b.ma20].filter(Number.isFinite));
    const lo=Math.min(...vals),hi=Math.max(...vals),pad=Math.max(.014,(hi-lo)*.085);
    const y=p=>foot-(p-lo+pad)/(hi-lo+2*pad)*(foot-top);
    const line=(x,y,X,Y,stroke='var(--grid)',opt='')=>`<path d="M${x} ${y}L${X} ${Y}" stroke="${stroke}" ${opt}/>`;
    const rect=(x,y,w,h,fill,opt='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${opt}/>`;
    const text=(x,y,t,align='start',color='var(--muted)',opt='')=>`<text x="${x}" y="${y}" fill="${color}" text-anchor="${align}" ${opt}>${t}</text>`;
    let out=`<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false"><defs>
      <linearGradient id="lumen" x2="0" y2="1"><stop stop-color="var(--aqua)" stop-opacity=".26"/><stop offset="1" stop-color="var(--aqua)" stop-opacity="0"/></linearGradient></defs>`;
    const path=(field,scale,stroke,weight=1.35,area=false)=>{
      let d='';
      slice.forEach((b,i)=>{if(Number.isFinite(b[field]))d+=(d?'L':'M')+decimal(x(i))+' '+decimal(scale(b[field]))+' ';});
      if(!d)return;
      if(area)out+=`<path d="${d} L${x(n-1)} ${foot} H${x(0)}Z" fill="url(#lumen)"/>`;
      out+=`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${weight}" stroke-linejoin="round"/>`;
    };
    for(let i=0;i<5;i++){
      const p=lo-pad+(hi-lo+pad*2)*i/4;
      out+=line(2,y(p),edge,y(p))+text(w-1,y(p)+4,decimal(p),'end','var(--muted)','class="tick-value"');
      if(i>0&&i<4)out+=line(5+(edge-5)*i/4,top,5+(edge-5)*i/4,foot,'var(--grid)','stroke-dasharray="2 4"');
    }
    const peak=Math.max(...slice.map(v=>v.h)),trough=Math.min(...slice.map(v=>v.l));
    if(period==='line')path('c',y,'var(--aqua)',2.1,true);
    else{
      slice.forEach((b,i)=>{
        const col=tone(b.c-b.o),height=Math.abs(y(b.c)-y(b.o)),px=x(i),a=y(Math.max(b.c,b.o));
        out+=line(px,y(b.h),px,y(b.l),col,`stroke-width="${step<4?.9:1.15}"`);
        out+=rect(px-size/2,a,size,Math.max(1.25,height),col);
      });
      [5,10,20].forEach((m,k)=>path('ma'+m,y,tint[k],1.2));
      for(const [field,p,dy] of [['h',peak,-8],['l',trough,14]]){
        const i=slice.findIndex(v=>v[field]===p),px=x(i),side=px>edge/2?-1:1;
        out+=line(px,y(p),px+side*7,y(p)+dy*.52,'var(--muted)')+text(px+side*10,y(p)+dy*.52+3,decimal(p),side>0?'start':'end','var(--ink)','class="extreme"');
      }
    }
    const marker=foot+15;
    slice.forEach((b,i)=>{
      if(!b.events.length)return;
      const news=b.events.some(e=>e.kind!=='notice'),filing=b.events.some(e=>e.kind==='notice');
      const dot=(x,c)=>`<circle data-session="${b.date}" cx="${x}" cy="${marker}" r="${step<4?1.7:2.5}" fill="${c}"/>`;
      if(news)out+=dot(x(i)-(filing?1.3:0),'var(--aqua)');
      if(filing)out+=dot(x(i)+(news?1.3:0),'var(--gold)');
    });
    out+=line(2,sub,edge,sub)+line(2,base,edge,base);
    if(study==='volume'){
      const max=Math.max(1,...slice.map(b=>b.v)),scale=v=>base-area*v/max;
      out+=text(w-1,sub+5,max>10000?(max/10000).toFixed(1)+'亿':Math.round(max)+'万','end');
      slice.forEach((b,i)=>{out+=rect(x(i)-size/2,scale(b.v),size,Math.max(.7,base-scale(b.v)),tone(b.c-b.o),'opacity=".78"');});
    }else if(study==='macd'){
      const m=Math.max(...slice.flatMap(b=>[b.dif,b.dea,b.hist].map(Math.abs)),.001);
      const scale=v=>base-area*(v+m)/(2*m);
      out+=line(2,scale(0),edge,scale(0))+text(w-1,sub+5,decimal(m),'end')+text(w-1,base,'−'+decimal(m),'end');
      slice.forEach((b,i)=>{out+=rect(x(i)-size*.34,scale(Math.max(b.hist,0)),size*.68,Math.abs(scale(b.hist)-scale(0)),tone(b.hist));});
      path('dif',scale,tint[0]);path('dea',scale,tint[1]);
    }else{
      const scale=v=>base-area*v/100;
      for(const v of [30,70])out+=line(2,scale(v),edge,scale(v),'var(--grid)','stroke-dasharray="4 3"')+text(w-1,scale(v)+4,v,'end');
      path('rsi',scale,'var(--ma10)',1.55);
      if(!slice.some(b=>Number.isFinite(b.rsi)))out+=text(edge/2,sub+area/2+4,'不足 15 根 K 线','middle');
    }
    for(const i of new Set([0,Math.floor((n-1)/2),n-1])){
      const day=slice[i].date;
      out+=text(i===0?2:i===n-1?edge:x(i),h-5,period==='month'?day.slice(0,7):day.slice(5).replace('-','/'),i===0?'start':i===n-1?'end':'middle','var(--muted)','class="tick-date"');
    }
    out+='<g id="guide"></g></svg>';
    host.innerHTML=out;
    geometry={x,y,edge,w,h,step,top,foot,base,line,rect,text};
    mark();
  }
  function mark(){
    if(!geometry||!bars.length)return;
    const {x,y,edge,w,h,step,top,foot,base,line,rect,text}=geometry;
    const b=bars[index],px=x(index-start),py=y(b.c);
    const isPast=index!==bars.length-1,ink=isPast?'var(--accent)':tone(b.c-(b.prev??b.o));
    for(const t of host.querySelectorAll('.tick-value'))t.style.visibility=Math.abs(+t.getAttribute('y')-4-py)<18?'hidden':'visible';
    for(const t of host.querySelectorAll('.tick-date'))t.style.visibility=isPast&&Math.abs(+t.getAttribute('x')-px)<94?'hidden':'visible';
    let out=line(2,py,edge,py,ink,'stroke-dasharray="3 4" opacity=".8"');
    out+=rect(edge+1,py-10,w-edge,20,ink,'rx="4"')+text((w+edge)/2,py+4,decimal(b.c),'middle','var(--on-tint)','font-weight="650"');
    if(isPast){
      const a=Math.max(0,Math.min(w-84,px-42));
      out+=rect(px-Math.min(step,20)/2,top,Math.min(step,20),base-top,'var(--accent)','opacity=".09"');
      out+=line(px,top,px,base,'var(--accent)','stroke-dasharray="3 2"');
      out+=rect(a,h-21,84,21,ink,'rx="5"')+text(a+42,h-6,b.date,'middle','var(--on-tint)');
    }
    if(isPast||period==='line')out+=`<circle cx="${px}" cy="${py}" r="6" fill="${ink}" opacity=".28"/><circle cx="${px}" cy="${py}" r="3" fill="${ink}"/>`;
    host.querySelector('#guide').innerHTML=out;
    host.setAttribute('aria-valuenow',index);
    host.setAttribute('aria-valuetext',b.date+' 收盘 '+decimal(b.c)+' 元');
    stamp=b.date;
    report(b,{period,study,index,start,last,total:bars.length,limit,from:bars[start].begin,to:bars[last].date});
  }
  function at(i){
    const to=Math.min(bars.length-1,Math.max(0,i));
    if(!bars.length||index===to)return;
    index=to;
    if(replay||index<start||index>last){
      start=Math.min(Math.max(0,bars.length-limit), Math.max(0,index-Math.floor(limit*.5)));
      draw();
    }else mark();
  }
  function pointer(e){
    if(!geometry)return;
    const {left}=host.getBoundingClientRect();
    // Use the window at pointer-down so redraws do not shift the date under a drag.
    const {lo,hi,step}=dragWindow;
    at(Math.min(hi,Math.max(lo,lo+Math.floor((e.clientX-left-5)/step))));
  }
  host.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||!bars.length)return;
    if(!geometry)return;
    dragWindow={lo:start,hi:last,step:geometry.step};
    dragging=e.pointerId;host.setPointerCapture(e.pointerId);pointer(e);
  });
  host.addEventListener('pointermove',e=>{if(e.pointerId===dragging)pointer(e);});
  host.addEventListener('lostpointercapture',()=>{dragging=null;});
  host.addEventListener('keydown',e=>{
    const i={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:bars.length-1,PageUp:index-10,PageDown:index+10}[e.key];
    if(Number.isInteger(i)){e.preventDefault();at(i);}
  });
  const observer=new ResizeObserver(()=>{if(host.clientWidth)draw();});observer.observe(host);
  return {
    load(data,headlines,hasVolume=true,anchor=''){
      replay=!!anchor;rows=data;events=headlines;period='day';study=hasVolume?'volume':'macd';limit=60;calculate(anchor);
    },
    review(on){
      if(replay===on)return;
      replay=on;
      start=Math.min(Math.max(0,bars.length-limit),Math.max(0,index-Math.floor(limit/2)));
      draw();
    },
    period(v,cutoff=''){
      if(v===period)return true;
      const before=period,previous=stamp,keep=index!==bars.length-1;
      period=v;
      // An aggregation ending after a historical cutoff would reveal later events.
      if(cutoff&&!rows.some((r,i)=>r[0]<=cutoff&&(!rows[i+1]||group(rows[i+1])!==group(r)))){
        period=before;return false;
      }
      limit=period==='day'||period==='line'?60:30;
      calculate(cutoff||(keep?previous:''),!!cutoff);
      return true;
    },
    study(v){study=v;draw();},
    span(n){limit=n;start=Math.max(0,Math.min(bars.length-limit,index-Math.floor(n/2)));draw();},
    seek(d){const i=bars.findIndex(b=>b.date>=d);at(i<0?bars.length-1:i);},
    step(n){at(index+n);},
    latest(){at(bars.length-1);},
    resize:draw
  };
}
