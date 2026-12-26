'use strict';
// A drag only inspects the visible bars. A short tap changes the exercise day.
// The reader has no access to the stock's undisclosed future rows.
function chartReader(host,state,quote,choose){
  let press,timer,active=-1;
  function reset(){
    clearTimeout(timer);
    press=null;
    if(active!==-1){
      host.querySelector('.crosshair')?.remove();
      host.classList.remove('inspecting');
      quote(state().series.at(-1));
      active=-1;
    }
  }
  function barAt(clientX,clamp){
    const g=state().geometry;
    if(!g||!host.clientWidth)return -1;
    const px=(clientX-host.getBoundingClientRect().left)*g.w/host.clientWidth;
    const index=Math.floor((px-g.x0)/g.step);
    if(!clamp&&(index<0||index>=g.n))return -1;
    return g.first+Math.min(g.n-1,Math.max(0,index));
  }
  function references(g,r,x){
    const rule=(a,b,y,ink)=>`<path d="M${a} ${y}H${b}" stroke="${ink}" stroke-dasharray="4 3"/>`;
    if(g.mode==='volume'&&r.base){
      const base=g.vy(r.base),a=Math.max(g.x0,x-5.5*g.step);
      if(base>=g.volBase-g.volHeight)return rule(a,x+g.step/2,base,'var(--ma5)');
    }
    if(g.mode==='levels'){
      return [[r.top,'var(--ma5)'],[r.bottom,'var(--ma20)']].map(([value,ink])=>{
        const y=g.y(value);
        return y>=12&&y<=g.pxBottom?rule(g.x0,g.x1,y,ink):'';
      }).join('');
    }
    return '';
  }
  function peek(clientX){
    const i=barAt(clientX,true);
    if(i<0||i===active)return;
    const {series,geometry:g}=state(),r=series[i],svg=host.querySelector('svg');
    if(!svg||!r)return;
    const x=g.x0+(i-g.first+.5)*g.step,y=g.y(r.c),w=82;
    const labelX=Math.max(g.x0,Math.min(x-w/2,g.x1-w));
    const labelY=g.H-22;
    host.querySelector('.crosshair')?.remove();
    svg.insertAdjacentHTML('beforeend',`<g class="crosshair" aria-hidden="true">
      ${references(g,r,x)}
      <path d="M${x} 9V${labelY}M${g.x0} ${y}H${g.x1}" fill="none" stroke="var(--ink)" stroke-width="1" stroke-dasharray="3 3" opacity=".8"/>
      <circle cx="${x}" cy="${y}" r="4.3" stroke="var(--card)" stroke-width="2" fill="var(--ink)"/>
      <rect x="${labelX}" y="${labelY}" width="${w}" height="22" rx="5" fill="var(--ink)"/>
      <text x="${labelX+w/2}" y="${labelY+15}" fill="var(--card)" text-anchor="middle">${r.date}</text>
    </g>`);
    active=i;
    host.classList.add('inspecting');
    quote(r,true);
  }
  host.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||!state().geometry)return;
    reset();
    press={id:e.pointerId,x:e.clientX,y:e.clientY};
    host.setPointerCapture(e.pointerId);
    timer=setTimeout(()=>{if(press)peek(press.x);},220);
  });
  host.addEventListener('pointermove',e=>{
    if(press?.id!==e.pointerId)return;
    const dx=Math.abs(e.clientX-press.x),dy=Math.abs(e.clientY-press.y);
    if(active<0&&dy>9&&dy>dx){reset();return;}
    if(active!==-1||dx>5){
      clearTimeout(timer);
      peek(e.clientX);
    }
  });
  host.addEventListener('pointerup',e=>{
    if(press?.id!==e.pointerId)return;
    const tap=active<0&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<8;
    reset();
    if(!tap||state().step===4)return;
    const i=barAt(e.clientX,false);
    if(i>=20){choose(i);return;}
    if(i<0)return;
    const hint=document.querySelector('#hs-caption span');
    if(hint)hint.textContent='前 20 天仅用于计算，可长按查价。';
  });
  host.addEventListener('lostpointercapture',reset);
  host.addEventListener('pointercancel',reset);
  host.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('blur',reset);
  return {reset};
}
