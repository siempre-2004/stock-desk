// No requests to third-party services are made until the user asks for one ticker.
window.historyPanel=(()=>{
 'use strict';
 const files=new Map();
 async function local(path,compressed=false){
  if(!files.has(path))files.set(path,window.readDeskArchive('../lab/'+path,compressed).catch(e=>{files.delete(path);throw e;}));
  return files.get(path);
 }
 async function online(code){
  const bj=code.startsWith('92'),key=(bj?'bj':code[0]==='6'?'sh':'sz')+code;
  const url='https://web.ifzq.gtimg.cn/appstock/app/'+(bj?'newfqkline/get?param='+key+',day,,,1600,':'kline/kline?param='+key+',day,2020-11-01,2026-12-25,1600,');
  const res=await fetch(url,{referrerPolicy:'no-referrer',credentials:'omit',signal:AbortSignal.timeout?.(20000)});
  const result=await res.json(),data=result?.data?.[key];
  if(!res.ok||result.code!==0||!Array.isArray(data?.day)||data.qt?.[key]?.[2]!==code)throw Error('代码校验失败');
  const unit=code.startsWith('68')?1:100;
  const rows=data.day.filter(q=>q[0]>='2020-11-01'&&q[0]<='2026-12-25').map(q=>{
   const prices=[1,3,4,2].map(i=>Number(q[i])*100);
   if(prices.some(v=>Math.abs(v-Math.round(v))>1e-5))throw Error('价格精度不一致');
   return [q[0],...prices.map(Math.round),Math.round(Number(q[5])*unit),...(q[6]&&Object.keys(q[6]).length?[1]:[])];
  });
  return rows;
 }
 function check(rows,index){
  const days=new Set(index.days);
  if(!Array.isArray(rows)||rows.length<21||!rows.every(([d,o,h,l,c,v],i)=>days.has(d)&&(!i||d>rows[i-1][0])&&
   [o,h,l,c,v].every(n=>Number.isSafeInteger(n)&&n>0)&&h>=Math.max(o,c)&&l<=Math.min(o,c)))throw Error('日线缺失或无效');
 }
 return async function({code,name,course,host,draw,current,quotes,day}){
  const index=await local('data/index.json');
  if(!current())return;
  const m=index.stocks[code];
  async function read(){
   const rows=m?(await local('data/bars'+index.sectors.indexOf(m.sector)+'.bin',true))[code]:await online(code);
   if(!current())return;
   check(rows,index);
   const q=quotes()[code],last=rows.at(-1);
   if(last[0]===day&&q&&q[0]!==last[4])throw Error('价格和名册不一致');
   const group=Chase.collect({code,rows},index.days);
   const list=group.list.slice().reverse();
   const start=rows.findIndex(d=>d[0]>='2021-01-01');
   const s=Chase.stats(list);
   const sample={name,rows:rows.slice(Math.max(start,0)),anchor:last[0],full:true,core:!!m,course};
   if(sample.rows.length<21)throw Error('可用日线不足');
   draw(sample);
   const note=document.createElement('div');note.className='triggerStat';
   const summary=document.createElement('p');
   summary.textContent=s.n?'追高信号 '+s.n+' 次，其中 '+s.hits+' 次在随后 20 日内收盘跌幅达到 10%。':'这段行情没有满足完整观察条件的追高信号。';
   note.append(summary);
   const controls=document.createElement('div');controls.className='chart-links';
   const replay=document.createElement('select');replay.setAttribute('aria-label','切换到历史追高日');
   replay.add(new Option('最新存档 · '+last[0],last[0]));
   for(const r of list)replay.add(new Option(r.date+' · '+(r.loud?'放量':'未放量'),r.date));
   const detail=document.createElement('a');detail.href='../lab/#risk';detail.textContent='追高规则与验证 ›';
   replay.onchange=()=>{
    if(!current())return;
    sample.anchor=replay.value;draw(sample);host.append(note);
    const item=list.find(r=>r.date===replay.value);
    summary.textContent=item?'5 日涨 '+item.move.toFixed(2)+'%，成交量为前 5 日均量的 '+item.volume.toFixed(2)+' 倍。随后最低收盘 '+(item.low/100).toFixed(2)+' 元，较当日 '+(item.dip>0?'+':'')+item.dip.toFixed(2)+'%。':
      '追高信号 '+s.n+' 次，其中 '+s.hits+' 次在随后 20 日内收盘跌幅达到 10%。';
    detail.href=m&&item?'../lab/#case/'+code+'/day-'+item.date+'/practice':'../lab/#risk';
    detail.textContent=m&&item?'查看五项指标 ›':'追高规则与验证 ›';
   };
   if(list.length)controls.append(replay);controls.append(detail);note.append(controls);
   const provider=document.createElement('p');provider.className='note';
   provider.textContent=sample.rows[0][0]+' 至 '+last[0]+' · '+sample.rows.length+' 根未复权日线。'+
    (m?'新浪与腾讯逐日核对。':'腾讯单一来源，科创板以外按手换算，成交量可能有舍入差。独立试算，不并入 60 股模型。')+
    '近 5 日涨至少 8% 且距 20 日高点不超过 3%，排除窗口重叠、跨年、权益标记和缺日线。';
   note.append(provider);host.append(note);
  }
  if(m)return read();
  const title=document.createElement('h2');title.textContent='历史日线';
  const q=quotes()[code],msg=document.createElement('p');
  msg.className='loadTitle';msg.textContent=q?day+' 收盘　'+(q[0]/100).toFixed(2)+' 元　'+(q[1]>0?'+':'')+q[1].toFixed(2)+'%':'该股没有可核对的当日收盘价。';
  const btn=document.createElement('button');btn.className='primary';btn.textContent='读取历史日线并复盘';
  const warning=document.createElement('p');warning.className='note';
  const supported=/^(?:00[0123]|30[012]|60[0135]|68[89]|920)\d{3}$/.test(code);
  warning.textContent=supported?'点击后向腾讯行情发送所选代码，尝试载入 2021 年至 2026-12-25 的复盘日线。上市较晚或停牌时区间会缩短。':'这个代码暂不支持在线读取日线，可导入日线表格。';
  const link=document.createElement('a');link.href='#import';link.textContent='从文件导入 ›';
  const actions=document.createElement('div');actions.className='actions';
  if(supported)actions.append(btn);actions.append(link);
  host.replaceChildren(title,msg,actions,warning);
  btn.onclick=async()=>{
   btn.disabled=true;btn.textContent='正在读取…';
   try{await read();}
   catch{if(current()){btn.disabled=false;btn.textContent='重新读取';warning.textContent='未能取得足够的有效日线。可重试或从 CSV 导入。';}}
  };
 };
})();
