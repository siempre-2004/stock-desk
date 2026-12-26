(()=>{
'use strict';
const $=id=>document.getElementById(id),A=DeskAtlas,good=Number.isFinite;
const links=[...$('chapters').children],keys=links.map(l=>l.hash.slice(1));
const kName=['涨跌分布','行业强弱','市值分组','估值分布'];
const num=n=>n.toLocaleString('zh-CN');
const fixed=(n,d=2)=>good(n)?n.toFixed(d):'—';
const pct=(n,d=2)=>good(n)?fixed(n,d)+'%':'—';
const signed=n=>good(n)?(n>0?'+':'')+pct(n):'—';
const tone=v=>v>0?'up':v<0?'down':'muted';
const ratio=()=>metric==='pe'?'滚动市盈率':'市净率';
const set=(id,t)=>$(id).textContent=t;
const options=(id,items)=>$(id).replaceChildren(...items.map(([val,text])=>new Option(text,val)));
const ns='http://www.w3.org/2000/svg';
function svg(parent,tag,attrs,t){
 const el=document.createElementNS(ns,tag);
 for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
 if(t!=null)el.textContent=t;
 parent.append(el);return el;
}
let db,market,section,stamp,result,active,field,metric='pe',duration='day',scope='',pin='',period,subtitle;
function compareSector(b){
 return b?'全市场平均 '+signed(result.base)+'。'+b.label+' 平均 '+signed(b.value)+'，'+(Math.abs(b.gap)<1e-10?'与市场持平':(b.gap>0?'高出':'低于')+'市场 '+fixed(Math.abs(b.gap))+' 个百分点')+'，排第 '+b.rank+'。':'';
}
const labels=['有多少股票在涨？','哪些行业跑赢了市场？','大公司和小公司表现一样吗？','股价对应多少倍盈利？'];
function loadChapter(){
 const hash=location.hash.slice(1);section=keys.includes(hash)?hash:'breadth';
 const index=keys.indexOf(section);
 for(const l of links)if(l.hash==='#'+section)l.setAttribute('aria-current','page');else l.removeAttribute('aria-current');
 for(const [id,i] of [['prev',(index+3)%4],['next',(index+1)%4]]){
  $(id).href='#'+keys[i];set(id,id==='prev'?'← '+kName[i]:kName[i]+' →');
 }
 document.title=kName[index]+' · 市场图册 · Stock Desk';
 if(!db)return;
 const rank=section==='sectors';
 set('hint',rank?'定位':'范围');
 options('mode',section==='valuation'?[['pe','市盈率'],['pb','市净率']]:[['day','当日'],['week','近 5 日']]);
 $('mode').value=section==='valuation'?metric:duration;
 const industries=(rank?A.sectors(db.all,duration,'').ranked.map(r=>r.label):db.groups.map(g=>g.name)).sort((a,b)=>a.localeCompare(b,'zh-CN'));
 options('sector',[['',rank?'两端行业':'全部行业'],...industries.map(x=>[x,x])]);
 if(rank&&!industries.includes(pin))pin='';
 $('sector').value=rank?pin:scope;
 window.scrollTo(0,0);
 render();
}
function render(){
 const s=section,all=db.all,scopeRows=scope?all.filter(r=>r.sector===scope):all;
 const region=s==='sectors'||!scope?'全部 A 股':scope;
 field=s==='valuation'?metric:duration;
 period=duration==='day'?'当日':'近 5 日';
 const when=duration==='week'&&s!=='valuation'&&market.days?.length>=6?market.days.at(-6)+' 至 ':'';
 set('date',stamp+when+market.day+' 收盘');
 set('question',s==='valuation'&&metric==='pb'?'股价对应多少倍净资产？':labels[keys.indexOf(s)]);
 const group=s==='sectors'?all:scopeRows;
 let title,stat,obs,reading,how,warn,cap;
 let bins,first;
 if(s==='breadth'){
   result=A.breadth(group,field);bins=result.bins;
   title='上涨家数占比';stat=pct(result.share,1);
   obs=num(result.up)+' 只上涨，'+num(result.down)+' 只下跌，'+num(result.flat)+' 只平盘。排在中间的股票涨跌幅为 '+signed(result.mid)+'。';
   reading='每根柱子代表一个涨跌区间，柱子越高，落在这里的股票越多。先看平盘两边哪边更密，再看极端涨跌集中在哪一侧。';
   how='按涨跌幅的绝对值分档，区间含下限、不含上限。涨跌恰好 5% 计入两端，平盘单列。';
   warn='每家公司只计一次。即使指数上涨，多数股票也可能下跌，指数里不同公司的权重会影响结果。';
   cap=period+'涨跌幅分布 · 家数';
 }else if(s==='sectors'){
   result=A.sectors(all,field,pin);bins=result.bins;
   first=result.focus||bins[0];
   title='跑赢全市场等权平均的行业';stat=result.leaders+' / '+result.ranked.length;
   obs=compareSector(first);
   reading='中线代表全市场平均涨跌幅。横条在右边，表示相对领先。市场普跌时，一个跌得更少的行业也可能在右边。';
   how='先算每只股票的涨跌幅，再用行业等权平均减全市场个股等权平均。每个参评行业至少有 5 只有效样本。展示排名前后各 4 个，可另选一个行业定位。';
   warn='行业样本少时，少数极端涨跌会拉动均值。全市场均值包含未达行业排名门槛的股票，与指数不同。';
   cap=period+'相对表现 · 百分点';
 }else if(s==='size'){
   result=A.size(group,field);bins=result.bins;
   const valid=bins.filter(b=>b.rows.length);
   title='各组涨跌幅中位数之差';stat=valid.length>=2?fixed(Math.max(...valid.map(r=>r.mid))-Math.min(...valid.map(r=>r.mid)))+' 个百分点':'—';
   obs=valid.length>=2?'按涨跌幅中位数比较，'+[...valid].sort((a,b)=>b.mid-a.mid).map(b=>b.label+'组为 '+signed(b.mid)).filter((v,i)=>i===0||i===valid.length-1).join('，')+'。':'当前只有一个有效市值组，无法横向比较。';
   reading='圆点是这组股票涨跌幅的中位数，粗线覆盖排在中间的一半股票。线越长，同等规模的公司表现差异越大。';
   how='按收盘总市值（元）划分五档，含下限、不含上限。组内排序后按位置线性插值，取第 25、50 和 75 百分位。';
   warn='用期末市值分组，股价变动本身就可能让股票换组。各组行业构成不同，不能单凭图表把差异归因于规模。';
   cap=period+'涨跌幅 · 中位数与中间 50%';
 }else{
   result=A.valuation(group,all,field);bins=result.bins;
   title='正'+ratio()+'中位数';stat=good(result.mid)?fixed(result.mid)+' 倍':'—';
   obs=(scope?'全市场正值中位数为 '+fixed(result.market)+' 倍。':'')+(result.excluded?'有 '+num(result.excluded)+' 只成交股票的'+ratio()+'为非正值或缺失，未计入分布。':'本组有成交的股票均有正值记录。');
   reading=metric==='pe'?'市盈率用股价对照过去 12 个月的每股盈利。盈利很少时，倍数可能被放大。亏损公司不在这张图里。':'市净率用股价对照最近一个报告期末的每股净资产。不同公司的资产结构差异很大，可以先选同一行业看。';
   how='使用东方财富的'+(metric==='pe'?'滚动市盈率（PE TTM）':'最近报告期市净率（PB MRQ）')+'。每档家数除以所选范围内正值样本数。分档含下限、不含上限。'+(scope?'金色短线为全市场同档占比，基于 '+num(result.n)+' 只。':'');
   warn='这是同一时点的倍数分布，无法判断相对历史的高低。低倍数也可能反映盈利下滑或资产质量风险。';
   cap=ratio()+'（倍） · 家数占比'+(scope?'　│ 金线为全市场':'');
 }
 const n=result.rows.length;
 if(!n||!bins.length){obs='这个范围内没有足够样本。请更换行业或指标。';stat='—';}
 subtitle=region+'　'+cap;
 set('caption',subtitle);set('indicator',title);set('number',stat);set('observation',obs);set('read',reading);
 set('sample',region+'名册共 '+num(group.length)+' 只，本图采用 '+num(n)+' 只。仅统计当日有成交且经核对、指标有效的股票。'+(s==='size'?'总市值缺失或非正的股票剔除。':''));
 set('method',how);
 set('limit',(s==='valuation'?'':duration==='day'?'当日涨跌采用行情源核对后的涨跌幅。':'近 5 日按连续 6 个交易日的未复权收盘价首尾计算，缺少参考价时剔除。停牌前值、除权息可能影响结果。')+warn);
 active=first||bins.reduce((a,b)=>!a||b.rows.length>a.rows.length?b:a,null);
 $('members').hidden=!n||!bins.length;
 $('guide').hidden=$('members').hidden;
 $('save').disabled=$('members').hidden;
 $('print').disabled=false;
 options('sort',[['amount','成交额优先'],['high',s==='valuation'?'倍数从高到低':'涨幅优先'],['low',s==='valuation'?'倍数从低到高':'跌幅优先']]);
 $('query').value='';plot();stocks();
}
function plot(){
 if(!result)return;
 const host=$('chart'),bins=result.bins;
 host.replaceChildren();
 if(!active||!result.rows.length){host.textContent='没有足够的可比数据';return;}
 const W=Math.max(292,Math.min(900,Math.floor(host.clientWidth))),narrow=W<510;
 const s=section,h=s==='breadth'?(narrow?245:320):s==='sectors'?bins.length*(narrow?37:40)+33:s==='size'?288:300;
 const view=svg(host,'svg',{viewBox:'0 0 '+W+' '+h,role:'group','aria-label':subtitle,'font-family':'Arial, PingFang SC, Microsoft YaHei, sans-serif'});
 let g=view;
 const t=(x,y,text,align='start',color='ink',size=narrow?12:14,bold=false)=>svg(g,'text',{x,y,fill:'var(--'+color+')','text-anchor':align,'font-weight':bold?600:400,'font-size':size},text);
 const line=(x1,y1,x2,y2,color='rule',width=1)=>svg(g,'line',{x1,y1,x2,y2,stroke:'var(--'+color+')','stroke-width':width});
 const rect=(x,y,width,height,color)=>svg(g,'rect',{x,y,width,height,fill:'var(--'+color+')'});
 function hit(b,x,y,w,height){
   g=svg(view,'g',{});
   const selected=b===active;
   if(b.rows.length){
     const click=()=>{
       active=b;$('query').value='';
       if(s==='sectors')set('observation',compareSector(b));
       plot();stocks();$('members').scrollIntoView({block:'nearest'});
     };
     g.setAttribute('role','button');g.setAttribute('tabindex','0');
     g.setAttribute('aria-pressed',selected);g.setAttribute('aria-label',b.label+'，'+b.rows.length+' 只，查看公司');
     g.onclick=click;
     g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click();}};
   }
   rect(x,y,w,height,selected?'wash':'clear');
   if(selected)rect(x,y+height-2,w,2,'accent');
 }
 if(s==='breadth'){
   const max=Math.max(...bins.map(b=>b.rows.length)),step=W/9,bottom=h-58;
   for(const f of [0,.25,.5,.75,1])line(0,bottom-f*(bottom-31),W,bottom-f*(bottom-31));
   bins.forEach((b,i)=>{
     const x=step*(i+.5),H=(bottom-31)*b.rows.length/max;
     hit(b,step*i,0,step,h);
     const c=tone(i-4);
     rect(x-step*.33,bottom-H,step*.66,H,c);
     t(x,bottom-H-8,b.rows.length,'middle','ink',narrow?11:15,b===active);
     const a=['≥5','3–5','1–3','<1','0','<1','1–3','3–5','≥5'][i];
     t(x,bottom+20,a+'%','middle','ink',narrow?10.5:13);
     t(x,bottom+41,i===4?'平':i<4?'跌':'涨','middle',c,narrow?11:13);
   });
 }else if(s==='sectors'){
   const row=(h-33)/bins.length,L=narrow?96:145,R=W-(narrow?47:70),zero=(L+R)/2;
   const bound=Math.max(.1,Math.ceil(Math.max(...bins.map(b=>Math.abs(b.gap)))));
   t(L,16,'−'+bound,'start','muted',12);t(zero,16,'0','middle','muted',12);t(R,16,'+'+bound,'end','muted',12);
   bins.forEach((b,i)=>{
     const y=28+i*row,mid=y+row/2,w=(R-L)*b.gap/(2*bound);
     hit(b,0,y,W,row);
     t(4,mid+4,b.label,'start','ink',narrow?11:14,b===active);
     line(L,mid,R,mid);
     line(zero,y,zero,y+row,'muted');
     rect(zero+Math.min(0,w),mid-6,Math.abs(w),12,b.gap>=0?'accent':'gold');
     t(W-3,mid+4,(b.gap>0?'+':'')+fixed(b.gap),'end','ink',narrow?11:14,b===active);
   });
 }else if(s==='size'){
   const values=bins.flatMap(b=>[b.high,b.low]).filter(good);
   const min=Math.min(0,Math.floor(Math.min(...values))),max=Math.max(min===0?1:0,Math.ceil(Math.max(...values)));
   const L=narrow?83:128,R=W-(narrow?55:90),X=v=>L+(R-L)*(v-min)/(max-min||1);
   t(L,16,min+'%','start','muted',12);t(R,16,max+'%','end','muted',12);
   if(X(0)-L>19&&R-X(0)>19)t(X(0),16,'0','middle','muted',12);
   bins.forEach((b,i)=>{
     const y=26+i*52;
     hit(b,0,y,W,52);
     t(4,y+20,b.label,'start','ink',narrow?11:14,b===active);t(4,y+38,num(b.rows.length)+' 只','start','muted',11);
     line(L,y+26,R,y+26);line(X(0),y,X(0),y+52,'muted');
     if(good(b.mid)){
       line(X(b.low),y+26,X(b.high),y+26,'accent',6);
       svg(g,'circle',{cx:X(b.mid),cy:y+26,r:5.2,fill:'var(--gold)',stroke:'var(--paper)','stroke-width':1});
     }
     t(W-3,y+31,signed(b.mid),'end',tone(b.mid),narrow?11:14,true);
   });
 }else{
   const L=narrow?61:102,R=W-(narrow?49:76);
   const bound=Math.max(...bins.flatMap(b=>[b.share,b.ref]));
   bins.forEach((b,i)=>{
     const y=i*42;
     hit(b,0,y,W,42);
     t(4,y+25,b.label,'start','ink',narrow?11:14,b===active);
     line(L,y+21,R,y+21);
     rect(L,y+14,(R-L)*b.share/bound,14,'accent');
     if(scope){
       const mark=L+(R-L)*b.ref/bound;
       line(mark,y+9,mark,y+33,'gold',3);
     }
     t(W-3,y+25,pct(b.share,1),'end','ink',narrow?12:14,b===active);
   });
 }
}
const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
function stocks(){
 if(!active||$('members').hidden)return;
 const q=$('query').value.trim().toLowerCase(),sort=$('sort').value,isRatio=section==='valuation';
 const rows=active.rows.filter(r=>(r.name+r.code).toLowerCase().includes(q));
 rows.sort((a,b)=>(sort==='amount'?(b.amount||0)-(a.amount||0):sort==='low'?a[field]-b[field]:b[field]-a[field])||a.code.localeCompare(b.code));
 set('group',active.label+(isRatio?' 倍':'')+' · 股票明细');
 set('count',num(rows.length)+' 只');
 const part=pct(100*active.rows.length/result.rows.length,1);
 const info=section==='sectors'?'等权平均 '+signed(active.value)+'，全市场排名 '+active.rank+' / '+result.ranked.length:
    section==='size'?'中位数 '+signed(active.mid)+'，中间一半在 '+signed(active.low)+' 至 '+signed(active.high)+'，上涨占比 '+pct(active.share,1):
    '该组 '+num(active.rows.length)+' 只，占当前样本的 '+part+(isRatio&&scope?'，全市场同档占比 '+pct(active.ref,1):'');
 set('detail',info+'。');
 const header=['名称 / 代码','收盘价',isRatio?ratio():period+'涨跌','成交额'];
 $('columns').replaceChildren(...header.map(t=>node('span',t)));
 const target=$('results');target.replaceChildren();
 if(!rows.length)target.append(node('p','未匹配到该组内的股票。'));
 let cursor=0;
 function more(){
   for(const r of rows.slice(cursor,cursor+6)){
     const a=node('a',''),name=node('b',r.name),value=node('span',isRatio?fixed(r[field])+' 倍':signed(r[field]));
     a.href='../stock/#'+r.code;a.className='stock';
     name.append(node('small',r.code));
     if(!isRatio)value.className=tone(r[field]);
     const amount=good(r.amount)?(r.amount>=1e8?fixed(r.amount/1e8)+' 亿':fixed(r.amount/1e4,0)+' 万'):'—';
     a.append(name,node('span',fixed(r.close)),value,node('span',amount));target.append(a);
   }
   cursor+=6;$('more').hidden=cursor>=rows.length;
 }
 $('more').onclick=more;more();
}
function download(){
 const source=$('chart').firstElementChild;
 if(!source)return;
 const {width,height}=source.viewBox.baseVal,W=width+34,H=height+175;
 const copy=source.cloneNode(true);
 for(const e of copy.querySelectorAll('[tabindex]')){e.removeAttribute('tabindex');e.removeAttribute('role');}
 const out=document.createElementNS(ns,'svg');
 out.setAttribute('width',W);out.setAttribute('height',H);out.setAttribute('viewBox','0 0 '+W+' '+H);
 out.setAttribute('font-family','Arial, PingFang SC, Microsoft YaHei, sans-serif');
 const paint=k=>getComputedStyle(document.documentElement).getPropertyValue('--'+k).trim();
 svg(out,'rect',{width:W,height:H,fill:paint('paper')});
 const title=(y,s,size,color)=>svg(out,'text',{x:17,y,'font-size':size,fill:paint(color)},s);
 title(24,'Stock Desk    /    市场图册     '+market.day,12,'muted');
 title(52,$('question').textContent,19,'ink');
 title(78,subtitle,Math.min(13,Math.floor(width/subtitle.length)),'ink');
 copy.setAttribute('x',17);copy.setAttribute('y',88);copy.setAttribute('width',width);copy.setAttribute('height',height);
 out.append(copy);
 title(height+112,(field==='week'?'近 5 日未复权 · ':'')+'样本 '+num(result.rows.length)+' 只 · '+(section==='valuation'?'仅正值':section==='sectors'?'相对全市场等权平均':'收盘'),11,'muted');
 title(height+134,'数据来源　东方财富、新浪财经',11,'muted');
 title(height+154,'Stock Desk　仅供复盘学习',11,'muted');
 const data=new XMLSerializer().serializeToString(out).replace(/var\(--(\w+)\)/g,(_,k)=>paint(k));
 const a=document.createElement('a');
 a.download='StockDesk-'+section+'-'+field+'-'+market.day+'.svg';
 a.href=URL.createObjectURL(new Blob([data],{type:'image/svg+xml'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
$('save').onclick=download;$('print').onclick=()=>print();
$('mode').onchange=e=>{if(section==='valuation')metric=e.target.value;else duration=e.target.value;loadChapter();};
$('sector').onchange=e=>{if(section==='sectors')pin=e.target.value;else scope=e.target.value;render();};
$('sort').onchange=stocks;$('query').oninput=stocks;
addEventListener('hashchange',loadChapter);
new ResizeObserver(()=>plot()).observe($('chart'));
loadChapter();
(async()=>{
 try{
   const feed=await fetch('../data/feed.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>({}));
   market=await readMarket(feed);
   db=DeskMarket.build(market);
   stamp=market===feed.market?'':'备用存档 · ';
   if(!stamp&&Date.now()-Date.parse(market.day+'T15:00:00+08:00')>72*3600000)stamp='历史快照 · ';
   $('status').hidden=true;$('paper').hidden=false;loadChapter();
 }catch{
   $('paper').hidden=true;$('status').hidden=false;set('status','暂时无法读取收盘数据，请联网后刷新。');
 }
})();
})();
