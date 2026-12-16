'use strict';
const $=id=>document.getElementById(id);
function make(tag,text,cls){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;}
const themes=[['科技推理',[0,1,2]],['生命照護',[3,4,5]],['環境空間',[6,9,17]],['創意傳達',[7,8,11]],['人文陪伴',[10,15,16]],['組織公共',[12,13,14]]];
// 類別僅供版面比較，數字為三群平均原始分。完整表不隱藏同分。
const choices=questions.map(()=>[]);
function shuffle(){
  const a=[0,1,2,3];
  for(let i=3;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
let order=questions.map(shuffle),step=0,result=null,latest=null,savedQ=null,savedScores=null,filterActive=false;
function focusTitle(){$('title').focus({preventScroll:true});$('quiz').scrollIntoView({block:'start'});}
function showStep(){
  $('about').hidden=true;$('results').hidden=true;$('quizPanel').hidden=false;
  const q=questions[step];$('title').textContent=q.name;$('story').textContent=q.story;
  $('scene').innerHTML=scenes[step];$('ask').textContent=q.ask;
  $('count').textContent='第 '+(step+1)+' 題，共 '+questions.length+' 題';
  $('prog').value=choices.filter(a=>a.length===2).length;
  $('prog').setAttribute('aria-label','已完成題數');
  $('prev').disabled=step===0;
  $('options').replaceChildren();
  for(const j of order[step]){
    const b=make('button','','opt');b.dataset.choice=String(j);
    b.append(make('strong',''),document.createTextNode(q.options[j].text));
    b.onclick=()=>{
      const a=choices[step],k=a.indexOf(j);
      if(k!==-1)a.splice(k,1);else if(a.length<2)a.push(j);
      else { $('qnote').textContent='已選兩件。再點一次已選的行動，就能取消並改選。';return; }
      paintButtons();
    };
    $('options').append(b);
  }
  paintButtons();focusTitle();
}
function paintButtons(){
  const a=choices[step];
  for(const b of $('options').children){
    const n=a.indexOf(Number(b.dataset.choice));
    b.setAttribute('aria-pressed',String(n>=0));b.firstElementChild.textContent=n===0?'最想':n===1?'第二':'選';
  }
  $('qnote').textContent=['請選最想做的一件事。','再選第二想做的事。','可以前往下一步，也可點已選的選項取消。'][a.length];
  $('next').disabled=a.length!==2;$('next').textContent=step===questions.length-1?'看興趣雷達':'下一題';
  $('prog').value=choices.filter(p=>p.length===2).length;
}
$('start').onclick=showStep;
$('prev').onclick=()=>{if(step>0){step--;showStep();}};
$('undo').onclick=()=>{choices[step]=[];paintButtons();};
$('restart').onclick=()=>{
  if(!confirm('重新開始這份問卷？'))return;
  choices.forEach(a=>a.length=0);order=questions.map(shuffle);step=0;result=null;showStep();
};
$('next').onclick=()=>{
  if(choices[step].length!==2)return;
  if(step===questions.length-1) showResult();else {step++;showStep();}
};
$('revise').onclick=()=>{result=null;showStep();};
function score(){
  const rows=groups.map((name,i)=>({name,i,raw:0,top:0,why:[]}));
  choices.forEach((a,k)=>a.forEach((j,r)=>{
    const v=questions[k].options[j];
    v.groups.forEach(i=>{rows[i].raw+=2-r;rows[i].top+=Number(r===0);rows[i].why.push('第 '+(k+1)+' 題「'+v.text+'」');});
  }));
  const sorted=rows.slice().sort((a,b)=>b.raw-a.raw||b.top-a.top);
  const edge=sorted[2];
  const picks=sorted.filter(r=>r.raw>0&&(r.raw>edge.raw||(r.raw===edge.raw&&r.top>=edge.top)));
  return {rows,sorted,picks};
}
function drawRadar(rows,target=$('radar')){
  const xy=(i,r)=>[185+Math.sin(i*Math.PI/3)*r,160-Math.cos(i*Math.PI/3)*r];
  const points=rad=>themes.map((v,i)=>xy(i,rad(i)).join(',')).join(' ');
  const nums=themes.map(([,ids])=>ids.reduce((s,i)=>s+rows[i].raw,0)/3);
  let svg='<svg viewBox="0 0 370 320" role="img" aria-label="六面向雷達，數值與分組列於圖下"><g stroke="#9bb6a9" fill="none">';
  for(let i=1;i<=5;i++)svg+='<polygon points="'+points(()=>i*23)+'"/>';
  themes.forEach((_,i)=>svg+='<path d="M185 160L'+xy(i,115).join(' ')+'"/>');
  svg+='</g><polygon points="'+points(i=>nums[i]*11.5)+'" fill="#378b72" fill-opacity=".38" stroke="#0b5143" stroke-width="3"/>';
  themes.forEach(([name],i)=>{
    const [x,y]=xy(i,146);
    svg+='<text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" font-size="15" fill="#123d33">'+name+'</text>';
  });
  target.innerHTML=svg+'</svg>';
  const d=make('details','');d.append(make('summary','面向分組與數值'));
  themes.forEach(([name,ids],i)=>d.append(make('p',name+' '+nums[i].toFixed(1)+' / 10　'+ids.map(k=>groups[k]).join('、'),'mini')));
  target.append(d);
}
function bar(r){
  const div=make('div','','scoreline'),floor=make('div',''),fill=make('i','');
  fill.style.width=(r.raw*10)+'%';floor.append(fill);div.append(make('span',r.name),floor,make('span',r.raw+' 分'));return div;
}
function showResult(){
  if(!choices.every(a=>a.length===2))return;
  result=score();$('quizPanel').hidden=true;$('results').hidden=false;
  $('title').textContent='你這次想嘗試的方向';drawRadar(result.rows);
  const close=result.picks.length>3||result.sorted[0].raw-result.sorted[3].raw<2;
  $('resultTitle').textContent=close?'好幾個方向都值得試試':'先從 '+result.picks.map(r=>r.name).join('、')+' 探索';
  $('interpret').textContent='每群最高 10 分。同分時先看第一選擇次數，仍同分就並列。展開方向能看到你選了什麼。';
  $('reasons').replaceChildren();$('allGroups').replaceChildren();
  for(const r of result.sorted){
    const detail=make('details','');detail.append(make('summary',r.name+'學群 · '+r.raw+' 分'));
    detail.append(make('p',r.why.join('、')||'這一輪尚未選到，不代表你不適合。','mini'));
    if(result.picks.includes(r))$('reasons').append(detail.cloneNode(true));
    const row=make('div','','listrow');row.append(bar(r),detail);$('allGroups').append(row);
  }
  const related=make('a','看看醫電資任務 →');related.href='program.html';$('reasons').append(related);
  focusTitle();
}
$('notes').onclick=()=>{
  if(!result)return;
  const text='育才仕　興趣線索，僅供探索\n\n'+result.sorted.map(r=>r.name+'學群 '+r.raw+'/10\n'+r.why.join('\n')).join('\n\n');
  const url=URL.createObjectURL(new Blob(['\uFEFF'+text],{type:'text/plain;charset=utf-8'}));
  const a=make('a','');a.href=url;a.download='我的學群探索.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),40000);
};
function tool(){
  const name=location.hash.slice(1);
  const current=['scores','member'].includes(name)?name:'quiz';
  for(const id of ['quiz','scores','member'])$(id).hidden=id!==current;
  document.querySelectorAll('nav a[href^="#"]').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+current?'page':'false'));
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',tool);
const codes=['zh','en','ma','mb','soc','sci','listen'], names=['國文','英文','數學 A','數學 B','社會','自然','英聽'];
const subjects=['chi','eng','math_a','math_b','soc','sci','listen'];
const subject=k=>names[subjects.indexOf(k)]||k;
const states={missing:'請補成績',fail:'未達檢定',mathRule:'請核對數學採計方式',dataFlag:'歷年資料不足',otherExam:'另看術科或 APCS',changed:'採計已調整',checkOnly:'僅供檢定參考',nodata:'無可比紀錄'};
let limit=12;
const rowCache=new WeakMap();
function assess(reset=true){
  if(reset)limit=12;
  $('more').hidden=true;$('assessment').replaceChildren();$('summary').textContent='';
  $('unfilter').hidden=!filterActive;
  $('filter').textContent=filterActive?'已預選 '+savedQ.picks.map(r=>r.name).join('、'):'';
  $('goSave').hidden=!latest;$('returnScore').closest('aside').hidden=!latest;
  if(!latest){$('zones').replaceChildren();$('shortlist').replaceChildren();$('chosenCount').textContent='我的志願比較　請先試算';return;}
  const scores={};
  latest.slice(0,6).forEach((n,i)=>{if(n!==null)scores[subjects[i]]=n;});
  if(rowCache.has(latest)){detailed(scores,rowCache.get(latest),reset);return;}
  const rows=[];
  for(const d of CAAC_DEPTS){
    const a=assessDept(scores,latest[6],d);
    const missing=[...a.missing];
    if(d.listen&&!latest[6])missing.push('listen');
    const tag=missing.length?'missing':a.status;
    const reason=[];
    if(missing.length)reason.push('還缺 '+missing.map(subject).join('、'));
    if(a.failed.length)reason.push('檢定未達 '+a.failed.map(subject).join('、'));
    const grade=tag==='ok'||tag==='graded'?a.name:null;
    const zone=grade?a.pred.verdict:['missing','fail'].includes(tag)?'missing':'other';
    rows.push({d,a,tag,reason,grade,zone});
  }
  rowCache.set(latest,rows);detailed(scores,rows,reset);
}
$('more').onclick=()=>{limit+=12;assess(false);};
$('keyword').oninput=()=>assess();
function readScores(){
  latest=null;assess();
  const bad=codes.map($).find(e=>!e.checkValidity());
  if(bad){bad.reportValidity();return;}
  const values=codes.slice(0,6).map(id=>$(id).value===''?null:Number($(id).value));
  if(values.every(v=>v===null)){$('summary').textContent='請先填一科，或帶入範例。';return;}
  latest=[...values,$('listen').value||null];assess();
}
codes.forEach(id=>$(id).oninput=()=>{latest=null;assess();});
$('example').onclick=()=>{codes.forEach((id,i)=>$(id).value=[11,12,10,12,11,10,'B'][i]);readScores();};
$('compare').onclick=readScores;
$('erase').onclick=()=>{codes.forEach(id=>$(id).value='');latest=null;selected=[];resetFilter();};
$('unfilter').onclick=()=>{filterActive=false;assess();};
assess();
// 問卷先開放。比較按鈕等校系資料和原引擎都到齊，再一起啟用。
tool();
$('boot').hidden=true;
$('start').disabled=false;
document.addEventListener('DOMContentLoaded',()=>{
  const ready=typeof assessDept==='function'&&typeof CAAC_DEPTS!=='undefined'&&Array.isArray(CAAC_DEPTS)&&typeof CAAC_HISTORY==='object'&&typeof WUBIAO_YEARS==='object';
  $('compare').disabled=$('example').disabled=!ready;
  $('loadingScores').hidden=ready;
  if(!ready)$('loadingScores').textContent='校系資料未能載入，請重新開啟本頁。';
},{once:true});
