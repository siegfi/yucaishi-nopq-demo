'use strict';
const old={medical:'program.html',courses:'program.html',camp:'camp.html',quiz:'tools.html#quiz',scores:'tools.html#scores',rules:'tools.html#scores',member:'tools.html#member'};
const link=old[location.hash.slice(1)];
if(typeof link==='string')location.replace(link);
const paths=[
 ['高一，找找自己喜歡做的事。','先看興趣雷達','tools.html#quiz','挑一項營隊任務','camp.html'],
 ['高二，試試哪種問題讓你想追下去。','比較醫電資的任務','program.html','對照自己的學群','tools.html#quiz'],
 ['高三，從成績縮小範圍，再看申請準備。','先看校系落點','tools.html#scores','查看申請問答','qa.html#apply']
];
const note=document.getElementById('routeNote');
const buttons=document.querySelectorAll('[data-grade]');
buttons.forEach(b=>b.onclick=()=>{
 const close=b.getAttribute('aria-pressed')==='true';
 buttons.forEach(o=>{o.setAttribute('aria-pressed',String(o===b&&!close));o.setAttribute('aria-expanded',String(o===b&&!close));});
 note.hidden=close;
 note.replaceChildren();
 if(close)return;
 const row=paths[Number(b.dataset.grade)],p=document.createElement('p');
 p.textContent=row[0];note.append(p);
 for(const i of [1,3]){
   const a=document.createElement('a');a.href=row[i+1];a.textContent=(i===1?'① ':'② ')+row[i];note.append(a);
 }
});