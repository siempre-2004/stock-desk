(() => {
  'use strict';
  const date = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'long',day:'numeric',weekday:'short'});
  const renderDate=()=>{document.getElementById('today').textContent=date.format(new Date()).replace('日','日  ')};
  renderDate();
  setInterval(renderDate,30000);
  const links=[...document.querySelectorAll('.lessons a')];
  const lessons=[...document.querySelectorAll('.lesson')];
  function route(initial=false){
    const active=links.find(a=>a.hash===location.hash.split("/")[0])||links[0];
    const current=active.hash.slice(1);
    links.forEach(a=>a===active?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
    lessons.forEach(el=>{el.hidden=el.id!==current;});
    if(initial)window.scrollTo(0,0);
    else document.querySelector('.lessons').scrollIntoView({block:'start'});
  }
  route(true);
  window.addEventListener('hashchange',()=>route());
  const feedback=document.querySelector('.quiz p');
  const choose=(buttons,b)=>buttons.forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
  const answers=document.querySelectorAll('.quiz button');
  const routes=document.querySelector('.routes');
  answers.forEach(b=>b.onclick=()=>{
    choose(answers,b);
    feedback.textContent=(b.hasAttribute('data-right')?'答对了。':'再想想。')+b.dataset.answer;
    feedback.hidden=false;
    routes.hidden=false;
  });
  const caseButtons=document.querySelectorAll('.case-buttons button');
  const result=document.getElementById('caseResult');
  function reveal(choice){
    const reset=choice===null;
    document.querySelectorAll('.compare strong').forEach(el=>{el.hidden=reset;});
    choose(caseButtons,choice);
    result.hidden=reset;
    if(!reset)result.querySelector('p').textContent=(choice===caseButtons[0]?'判断正确。':'再看一下合同的状态。')+
      '甲的订单已经取消，原来的理由失效了。乙的订单还在执行，后续仍需核对交付和回款。';
  }
  caseButtons.forEach(b=>b.onclick=()=>reveal(b));
  document.getElementById('resetCase').onclick=()=>{reveal(null); caseButtons[0].focus();};
  const paths=routes.querySelectorAll('button');
  paths.forEach(b=>b.onclick=()=>{
    choose(paths,b);
    const close=Number(b.dataset.close);
    const change=(close/10.2-1)*100;
    document.getElementById('outcome').textContent=(change>0?'次日上涨 ':'次日下跌 ')+Math.abs(change).toFixed(2)+'%，'+
      (change>0?'收盘仍在原高点 10.10 元上方。':'收盘又回到了原高点 10.10 元下方。')+
      '两种走势都能接在同一天的放量之后。这个例子没有给出哪一种更可能发生。';
  });
})();
