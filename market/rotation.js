// Three consecutive five-session returns, sharing one closing price at each boundary.
// Keep today's membership fixed across all three windows. These are descriptive, unadjusted observations.
((root)=>{
 'use strict';
 function calculate(db,days){
   const dates=days.slice(-16),periods=[0,5,10],sectors=[],sample=[];
   if(dates.length!==16)return null;
   const avg=values=>values.reduce((a,b)=>a+b,0)/values.length;
   for(const g of db.groups){
     const rows=g.trades.filter(r=>r.trace.length>=16&&r.trace.slice(-16).every(x=>Number.isFinite(x)&&x>0));
     if(!rows.length)continue;
     const moves=rows.map(r=>{
       const p=r.trace.slice(-16);
       return periods.map(i=>100*(p[i+5]-p[i])/p[i]);
     });
     sample.push(...moves);
     const rates=periods.map((_,i)=>avg(moves.map(x=>x[i])));
     sectors.push({name:g.name,total:g.rows.length,n:rows.length,rates,rank:[],up:moves.filter(x=>x[2]>0).length,
      leaders:rows.map((r,i)=>({r,value:moves[i][2]})).sort((a,b)=>b.value-a.value)});
   }
   if(!sample.length)return null;
   const bench=periods.map((_,i)=>avg(sample.map(x=>x[i])));
   for(let i=0;i<3;i++){
     const ordered=[...sectors].sort((a,b)=>b.rates[i]-a.rates[i]||a.name.localeCompare(b.name,'zh-CN'));
     for(const [j,r] of ordered.entries())r.rank.push(j&&r.rates[i]===ordered[j-1].rates[i]?ordered[j-1].rank[i]:j+1);
   }
   for(const s of sectors){
     s.delta=s.rank[1]-s.rank[2];s.excess=s.rates[2]-bench[2];
   }
   sectors.sort((a,b)=>a.rank[2]-b.rank[2]||b.n-a.n);
   return {sectors,bench,n:sample.length,dates:periods.map(i=>[dates[i],dates[i+5]])};
 }
 function render(view,db,tape,open){
   const make=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e;};
   const div=(cls,...children)=>{const el=make('div','',cls);el.append(...children);return el;};
   const link=(url,label)=>{const a=make('a',label);a.href=url;return a;};
   const pct=n=>(n>0?'+':'')+n.toFixed(2)+'%';
   const val=n=>make('b',pct(n),n>0?'rise':n<0?'fall':'');
   const info=calculate(db,tape.days);
   if(!info){view.replaceChildren(make('p','连续收盘数据不足，暂时无法对照。'));return;}
   const {sectors,dates,n,bench}=info,chart=div('braid'),detail=div('readoutSector');
   let active=sectors[0];
   const picker=make('select'),sort=make('select'),list=div('rotList');
   picker.setAttribute('aria-label','跟踪行业');sort.setAttribute('aria-label','行业排序');
   for(const s of [...sectors].sort((a,b)=>a.name.localeCompare(b.name,'zh-CN')))picker.add(new Option(s.name,s.name));
   for(const [v,k] of [['current','近 5 日排名'],['advance','名次上升'],['decline','名次下降'],['breadth','上涨占比']])sort.add(new Option(k,v));
   const cols=div('cols rotation',div('rotLeft',div('line',make('h2','行业轮动'),picker),chart,detail),div('rotRight',div('line',make('h2','行业排名 · '+sectors.length),sort),list));
   view.replaceChildren(cols);
   const rankText=s=>s.delta?(s.delta>0?'↑ ':'↓ ')+Math.abs(s.delta):'持平';
   function select(s,scroll=false){
     active=s;picker.value=s.name;
     for(const el of list.querySelectorAll('button'))el.setAttribute('aria-pressed',String(el.dataset.name===active.name));
     const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
     svg.setAttribute('viewBox','0 0 350 214');svg.setAttribute('aria-hidden','true');
     const x=i=>37+i*138,y=r=>31+142*(r-1)/Math.max(1,sectors.length-1);
     const layer=(tag,attrs,txt='')=>{
       const e=document.createElementNS(svg.namespaceURI,tag);
       for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
       e.textContent=txt;svg.append(e);
     };
     const label=(x,y,t,color='#a9bedb',size=12)=>layer('text',{x,y,fill:color,'text-anchor':'middle','font-size':size,stroke:'none'},t);
     for(let i=0;i<3;i++){
       layer('path',{d:'M'+x(i)+' 25v155',stroke:'#466181','stroke-width':.7});
       label(x(i),15,['前两期','上一期','近 5 日'][i]);
       label(x(i),201,dates[i][1].slice(5).replace('-','/'));
     }
     function draw(q,color,opacity,width){
       let d='M'+x(0)+' '+y(q.rank[0]);
       for(let i=1;i<3;i++)d+=' C'+(x(i)-68)+' '+y(q.rank[i-1])+','+(x(i)-70)+' '+y(q.rank[i])+','+x(i)+' '+y(q.rank[i]);
       layer('path',{d,stroke:color,'stroke-opacity':opacity,'stroke-width':width,fill:'none'});
     }
     for(const q of sectors)if(q!==s)draw(q,'#759cd7',.14,1);
     draw(s,'#78d1ff',1,3);
     for(let i=0;i<3;i++){
       layer('rect',{x:x(i)-19,y:y(s.rank[i])-11,width:38,height:22,rx:8,fill:'#bdeaff',stroke:'#102136'});
       label(x(i),y(s.rank[i])+4,s.rank[i],'#092443',13);
     }
     const heading=div('line',make('b',s.name),make('span','较上期 '+rankText(s)));
     chart.replaceChildren(heading,svg);
     chart.setAttribute('aria-label',s.name+' 三期名次 '+s.rank.join('、'));
     const desc=make('p','每期 5 个交易日，下方标注期末。亮线为所选行业，数字越小越靠前。','note');
     const cells=div('rotCells',...s.rates.map((v,i)=>div('rotBox',make('small',dates[i][0].slice(5)+' 至 '+dates[i][1].slice(5)),val(v),make('small','第 '+s.rank[i]+' 名'))));
     const openBtn=make('button','查看全行业 ›');openBtn.onclick=()=>open(s.name);
     const stats=make('p','近 5 日有 '+s.up+' / '+s.n+' 只上涨。同期名册均值 '+pct(bench[2])+'，本行业'+(s.excess>=0?'高出 ':'低于 ')+Math.abs(s.excess).toFixed(2)+' 个百分点。'+(s.n<5?' 样本少于 5 只，单股影响较大。':''),'note');
     const lead=div('rotLeads');
     for(const {r,value} of s.leaders.slice(0,3)){
       const a=link('../stock/#'+r.code,r.name);a.append(val(value));lead.append(a);
     }
     detail.replaceChildren(desc,cells,stats,div('line',make('b','近 5 日表现居前'),openBtn),lead,
       make('p','同一批 '+n.toLocaleString('zh-CN')+' 只有成交且连续 16 个参考价齐全的股票，按当前行业等权计算。重合日只作前一段终点和后一段起点。未复权，停牌沿用价、除权息和当前成分变化可能影响排名。','note'),
       div('line quicklinks',link('../tape/','查龙虎榜席位 ›'),link('#screen','进入条件选股 ›')));
     if(scroll&&innerWidth<=860)cols.scrollIntoView({block:'start'});
   }
   function drawList(){
     const order=[...sectors];
     if(sort.value==='advance')order.sort((a,b)=>b.delta-a.delta);
     if(sort.value==='decline')order.sort((a,b)=>a.delta-b.delta);
     if(sort.value==='breadth')order.sort((a,b)=>b.up/b.n-a.up/a.n);
     const width=Math.max(...order.map(s=>Math.abs(s.rates[2])))||1;
     list.replaceChildren(div('rotRow headerRow',...['名次','行业','涨跌幅','变动'].map(s=>make('small',s))));
     let shown=0;
     const more=make('button','显示更多','more');
     function extend(){
       more.remove();
       for(const q of order.slice(shown,shown+16)){
         const b=make('button','','rotRow'),bar=make('i');
         b.dataset.name=q.name;b.setAttribute('aria-pressed',String(active===q));
         bar.style.width=(Math.abs(q.rates[2])/width*100)+'%';
         bar.style.background=q.rates[2]>=0?'var(--rise)':'var(--fall)';
         const name=div('rotName',make('span',q.name),bar);
         const last=sort.value==='breadth'?(100*q.up/q.n).toFixed(0)+'%':rankText(q);
         b.append(make('small',q.rank[2]),name,val(q.rates[2]),make('small',last));
         b.onclick=()=>select(q,true);list.append(b);
       }
       shown+=16;if(shown<order.length)list.append(more);
     }
     if(sort.value==='breadth')list.firstChild.lastChild.textContent='上涨比';
     more.onclick=extend;extend();
   }
   picker.onchange=()=>select(sectors.find(s=>s.name===picker.value));
   sort.onchange=drawList;drawList();select(active);
 }
 root.DeskRotation={calculate,render};
})(globalThis);
