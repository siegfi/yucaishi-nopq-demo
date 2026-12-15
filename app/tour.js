// 學生首頁初次使用教學；五張卡的文字集中在這裡，改字時只改這張表。
const TOUR_CARDS = [   // 11-28 教育長定稿（主線轉）；11-28 用詞表 v0.1：第 3 張照 E 組那一句、第 4 張小標字樣改「還沒交給老師」（同 mine.js 標籤）
  '首頁會告訴你下一步該做什麼。',   // 11-28 13:0x 教育長改（主線轉）：首頁還沒有「第幾步」，等準備時程上線再加回去
  '先到「我的學習歷程」把高中做過的事放進來，再到「撰寫NOPQ」寫每個系要交的文章；有學校指引的系，寫稿時會列出學校在問什麼。',
  '不管是放檔還是寫稿，按「儲存」只有你看得到，老師還沒收到。',
  '要再按一次「交給老師」那一顆，老師才會收到；畫面上寫著「還沒交給老師」的，就是還沒交。',
  '到「我要交的」看每一篇走到哪；被老師退回的，照意見改完再交一次。',
];

const TOUR_SCOPE = 'tour';
let tourLoginUid = '', tourShownThisLogin = false;

const tourKey = () => 'ycs-keep:' + (S.uid || 'x') + ':' + TOUR_SCOPE;
function tourForCurrentLogin() {
  if (!S.uid) return false;
  if (tourLoginUid !== S.uid) { tourLoginUid = S.uid; tourShownThisLogin = false; }
  return true;
}
function tourWasSeen() {
  try { if (localStorage.getItem(tourKey()) === 'done') return true; } catch (e) { /* 改查這次登入的記憶 */ }
  try { return sessionStorage.getItem(tourKey()) === 'done'; } catch (e) { return false; }
}
function tourRemember() {
  tourShownThisLogin = true;
  try { localStorage.setItem(tourKey(), 'done'); return; } catch (e) { /* 改記這次登入 */ }
  try { sessionStorage.setItem(tourKey(), 'done'); } catch (e) { /* 儲存不能用時，這次登入仍不再自動出現 */ }
}
function tourHtml() {
  const open = tourForCurrentLogin() && !tourShownThisLogin && !tourWasSeen();
  return `<details id="student-tour" class="hint page-help"${open ? ' open' : ''}>
    <summary>第一次用？</summary>
    <div class="page-help-body"><ul>${TOUR_CARDS.map((tip) => `<li>${esc(tip)}</li>`).join('')}</ul>
      <button type="button" class="linkbtn" id="student-tour-skip">收合說明</button>
    </div>
  </details>`;
}
function tourMount() {
  const box = $('student-tour');
  box.addEventListener('toggle', () => { if (!box.open && box.isConnected && tourForCurrentLogin()) tourRemember(); });
  $('student-tour-skip').addEventListener('click', () => { box.open = false; box.querySelector('summary').focus(); });
}
