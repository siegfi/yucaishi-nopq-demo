// 學生首頁初次使用教學；五張卡的文字集中在這裡，改字時只改這張表。
const TOUR_CARDS = [   // 11-28 教育長定稿（主線轉）；11-28 用詞表 v0.1：第 3 張照 E 組那一句、第 4 張小標字樣改「還沒交給老師」（同 mine.js 標籤）
  '首頁會告訴你下一步該做什麼。',   // 11-28 13:0x 教育長改（主線轉）：首頁還沒有「第幾步」，等準備時程上線再加回去
  '先到「我的學習歷程」把高中做過的事放進來，再到「撰寫NOPQ」寫每個系要交的文章；有學校指引的系，寫稿時會列出學校在問什麼。',
  '不管是放檔還是寫稿，按「儲存」只有你看得到，老師還沒收到。',
  '要再按一次「交給老師」那一顆，老師才會收到；畫面上寫著「還沒交給老師」的，就是還沒交。',
  '到「我要交的」看每一篇走到哪；被老師退回的，照意見改完再交一次。',
];

const TOUR_SCOPE = 'tour';
let tourLoginUid = '', tourShownThisLogin = false, tourIsOpen = false, tourBodyOverflow = '';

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
function tourClose(remember) {
  const box = document.getElementById('student-tour');
  if (box) box.remove();
  document.body.style.overflow = tourBodyOverflow;
  document.removeEventListener('keydown', tourEsc);
  tourIsOpen = false;
  if (remember) tourRemember();
}
function tourEsc(ev) { if (ev.key === 'Escape') tourClose(true); }
function tourOpen() {
  if (!tourForCurrentLogin() || tourIsOpen) return;
  tourIsOpen = true;
  tourBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  const box = document.createElement('div');
  box.id = 'student-tour';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'student-tour-title');
  box.style.cssText = 'position:fixed;z-index:1000;inset:0;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(0,0,0,.58);box-sizing:border-box;overflow-y:auto;';
  const card = document.createElement('section');
  card.className = 'card';
  card.style.cssText = 'width:100%;max-width:560px;max-height:calc(100dvh - 24px);box-sizing:border-box;overflow-y:auto;margin:auto;padding:20px;';
  box.appendChild(card);
  document.body.appendChild(box);
  let at = 0;
  const draw = () => {
    const first = at === 0, last = at === TOUR_CARDS.length - 1;
    card.innerHTML = `<div class="row spread" style="align-items:start;gap:12px"><h2 id="student-tour-title" style="margin:0">怎麼用</h2><button type="button" class="btn ghost sm" id="student-tour-skip" style="min-height:44px">跳過</button></div>
      <p class="muted small" style="margin:16px 0 8px">第 ${at + 1} 張／共 ${TOUR_CARDS.length} 張</p>
      <p style="margin:0;line-height:1.7;font-size:18px">${TOUR_CARDS[at]}</p>
      <div class="row" style="margin-top:24px;gap:8px;justify-content:${first ? 'flex-end' : 'space-between'}">${first ? '' : '<button type="button" class="btn ghost" id="student-tour-prev" style="min-height:44px">上一張</button>'}<button type="button" class="btn" id="student-tour-next" style="min-height:44px">${last ? '開始用' : '下一張'}</button></div>`;
    card.querySelector('#student-tour-skip').addEventListener('click', () => tourClose(true));
    const prev = card.querySelector('#student-tour-prev'); if (prev) prev.addEventListener('click', () => { at--; draw(); });
    card.querySelector('#student-tour-next').addEventListener('click', () => { if (last) tourClose(true); else { at++; draw(); } });
  };
  draw();
  document.addEventListener('keydown', tourEsc);
  card.querySelector('#student-tour-skip').focus();
}
function tourMaybeOpen() {
  if (!tourForCurrentLogin() || tourShownThisLogin || tourWasSeen()) return;
  tourOpen();
}
ACT.tourOpen = () => tourOpen();
