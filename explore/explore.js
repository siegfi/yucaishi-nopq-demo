'use strict';
// 虛構任務。每條路徑包含現場回應、可追查的學群，以及兩種後續實作。
const missions = [
  {
    key:'chip', field:'半導體與 IC 設計', title:'一球怎麼算了兩分？', role:'球場計分板設計員',
    icon:'M16 16h32v32H16z M24 24h16v16H24z M24 8v8m8-8v8m8-8v8M24 48v8m8-8v8m8-8v8M8 24h8m-8 8h8m-8 8h8M48 24h8m-8 8h8m-8 8h8',
    story:'校際決賽前，裁判按住加分鍵半秒，分數從 12 跳到 14。明天就要比賽，你想先弄清楚哪件事？',
    paths:[
      ['把按鍵訊號畫成時間線','你發現晶片每一拍都讀取按鍵。連兩拍讀到「按下」，就加了兩次。怎麼分辨長按和連按？','拆解訊號與邏輯',['工程','資訊','數理化'],
        ['只在放開轉為按下時加分','長按只加一次了。若開場時按鍵已經按住，還要補一條起始規則。','畫出按、按、放、按四拍的輸入和分數，再換一個起始狀態。'],
        ['試試每次加分後停讀兩拍','長按不再重複計分，但兩次快速按鍵也可能被合併。','用兩排格子比較長按與連按，圈出漏計的那一拍。']],
      ['跟著記分員走一次比賽流程','記分員說燈亮得太慢，他以為沒按到，又補按了一下。你會改哪裡？','觀察操作與比賽節奏',['遊憩與運動','建築與設計'],
        ['按下時先亮確認燈','記分員敢放手了，場邊的人卻以為燈亮代表分數已更新。','畫出「收到按鍵」和「計分完成」兩個畫面，請同學解讀。'],
        ['讓記分員看見上一筆操作','誤按可以被發現，但確認紀錄也會占用看球的時間。','用紙卡模擬三次得分，記下記分員在哪一步移開視線。']]
    ]
  },
  {
    key:'care',field:'智慧醫療',title:'叫到號了，怎麼沒人來？',role:'候診系統設計員',
    icon:'M8 12h48v34H8z M24 54h16m-8-8v8M15 30h10l4-9 6 17 4-8h10',
    story:'模擬診間的看板顯示 37 號，走廊的小螢幕卻停在 36。有人來回走了三趟。你先從哪裡看？',
    paths:[
      ['比對兩台螢幕的更新紀錄','走廊螢幕斷線時仍顯示舊號碼，看起來卻一切正常。你要怎麼呈現？','追查資訊落差',['資訊','醫藥衛生'],
        ['保留號碼，標出最後更新時間','大家知道資料有多舊，卻不一定知道該找誰。','畫一張附有更新時間和求助位置的看板，測試五秒內能讀到什麼。'],
        ['暫時隱藏號碼，改顯示人工詢問處','不會有人把舊號碼當成新號碼，櫃台卻排起了隊。','畫出正常與斷線時的兩條動線，找出排隊交會點。']],
      ['請扮演候診者的同學帶路','同學只注意到最亮的看板，沒看到轉角的小字「第二診」。你想試哪一招？','設計清楚的空間指引',['建築與設計','社會與心理'],
        ['把診間和號碼排在一起','同學讀對了診間，但站遠一點就看不清楚。','用兩種字級做紙看板，從教室前後各讀一次。'],
        ['沿路使用相同的圖形符號','同學能跟著符號走，新來的人卻不知道符號代表哪間診室。','設計一套有文字的方向標記，記錄測試者停下來的地方。']]
    ]
  },
  {
    key:'clinic',field:'臨床醫學與溝通',title:'離開診間後，誰聽懂了？',role:'診所見習小組成員',
    icon:'M8 10h40v28H26L14 48V38H8z M28 16v16m-8-8h16M38 46h6l8 8v-8h5V26',
    story:'在一場模擬演練中，扮演病人的同學很快點頭，走出來卻問「我下一站到底去哪？」小組只剩一次重演機會。',
    paths:[
      ['先聽同學怎麼轉述剛才的話','他記住了地點，卻把先後順序顛倒。你打算怎麼說明？','傾聽與確認理解',['醫藥衛生','教育','社會與心理'],
        ['一次說一步，再讓對方自己描述','順序清楚了，但有同學覺得像被考試。','寫出兩種邀請對方重述的問法，比較哪一句聽起來更自在。'],
        ['用三張圖卡讓對方自己排順序','排序很快，兩張相似的櫃檯圖卻常被對調。','畫三張校內借書流程圖，讓同學排序，記下改圖原因。']],
      ['看看櫃台和診間怎麼交接','兩邊都想幫忙，卻都以為對方已經說明。你會先改什麼？','協調分工與尊重隱私',['管理','法政','醫藥衛生'],
        ['指定一位負責最後確認的人','分工清楚了，當他不在場時流程又中斷。','畫一張交接表，替每個步驟安排一個備援角色。'],
        ['做一張只寫下一站的提示單','拿到紙條就能走，但公開遞交時仍要考慮旁人看見什麼。','用虛構地點做一張提示單，刪掉所有不影響找路的欄位。']]
    ]
  },
  {
    key:'story',field:'生成式 AI 與創作',title:'老街海報多了一座鐘樓',role:'地方展覽編輯',
    icon:'M9 16h39v36H9z M9 44l13-14 10 11 6-7 10 11 M48 5l3 8 8 3-8 3-3 8-3-8-8-3 8-3z M18 23h4',
    story:'社團用 AI 畫了一張老街展海報。圖很漂亮，受訪的店主卻說這條街從來沒有鐘樓。明天就要開展，你想接手哪個工作？',
    paths:[
      ['核對老照片和口述故事','兩張老照片的年代不同，街角招牌也不同。你會怎麼跟觀眾說？','查證與敘事',['文史哲','大眾傳播'],
        ['並排兩個年代的照片','觀眾看出變化，也開始問照片是誰拍的。','用自畫的校園今昔圖做一張展板，標出時間與資料出處。'],
        ['保留想像圖，另寫清楚的圖說','看過圖說的人懂了，只看到轉貼圖片的人卻仍可能誤解。','做兩個版本，把「想像重建」分別放在圖內和圖外，請人辨認。']],
      ['重做海報給不同語言的訪客看','團隊決定刪掉鐘樓。換上雙語標題後，原本的老店招牌被擋住了。','跨語言的視覺表達',['外語','藝術','建築與設計'],
        ['讓招牌當主角，縮短雙語標題','畫面清爽了，外地訪客卻不懂招牌的雙關語。','挑一個虛構店名，寫出直譯與意譯，搭配兩張草圖。'],
        ['把一張海報拆成連續兩幅','兩種語言都有空間，單看第二幅卻少了背景。','畫出兩幅都能獨立閱讀的海報，請同學交換順序試讀。']]
    ]
  },
  {
    key:'garden',field:'聯網機電與農業',title:'花圃明明濕，螢幕卻喊乾',role:'校園農園觀測員',
    icon:'M31 55V30Q31 10 55 10Q55 34 31 34M31 44Q8 44 8 21Q31 21 31 44M16 55h30M32 33l12-12',
    story:'屋頂農園的感測器每天中午都顯示土很乾，園藝社卻拍到濕潤的土面。借來的第二支感測器只能用一天。',
    paths:[
      ['把兩支感測器並排，確認讀值','兩支讀值接近，但螢幕上的時間停在昨天。下一步要怎麼查？','理解測量與資料傳遞',['資訊','工程','地球與環境'],
        ['追蹤讀值從花盆到螢幕的路線','你發現傳送成功和顯示成功是兩件事。','畫一張傳遞流程圖，在每一站寫下能證明資料有到的線索。'],
        ['整理一整天的時間對照表','中午以後有一段空白，平均值看不出這個缺口。','自編六筆讀值，試著用一張圖同時標示高低和缺測時段。']],
      ['比較日照不同的兩個花盆','向陽那盆讀值較低，偏偏兩盆種的植物也不同。怎麼釐清？','設計觀察與比較條件',['生物資源','生命科學','地球與環境'],
        ['找同種植物，比較兩種位置','植物種類一致了，花盆大小卻可能影響比較。','設計一張觀察表，列出想改變的一項條件和三項固定條件。'],
        ['追蹤同一盆早晚的變化','看得出時間差，但一天還看不出長期規律。','為同一個盆栽排三天觀察時段，寫下目前還不能下的結論。']]
    ]
  },
  {
    key:'shop',field:'電商與數據分析',title:'有一百人看，只有三人買',role:'社團小店企劃',
    icon:'M10 27v26h44V27M7 25l6-14h38l6 14Q51 37 44 25Q38 37 32 25Q26 37 20 25Q13 37 7 25M25 53V38h14v15',
    story:'義賣帆布袋有一百人看過商品頁，只有三人下單。有人提議打折，有人堅持換照片。你先查什麼？',
    paths:[
      ['看看大家在哪一步離開','有二十人加入購物車，看到取貨選項後只剩三人。你想試什麼？','用數字規劃營運',['財經','管理','資訊'],
        ['增加一個取貨時段','選擇多了，也要多排人力。多賣幾個才值得？','自訂每袋盈餘和多開時段的成本，列表比較三種銷量。'],
        ['在商品頁先寫明取貨時間','加入購物車的人變少了，完成訂單的人卻多了。','假設第二次有十人加入、五人下單，比較兩次結果並選一個指標。']],
      ['聽同學說他們怎麼挑袋子','同學喜歡插畫，卻不知道能不能放下課本。你會調整哪裡？','把需求轉成商品訊息',['大眾傳播','藝術','社會與心理'],
        ['拍一張裝進課本的照片','一眼能看懂比例，卻有人想知道還能放什麼。','畫兩種裝袋示意圖，請同學說出他從圖中讀到的資訊。'],
        ['用問答寫出尺寸與使用情境','細節更清楚，但滑手機的人容易略過長文。','把三個常見問題各縮成一行，請同學找出答案並計時。']]
    ]
  }
];

// 留在本頁的暫存紀錄。動態字串只取自上方的題庫，學生筆記只寫入 value 和下載檔。
const panel = document.querySelector('#workshop');
const intro = document.querySelector('#intro');
const groups = [...new Set(missions.flatMap(m => m.paths.flatMap(p => p[3])))];
const notes = new Map();
let filter = '';
let last = null;
const art = m => `<svg aria-hidden="true" viewBox="0 0 64 64"><path d="${m.icon}"/></svg>`;
const button = (action,label,cls='button secondary') => `<button type="button" class="${cls}" data-do="${action}">${label}</button>`;
const back = () => button('all','← 換一個任務','plain');
const choice = (item,i) => button('pick'+i,`<span>${i ? 'B':'A'}</span>${item[0]}`,'option');
let current, first, second;
function moveFocus(){
  const target = panel.querySelector('h2');
  target.tabIndex = -1;
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'start'});
}
function catalogue(focus){
  intro.hidden = false;
  panel.innerHTML = `<div class="toolbar"><h2>想試哪一份工作？</h2>
    <label>從學群找任務 <select id="filter"><option value="">全部學群</option>${groups.map(g=>`<option ${g===filter?'selected':''} value="${g}">${g}學群</option>`).join('')}</select></label></div>
    <p class="muted" role="status" id="count"></p><div class="deck"></div>
    ${last ? button('last','回到上一次的探索筆記','plain') : ''}`;
  const select = panel.querySelector('select');
  function draw(){
    filter = select.value;
    const list = missions.filter(m => !filter || m.paths.some(p=>p[3].includes(filter)));
    panel.querySelector('#count').textContent = filter ? `找到 ${list.length} 個任務。卡片上標出與${filter}學群相關的做法，你可以自由選擇。` : '六個模擬現場，選一個讓你好奇的問題。';
    panel.querySelector('.deck').innerHTML = list.map(m => {
      const related = m.paths.find(p=>p[3].includes(filter));
      return button(m.key,`<span class="scene ${m.key}">${art(m)}<span>${m.field}</span></span>
        <strong>${m.title}</strong><span class="muted">${related?'可試試「'+related[0]+'」':m.role}</span><span class="start">進入現場 →</span>`,'mission');
    }).join('');
  }
  select.onchange = draw;
  draw();
  if(focus) moveFocus();
}
function stage(){
  intro.hidden = true;
  const path = current.paths[first];
  panel.innerHTML = `<div class="desk">${back()}
    <div class="scene ${current.key}">${art(current)}<span>${current.role} · 選擇 ${path?2:1} / 2</span></div>
    <h2>${current.title}</h2>
    ${path?`<p class="taken">你先選了「${path[0]}」</p>`:''}
    <p class="lead">${path?path[1]:current.story}</p>
    <div class="choices">${(path?path.slice(4):current.paths).map(choice).join('')}</div>
    ${path?button('again','回上一步','plain'):''}</div>`;
  moveFocus();
}
function describe({m,a,b}){
  const p=m.paths[a], end=p[4+b];
  return {p,end,key:m.key+a+b,fields:p[3].map(g=>g+'學群').join('、')};
}
function result(){
  intro.hidden = true;
  const here={m:current,a:first,b:second};
  const {p,end,key,fields}=describe(here);
  const previous = last && describe(last);
  const compare = previous && previous.key!==key ?
    `<aside class="compare"><h3>把兩次選擇放在一起</h3><p>上次在「${last.m.field}」，你選了「${previous.end[0]}」。</p>
    <p>這次在「${current.field}」，你選了「${end[0]}」。</p><strong>哪件事讓你想再花一個下午？為什麼？</strong></aside>` : '';
  last=here;
  panel.innerHTML = `<div class="desk">${back()}<div class="scene ${current.key}">${art(current)}<span>探索筆記 · ${current.field}</span></div>
    <h2>你試了「${p[2]}」</h2>
    <p>${p[0]} → ${end[0]}</p><p class="notice">${end[1]}</p>
    <h3>可以繼續認識的學群</h3><p>${fields}</p>
    <p class="muted">這些方向來自你剛試的工作。可以翻翻相關科系的課程，看看哪一門讓你想動手試。兩次選擇無法判定性向。</p>
    <h3>這週動手做</h3><p class="task">${end[2]}</p>
    ${compare}
    <label for="thought"><strong>我最想繼續追的是什麼？</strong>（選填）</label>
    <textarea id="thought" maxlength="400" rows="3" autocomplete="off" spellcheck="false" placeholder="哪一步讓我好奇？我打算怎麼試？" aria-describedby="notehelp"></textarea>
    <p class="muted" id="notehelp">不必填姓名或聯絡資料。筆記只留在這一頁，重新整理或離開前請先下載。</p>
    <div class="actions">${button('save','下載探索筆記（TXT）','button primary')}${button('all','再選一張來比較')}${button('retry','改選第二步','plain')}</div>
    <h3>完成小任務後，再整理自己的經驗</h3>
    <p>保留初稿、實作結果和修改理由。模擬選擇不能當成參加營隊的紀錄。</p>
    <div class="actions"><a class="button secondary" href="../how/index.html#materials">盤點我做過的事</a><a class="text-link" href="../rules/index.html">了解校系規則</a></div></div>`;
  const input = panel.querySelector('#thought');
  input.value = notes.get(key) || '';
  input.oninput = () => notes.set(key,input.value);
  moveFocus();
}
function download(){
  const {p,end,fields}=describe(last);
  const lines=['NOPQ通｜產業探索筆記（模擬體驗）',current.field+' · '+current.title,current.story,'我的第一步：'+p[0],p[1],'接下來：'+end[0],end[1],'試過的工作：'+p[2],'想了解的方向：'+fields,'下次想試：'+end[2],'我的想法：'+panel.querySelector('#thought').value,'完成後補記實際做法、結果和調整。這份筆記不代表參加營隊或性向評量。'];
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'}));
  link.download='NOPQ通_'+current.field+'_探索筆記.txt';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
panel.addEventListener('click',e=>{
  const action=e.target.closest('button')?.dataset.do;
  if(!action) return;
  if(action==='all'){ filter=''; catalogue(true); return; }
  if(action==='save'){ download(); return; }
  if(action==='last'){ current=last.m; first=last.a; second=last.b; result(); return; }
  if(action==='retry'){ stage(); return; }
  if(action==='pick0'||action==='pick1'){
    const value=Number(action.slice(-1));
    if(first===undefined){ first=value; stage(); }
    else { second=value; result(); }
    return;
  }
  if(action!=='again') current=missions.find(m=>m.key===action);
  first=undefined;
  stage();
});
current=missions.find(m=>m.key===location.hash.slice(1));
if(current) stage();
else catalogue(false);
