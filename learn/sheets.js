'use strict';
// A native modal keeps focus and background interaction inside the current picker.
function attachSheet(dialog,trigger,beforeOpen){
  const close=dialog.querySelector('.sheet-close'),head=dialog.querySelector('.sheet-head');
  const body=dialog.querySelector('.sheet-body');
  function open(){
    if(dialog.open)return;
    beforeOpen?.();
    dialog.showModal();
    body.scrollTop=0;
    trigger.setAttribute('aria-expanded','true');
  }
  trigger.setAttribute('aria-expanded','false');
  trigger.addEventListener('click',open);
  close.addEventListener('click',()=>dialog.close());
  let outside=false;
  dialog.addEventListener('pointerdown',e=>{outside=e.target===dialog;});
  dialog.addEventListener('click',e=>{
    if(outside&&e.target===dialog)dialog.close();
    outside=false;
  });
  let drag=null;
  head.addEventListener('pointerdown',e=>{
    if(e.target.closest('button')||e.pointerType==='mouse'||innerWidth>700||!e.isPrimary)return;
    drag={id:e.pointerId,y:e.clientY};
    head.setPointerCapture(e.pointerId);
  });
  head.addEventListener('pointermove',e=>{
    if(drag?.id===e.pointerId)dialog.style.translate='0 '+Math.max(0,e.clientY-drag.y)+'px';
  });
  function drop(e){
    if(drag?.id!==e.pointerId)return;
    if(e.type==='pointerup'&&e.clientY-drag.y>72)dialog.close();
    drag=null;
    dialog.style.removeProperty('translate');
  }
  head.addEventListener('pointerup',drop);
  head.addEventListener('pointercancel',drop);
  dialog.addEventListener('close',()=>{
    trigger.setAttribute('aria-expanded','false');
    drag=null;
    dialog.style.removeProperty('translate');
  });
  return open;
}

function caseLine(sample){
  const last=sample.rows.findIndex(row=>row[0]===sample.anchor);
  const close=sample.rows.slice(Math.max(0,last-29),last+1).map(row=>row[4]);
  const top=Math.max(...close),span=top-Math.min(...close)||1;
  const points=close.map((price,i)=>[(i*78/(close.length-1)+1).toFixed(1),((top-price)/span*23+3).toFixed(1)].join(',')).join(' ');
  return `<svg class="case-line" viewBox="0 0 80 30" aria-hidden="true"><polyline points="${points}"/></svg>`;
}
