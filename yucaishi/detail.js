'use strict';
// 免費版與學生端使用同一套 assessDept、convertScore、deptSubjects 和校系資料。
// 計算留在頁內。所有資料欄位以文字節點顯示。
const zones={all:'全部',safe:'保底',reach:'正常',dream:'夢幻',other:'另查簡章',missing:'缺科或未達'};
const controls=['scope','region','school','avoid','keyword','order'];
let activeZone='all',selected=[],ranked=[],lookup=new Map();
const opt=(value,label)=>new Option(label,value);
function action(label,fn,cls='outline'){
 const b=make('button',label,cls);b.type='button';b.onclick=fn;return b;
}
const labelOf=d=>d.school+' · '+d.dept;
const subjectName=k=>k==='nat'?'自然':k==='math'?'數學':subject(k);
const sign=n=>n==null?'未提供':(n>0?'+':'')+Math.round(n*10)/10;
const list=(items,empty='無資料')=>items.filter(Boolean).join('、')||empty;
const entries=(m,unit='')=>list(Object.entries(m||{}).map(([k,n])=>subjectName(k)+' '+n+unit));
function noteLine(box,k,v){
 const line=make('p','','fact');line.append(make('strong',k),make('span',String(v)));box.append(line);
}
function filterSetup(){
 if(typeof CAAC_DEPTS==='undefined')return;
 const populate=(id,vals)=>[...new Set(vals.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-Hant')).forEach(v=>$(id).add(opt(v,v)));
 populate('scope',CAAC_DEPTS.map(d=>d.group));populate('school',CAAC_DEPTS.map(d=>d.school));
 const regions={北:'北部',中:'中部',南:'南部',東:'東部',離島:'離島'};
 for(const r of new Set(CAAC_DEPTS.map(d=>d.region).filter(Boolean)))$('region').add(opt(r,regions[r]||r));
 subjects.slice(0,6).forEach(k=>$('avoid').add(opt(k,'排除'+subject(k))));
}
function resetFilter(){
 controls.forEach(id=>$(id).value='');activeZone='all';filterActive=false;assess();
}
function packChoice(){return {selected:[...selected],values:controls.map(id=>$(id).value),activeZone,source:$('source').value,group:filterActive&&savedQ?savedQ.picks.map(r=>r.name):null};}
function loadChoice(v){
 selected=v.selected.slice();controls.forEach((id,i)=>$(id).value=v.values[i]);
 $('source').value=v.source;activeZone=v.activeZone;
 filterActive=!!(v.group&&savedQ&&v.group.join()===savedQ.picks.map(r=>r.name).join());
}
function compareDetail(row,scores){
 const {a,d}=row, box=make('details','','breakdown');
 box.append(make('summary','檢定、歷年門檻與二階項目'));
 const group=make('div','','facts');
 group.append(make('h3','116 學年　第一階段'));
 noteLine(group,'招生名額',d.quota??'無資料');
 noteLine(group,'當年採計',list((d.counted||[]).map(subjectName),'詳見簡章'));
 noteLine(group,'檢定',entries(d.thresholds)+(d.listen?'，英聽 '+d.listen:''));
 if(d.thresholds?.math_a&&d.thresholds?.math_b)noteLine(group,'數學條件',({either:'數 A 或數 B 擇一',both:'兩科皆採計'})[mathRuleOf(d)]||'請查簡章的數學採計方式');
 if(a.checkEdge?.length)noteLine(group,'剛好達檢定',a.checkEdge.map(subjectName).join('、'));
 const mults=Object.entries(d.mults||{}).filter(([,v])=>v).map(([k,v])=>subjectName(k)+' '+v+' 倍');
 if(d.combined?.subjs?.length)mults.push(d.combined.subjs.map(subjectName).join('＋')+' '+d.combined.mult+' 倍');
 noteLine(group,'篩選倍率',list(mults,'請核對簡章'));
 if(d.otherExam)noteLine(group,'其他要求',d.otherExam==='apcs'?'APCS':'術科');
 if(d.changed)noteLine(group,'跨年差異','採計有變動，請查當年度條件。');
 group.append(make('h3','115 學年　歷年比較'));
 const history=CAAC_HISTORY[d.id]?.['115'],old=typeof CAAC_115_SCREEN!=='undefined'&&d.match115?CAAC_115_SCREEN[d.match115]:null;
 noteLine(group,'去年名額',history?.quota??old?.q??'無對應資料');
 if(old?.m)noteLine(group,'去年倍率',entries(old.m,' 倍'));
 const cuts=Object.entries(history?.passStandard||{}).filter(([,n])=>n!=null).map(([k,n])=>subjectName(k)+' '+n);
 for(const c of history?.passCombo||[])cuts.push((c.subjects||[]).map(subjectName).join('＋')+' 合計 '+c.threshold);
 if(history?.passTotal!=null)cuts.push('加權總分 '+history.passTotal);
 noteLine(group,'通過分數',list(cuts,'沒有可比門檻'));
 const ref=deptSubjects(d).filter(k=>scores[k]!=null).map(k=>subjectName(k)+' '+convertScore(k,scores[k],INPUT_YEAR,BASIS_YEAR));
 noteLine(group,'我的級分對照',list(ref,'缺少可比較的科目'));
 for(const k of deptSubjects(d)){
  const n=scores[k],cut=history?.passStandard?.[k]??(k==='sci'?history?.passStandard?.nat:null);
  const v=n==null?'未填':n+' 級分 · '+(['底標','後標','均標','前標','頂標'][getStudentLevel(k,n)]||'未達底標');
  const gap=cut==null?'':(' ／ 去年 '+cut+(n==null?'':'，相差 '+sign(convertScore(k,n,INPUT_YEAR,BASIS_YEAR)-cut)));
  noteLine(group,subjectName(k),v+gap);
 }
 if(row.grade)noteLine(group,'最不利條件差距',gapText(a));
 group.append(make('h3','116 學年　第二階段'));
 const st=d.stage2;
 noteLine(group,'學測占比',st?.gsatPct==null?'無資料':st.gsatPct+'%');
 noteLine(group,'甄試項目',list((st?.items||[]).map(it=>it.name+(it.pct==null?'':' '+it.pct+'%')),'請查校系分則'));
 noteLine(group,'資料來源','育才仕 116 校系對照表、115 篩選紀錄。2026/12/16 核對試算版本。');
 const link=make('a','到甄選委員會查分則 ↗');link.href='https://www.cac.edu.tw/';link.target='_blank';link.rel='noopener noreferrer';group.append(link);box.append(group);return box;
}
function gapText(a){
 if(!a.grade||a.grade.margin==null)return '沒有可比較分數';
 return (({std:'單科',combo:'合科',total:'加權總分'})[a.grade.kind]||'差距')+' '+sign(a.grade.margin)+' 分';
}
function drawChoice(){
 const box=$('shortlist');box.replaceChildren();$('chosenCount').textContent='我的志願比較　'+selected.length+' / 6';
 if(!selected.length){box.append(make('p','從下方校系加入比較，可調整順序，最多比較六個。','mini'));return;}
 let n=0;
 for(const id of selected){
  const row=lookup.get(id);if(!row)continue;
  const i=n++, card=make('article','','chosen');
  card.append(make('strong',(i+1)+'　'+labelOf(row.d)),make('p',row.grade?zones[row.zone]+' · '+gapText(row.a):row.reason.join('。')||states[row.tag]||'查簡章'));
  const buttons=make('div','','actions');
  function move(to){[selected[to],selected[i]]=[selected[i],selected[to]];drawChoice();}
  if(i>0)buttons.append(action('上移',()=>move(i-1)));
  if(i<selected.length-1)buttons.append(action('下移',()=>move(i+1)));
  buttons.append(action('移除',()=>toggleChoice(id),'line'));
  card.append(buttons);box.append(card);
 }
 const mix=Object.keys(zones).slice(1).map(z=>[zones[z],selected.filter(id=>lookup.get(id)?.zone===z).length]).filter(([,n])=>n);
 box.prepend(make('p',mix.map(([s,n])=>s+' '+n).join('　'),'mark'));
 if(new Set(selected.map(id=>lookup.get(id)?.d.group)).size>3)box.append(make('p','跨了三個以上學群，請留意準備時間和各系要求。'));
}
function toggleChoice(id){
 if(selected.includes(id))selected=selected.filter(k=>k!==id);
 else if(selected.length>=6){$('selectionNote').textContent='已選六個。先從比較清單移除一個，再加入其他校系。';$('selectionNote').scrollIntoView({block:'center'});return;}
 else selected.push(id);
 $('selectionNote').textContent='';drawChoice();
 for(const b of document.querySelectorAll('[data-choose]'))paintChoice(b);
}
function paintChoice(b){
 const chosen=selected.includes(b.dataset.choose);b.setAttribute('aria-pressed',String(chosen));b.textContent=chosen?'已加入 · 移除':'加入比較';
}
function detailed(scores,rows,reset){
 $('returnScore').closest('aside').hidden=false;
 lookup=new Map(rows.map(r=>[r.d.id,r]));
 const word=$('keyword').value.trim().replaceAll('台','臺').toLowerCase();
 const set=rows.filter(({d})=>(!word||(d.school+d.dept+d.id).replaceAll('台','臺').toLowerCase().includes(word))&&
 (!filterActive||savedQ.picks.some(r=>d.group===r.name+'學群'||d.group===r.name))&&
 (!$('scope').value||d.group===$('scope').value)&&(!$('school').value||d.school===$('school').value)&&
 (!$('region').value||d.region===$('region').value)&&(!$('avoid').value||!deptSubjects(d).includes($('avoid').value)));
 const zoneBar=$('zones');zoneBar.replaceChildren();
 for(const [z,title] of Object.entries(zones)){
  const count=z==='all'?set.length:set.filter(r=>r.zone===z).length;
  const b=action(title+' '+count,()=>{activeZone=z;assess();},'opt');
  b.dataset.zone=z;b.setAttribute('aria-pressed',String(activeZone===z));zoneBar.append(b);
 }
 ranked=set.filter(r=>activeZone==='all'||r.zone===activeZone);
 ranked.sort((a,b)=>$('order').value==='school'?labelOf(a.d).localeCompare(labelOf(b.d),'zh-Hant'):Number(!a.grade)-Number(!b.grade)||($('order').value==='chance'?(b.a.level??-1)-(a.a.level??-1):0));
 $('summary').textContent=ranked.length?'找到 '+ranked.length+' 個校系，顯示前 '+Math.min(limit,ranked.length)+' 個。':'這一區沒有符合的系，試試「全部」或清除篩選。';
 for(const row of ranked.slice(0,limit)){
  const {d,tag,reason,grade,a,zone}=row,el=make('article','','listrow dept');
  el.append(make('small',d.id+'　'+(d.group||'')+'　'+(d.region||'')),make('b',labelOf(d)),
    make('p',reason.join('。')||(grade?'歷年落點參考　'+zones[zone]+' · '+grade+'　'+gapText(a):states[tag]||'請核對簡章'),'judgment'),
    make('p','116 名額 '+(d.quota??'無資料')+'　採計 '+list((d.counted||[]).map(subjectName),'查簡章'),'mini'));
  const btn=action('加入比較',()=>toggleChoice(d.id));btn.dataset.choose=d.id;paintChoice(btn);
  el.append(btn,compareDetail(row,scores));$('assessment').append(el);
 }
 $('more').hidden=limit>=ranked.length;drawChoice();
}
document.addEventListener('DOMContentLoaded',()=>{
 filterSetup();for(const id of ['scope','school','region','avoid','order'])$(id).onchange=()=>assess();
 $('clearFilters').onclick=resetFilter;
});