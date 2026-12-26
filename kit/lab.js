'use strict';
function dailyLab(){
  const $=id=>document.getElementById(id);
  const F=n=>Number.isFinite(n)?n.toFixed(2):'—';
  let geometry,series;
  const reader=chartReader($('chart'),()=>({geometry,series,step:0}),figures,i=>{pos=i;paint();});
  let rows=[],pos=20,mode='ma',epoch=0,raw='',sample=false;
  const message=(value,error=false)=>{
    $('importMsg').classList.toggle('error',error);
    $('importMsg').textContent=value;
  };
  function reset(){
    reader.reset();geometry=series=null;
    epoch++;
    rows=[];raw='';sample=false;
    $('fileInput').value='';$('paste').value='';
    $('chartName').textContent='日线练习';
    for(const id of ['days','chart','figures','comment','span','chartKey'])$(id).replaceChildren();
    $('empty').hidden=false;
    $('forget').hidden=$('loaded').hidden=true;
    $('scrub').max='20';$('scrub').value=20;
    $('pasteBox').open=false;
    message('');
  }
  function figures(r,reading=false){
    const labels={
      ma:[['MA5',r.ma5],['MA10',r.ma10],['MA20',r.ma20]],
      macd:[['DIF',r.dif],['DEA',r.dea]],
      levels:[['前高',r.top],['前低',r.bottom]],
      volume:[['前 5 日均量',r.base]],
      rsi:[['RSI 14',r.rsi]]
    };
    $('chartKey').innerHTML=labels[mode].map(([label,n])=>`<span>${label} ${F(n)}</span>`).join('');
    const diff=r.change,sign=diff>0?'+':'';
    $('figures').innerHTML=`<div>收盘<b>${F(r.c)}</b></div><div>较昨收<b class="${diff>0?'up':diff<0?'down':''}">${diff==null?'—':sign+F(diff)+'%'}</b></div>
      <div>开盘<b>${F(r.o)}</b></div><div>最高<b>${F(r.h)}</b></div><div>最低<b>${F(r.l)}</b></div>`;
    $('span').textContent=reading?`${r.date} · 查阅中 · 成交量 ${F(r.v)} 万股`:
      `${rows[0][0]} 至 ${rows.at(-1)[0]} · ${rows.length} 个交易日 · 元/股`;
  }
  function paint(){
    if(!rows.length||!$('chart').clientWidth)return;
    reader.reset();
    series=stockLessonSeries(rows.slice(0,pos+1));
    const r=series.at(-1),v=F(r.v/r.base);
    geometry=paintSession($('chart'),series,mode,pos);
    figures(r);
    $('prev').disabled=pos<=20;
    $('last').disabled=$('next').disabled=pos>=rows.length-1;
    $('days').value=$('scrub').value=String(pos);
    $('scrub').setAttribute('aria-valuetext',r.date);
    const cross=r.c>r.top?'收盘已越过前高':r.c<r.bottom?'收盘已低于前低':r.h>r.top?'盘中越过前高，收盘未站上':'收盘仍在此前区间内或边界上';
    const note={
      ma:`5 日均价 ${F(r.ma5)} 元，10 日 ${F(r.ma10)} 元，20 日 ${F(r.ma20)} 元。收盘价${r.c>r.ma5?'高于':r.c<r.ma5?'低于':'等于'} 5 日均价。均线包含当天收盘价。`,
      levels:`前 20 个交易日最高 ${F(r.top)} 元，最低 ${F(r.bottom)} 元，均不含今天。${cross}。`,
      volume:`今天成交 ${F(r.v)} 万股，是前 5 日平均成交量（${F(r.base)} 万股）的 ${v} 倍。放量只说明交易更活跃。`,
      macd:`DIF ${r.dif.toFixed(3)}，DEA ${r.dea.toFixed(3)}，柱值 ${r.hist.toFixed(3)}。柱值是两者差的两倍。参数为 12、26、9。`,
      rsi:`14 日 RSI 为 ${F(r.rsi)}，它反映近期涨跌的相对力度，不代表上涨概率。`
    };
    $('comment').textContent=note[mode];
    document.querySelectorAll('#modes button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
  }
  function show(next,label,anchor){
    rows=next;pos=anchor?rows.findIndex(r=>r[0]===anchor):rows.length-1;
    if(pos<20)pos=rows.length-1;
    mode='ma';
    $('chartName').textContent=label;

    $('scrub').max=String(rows.length-1);
    $('days').replaceChildren(...rows.slice(20).map((r,i)=>new Option(r[0],String(i+20))));
    $('empty').hidden=true;$('loaded').hidden=$('forget').hidden=false;
    paint();
    if(innerWidth<=860)window.scrollTo(0,0);
  }
  function fail(err){
    message(err.message+(rows.length?' 当前仍显示上一次成功载入的数据。':''),true);
  }
  function parse(text){
    try{
      const data=parseDailyCSV(text,$('unit').value);
      show(data,'本地日线');
      sample=false;raw=text;
      $('paste').value='';
      message(`已读入 ${rows.length} 个交易日，可切换日期。`);
    }catch(e){fail(e);}
  }
  function useSample(text,name,date){
    const data=parseDailyCSV(text);
    reset();sample=true;
    show(data,name+' · 教学样本',date);
    message(`已载入 ${data.length} 个交易日，当前为案例起点。`);
  }
  async function load(file){
    const id=++epoch;
    $('fileInput').value='';
    if(!file)return;
    if(!/\.(csv|txt|tsv)$/i.test(file.name)||file.size>4*1024*1024){
      fail(Error('请使用 4 MB 以内的 CSV、TSV 或 TXT 文件。'));return;
    }
    message('正在本地读取…');
    try{
      const buffer=await file.arrayBuffer();
      if(id!==epoch)return;
      let text;
      try{text=new TextDecoder('utf-8',{fatal:true}).decode(buffer);}
      catch{text=new TextDecoder('gb18030',{fatal:true}).decode(buffer);}
      parse(text);
    }catch{if(id===epoch)fail(Error('无法读取文件，请另存为 UTF-8 CSV。'));}
  }
  $('fileInput').onchange=e=>load(e.target.files[0]);
  $('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over');};
  $('drop').ondragleave=()=>$('drop').classList.remove('over');
  $('drop').ondrop=e=>{
    e.preventDefault();$('drop').classList.remove('over');
    if(e.dataTransfer.files.length!==1){fail(Error('请每次只选择一个行情文件。'));return;}
    load(e.dataTransfer.files[0]);
  };
  $('apply').onclick=()=>{epoch++;parse($('paste').value);};
  $('unit').onchange=()=>{
    if(!raw||sample)return;
    const index=pos;
    try{
      rows=parseDailyCSV(raw,$('unit').value);pos=index;paint();message('已按新的成交量设置重新计算。');
    }catch(e){
      $('unit').value=$('unit').value==='shares'?'lots':'shares';fail(e);
    }
  };
  $('forget').onclick=reset;
  $('prev').onclick=()=>{pos=Math.max(20,pos-1);paint();};
  $('next').onclick=()=>{pos=Math.min(rows.length-1,pos+1);paint();};
  $('last').onclick=()=>{pos=rows.length-1;paint();};
  $('chart').onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      pos=Math.min(rows.length-1,Math.max(20,pos+(e.key==='ArrowLeft'?-1:1)));
      paint();
    }
  };
  $('days').onchange=$('scrub').oninput=e=>{pos=Number(e.target.value);paint();};
  $('modes').onclick=e=>{if(e.target.dataset.mode){mode=e.target.dataset.mode;paint();}};
  if(window.ResizeObserver)new ResizeObserver(paint).observe($('chart'));
  else window.addEventListener('resize',paint);
  window.addEventListener('pagehide',reset);
  return {useSample,paint};
}
