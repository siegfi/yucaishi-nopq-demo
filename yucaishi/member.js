'use strict';
// 本機僅展示驗證信往返。沒有憑證、寄信或持久化，也不取用學生端登入狀態。
let verifiedDemo=false,originTool='quiz',versions=[],resumeId=0;
const canSave=()=>!!(latest||result);
function backTo(id){location.hash='#'+id;}
function syncMember(){
 restoreProviders();
 $('welcome').hidden=verifiedDemo;
 $('verified').hidden=!verifiedDemo;
 $('proof').hidden=true;
 $('join').hidden=false;
 $('existing').hidden=false;
 $('pickQ').disabled=!result;$('pickS').disabled=!latest;
 $('remember').disabled=!canSave();
 $('pickQ').checked=false;$('pickS').checked=false;
 $('whatQ').textContent=result?'探索結果 · 興趣雷達、18 群分布與推薦方向　'+result.picks.map(r=>r.name).join('、'):'尚未完成問卷。完成後才可保存。';
 $('whatS').textContent=latest?'落點比較 · 這次級分、英聽、篩選及 '+selected.length+' 個比較志願':'尚未試算。看完結果再決定。';
 $('pending').textContent=canSave()?'可選擇保存哪些結果，預設都不勾選。':'你可以先加入，再回到問卷或落點試算。';
 $('backTool').href='#'+originTool;
 $('backTool').textContent=originTool==='scores'?'回到免費落點':'回到學群探索';
 $('goSave').textContent=verifiedDemo?'保存這次比較 →':'加入會員，保存這次比較 →';
 $('returnQuiz').textContent=verifiedDemo?'儲存這次探索':'加入免費會員，保存探索結果';
 $('returnScore').textContent=verifiedDemo?'儲存這次比較':'加入免費會員，保存這次比較';
 for(const a of document.querySelectorAll('[data-member-link]'))a.textContent=verifiedDemo?'我的會員':'加入會員';
 renderRecords();
}
document.querySelectorAll('a[href="#member"]').forEach(a=>a.addEventListener('click',()=>{
  if(location.hash==='#member')return;
  originTool=location.hash==='#scores'?'scores':'quiz';$('receipt').textContent='';syncMember();
}));
window.addEventListener('hashchange',()=>{
 if(location.hash==='#member')syncMember();
 else if(!verifiedDemo){resumeId++;$('proof').hidden=true;}
});
function completeDemo(label){
 verifiedDemo=true;resumeId++;startInvites(label);syncMember();
 $('receipt').textContent='已用 '+label+' 完成示範確認。你可以選擇保存、查看推薦碼或輸入朋友的碼。';
 $('verified').focus();
}
$('jumpInvite').onclick=e=>{e.preventDefault();$('referral').scrollIntoView({block:'start'});$('copyCode').focus({preventScroll:true});};
function verify(existing){
 provider='Email';$('providers').hidden=true;$('proof').hidden=false;
 $('verifyTitle').textContent=existing?'第 2 步　登入示範會員':'第 2 步　確認這是你的信箱';
 $('receipt').textContent='請開啟下方的示範信。沒有寄出郵件。';
 $('letter').open=false;$('proof').scrollIntoView({block:'center'});
 const id=++resumeId;
 $('resend').onclick=()=>{
   if(id!==resumeId||verifiedDemo)return;
   verify(existing);
   $('receipt').textContent='已更新示範確認信。請打開最新一封，沒有寄送真實郵件。';
 };
 $('verify').onclick=()=>{
   if(id!==resumeId||location.hash!=='#member')return;
   completeDemo('Email');
 };
}
$('join').onclick=()=>verify(false);
$('existing').onclick=()=>verify(true);
$('cancelVerify').onclick=()=>{resumeId++;syncMember();$('receipt').textContent='已取消驗證，這次結果仍在原頁。';};
$('remember').onclick=()=>{
 if(!verifiedDemo)return;
 const a=$('pickQ').checked,b=$('pickS').checked;
 if(!a&&!b){$('receipt').textContent='請先勾選要保存的結果。';return;}
 if((a&&!result)||(b&&!latest))return;
 if(a){savedQ=structuredClone(result);filterActive=true;$('scope').value='';}
 if(b){savedScores=latest.slice();versions.push({scores:savedScores,choice:packChoice()});}
 $('pickQ').checked=$('pickS').checked=false;assess();renderRecords();$('receipt').focus();
 $('receipt').textContent='已保存在這個工具頁。'+(a?'落點已套用推薦學群，可隨時解除。':'')+(b?'已新增第 '+versions.length+' 版比較。':'')+' 重新整理或離開工具頁就會清除。';
};
function renderRecords(){
 const kept=$('kept');kept.replaceChildren();if(!verifiedDemo)return;
 if(!savedQ&&!versions.length){kept.append(make('p','還沒有保存的紀錄。'));return;}
 if(savedQ){
  const card=make('section','','record');
  card.append(make('h3','我的探索方向'),make('p',savedQ.picks.map(r=>r.name+' '+r.raw+' 分').join('、')));
  const view=make('details','');view.append(make('summary','查看 18 學群分數與雷達'));
  const graph=make('div','');
  graph.id='savedRadar';view.append(graph);card.append(view);kept.append(card);drawRadar(savedQ.rows,graph);
  view.append(make('p',savedQ.sorted.map(r=>r.name+' '+r.raw).join('、')));
  card.append(action(filterActive?'看預篩校系':'重新套用學群預篩',()=>{resetFilter();filterActive=true;assess();backTo('scores');}),
   action('移除探索紀錄',()=>{savedQ=null;filterActive=false;assess();renderRecords();$('receipt').textContent='已移除保存的探索結果，並解除預篩。';},'line'));
 }
 for(let i=versions.length-1;i>=0;i--){
  const v=versions[i],card=make('section','','record');
  card.append(make('h3','我的試算成績　第 '+(i+1)+' 版 · '+v.choice.source),make('p',v.scores.map((n,k)=>names[k]+' '+(n??'未填')).join('、')));
  const depts=v.choice.selected.map(id=>CAAC_DEPTS.find(d=>d.id===id)).filter(Boolean);
  if(depts.length)card.append(make('p',depts.map((d,j)=>(j+1)+' '+labelOf(d)).join('、')));
  if(i>0){
   const prev=versions[i-1],diff=v.scores.map((n,k)=>n===prev.scores[k]?'':names[k]+' '+(prev.scores[k]??'未填')+' → '+(n??'未填')).filter(Boolean);
   card.append(make('p','與前版相比　'+(diff.join('、')||'成績相同')+'，'+(v.choice.selected.join()===prev.choice.selected.join()?'志願順序相同':'志願清單或順序變動')+'。','mini'));
  }
  card.append(action('帶回比較',()=>{codes.forEach((id,j)=>$(id).value=v.scores[j]??'');loadChoice(v.choice);readScores();backTo('scores');}),
   action('移除此版',()=>{versions.splice(i,1);savedScores=versions.at(-1)?.scores||null;renderRecords();$('receipt').textContent='已移除此版，未改動目前輸入的成績。';},'line'));
  kept.append(card);
 }
}
$('logout').onclick=()=>{
 resetInvites();verifiedDemo=false;resumeId++;versions=[];savedQ=savedScores=null;filterActive=false;
 assess();syncMember();$('receipt').textContent='已登出並清除示範會員紀錄。訪客工具仍保留本次輸入，重新整理即可清除。';
};
syncMember();