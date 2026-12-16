'use strict';
const grades=[...document.querySelectorAll('.options button')];
function choose(button){
 for(const item of grades){
  const active=item===button;
  item.setAttribute('aria-pressed',String(active));
  document.getElementById(item.getAttribute('aria-controls')).hidden=!active;
 }
}
for(const item of grades)item.addEventListener('click',()=>{
 const next=item.getAttribute('aria-pressed')==='true'?null:item;
 const mark=next?'#'+next.getAttribute('aria-controls'):'';
 try{history.replaceState(null,'',location.href.split('#')[0]+mark);}catch{}
 choose(next);
});
choose(grades.find(item=>'#'+item.getAttribute('aria-controls')===location.hash));