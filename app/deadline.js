'use strict';
// 2026-11-28 做事的頁面也要看得到「這一系的上傳截止日與還有幾天」（人設實測 1、13、18 條）。
// 資料只用 my_schedule()（後端 29l）回的 events 裡 kind 是 uploadDeadline 的那幾筆；天數用後端的 daysLeft，今天用後端的 today，不用手機時鐘。
// 叫一次、記在記憶體；換使用者（S.uid 不同）就丟掉重叫；不用瀏覽器儲存。讀不到＝當沒有資料，不報錯、不跳訊息。
// 頁面一律先畫、截止日算好再補（dlSlot 先畫空位，資料回來 dlPaint 填字）；已經讀過的就直接帶字，重畫時不閃。
// 用到 sched.js 的 schedDate（執行時才查；沒有就用這裡自己的寫法）、core.js 的 S、call、esc。載入順序：core.js 之後、用到它的頁面之前。

const DL = { uid: null, p: null, r: undefined, at: 0, busy: false };   // r：undefined＝還沒回來，null＝讀不到，其餘＝my_schedule 的回傳
const DL_FAIL_MS = 60000;   // 讀不到時 60 秒內不再重叫（寫稿頁每次重畫都會問一次）；之後下一次畫面再試
const DL_NO_DATA = '這一系的截止日還沒整理進來，請看簡章。';
const DL_NO_DEADLINE = '簡章沒寫上傳截止日。';
const DL_FIRST = '最早的';
const DL_WD = '日一二三四五六';
const dlYmd = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? [+m[1], +m[2], +m[3]] : null; };

// ── 純函式（不碰頁面、不連網）──
function dlDateText(s, withYear) {   // 「2027-05-04」→「5/4（二）」；跨年→「2027/5/4（二）」
  const p = dlYmd(s); if (!p) return '';
  const base = typeof schedDate === 'function' ? schedDate(s) : `${p[1]}/${p[2]}（${DL_WD[new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()]}）`;
  return (withYear ? p[0] + '/' : '') + base;
}
function dlDays(ev, today) {   // 後端的 daysLeft 優先；沒有才用後端的 today 自己減
  if (typeof ev.daysLeft === 'number') return ev.daysLeft;
  const a = dlYmd(ev.date), b = dlYmd(today); if (!a || !b) return null;
  return Math.round((Date.UTC(a[0], a[1] - 1, a[2]) - Date.UTC(b[0], b[1] - 1, b[2])) / 86400000);
}
function dlText(ev, today) {   // 一筆上傳截止 → 要顯示的字；日期壞掉回空字串
  const p = dlYmd(ev && ev.date); if (!p) return '';
  const t = dlYmd(today), yr = !!(t && t[0] !== p[0]), n = dlDays(ev, today);
  if (n !== null && n < 0) return `已過上傳截止（${yr ? p[0] + '/' : ''}${p[1]}/${p[2]}）`;
  const tail = n === null ? '' : n === 0 ? '今天截止' : `還有 ${n} 天`;
  return `上傳截止 ${dlDateText(ev.date, yr)}` + (tail ? `｜${tail}` : '');
}
function dlUploads(r) {   // 這位學生志願裡所有的上傳截止，日期早的在前
  const ev = r && Array.isArray(r.events) ? r.events : [];
  return ev.filter((e) => e && e.kind === 'uploadDeadline' && dlYmd(e.date)).slice().sort((a, b) => (String(a.date) < String(b.date) ? -1 : String(a.date) > String(b.date) ? 1 : (a.rank || 0) - (b.rank || 0)));
}
function dlHasData(r) {   // 有行程資料＝志願裡有日期，或至少一系在 DeptSchedule 有一列
  if (!r || typeof r !== 'object' || r.ok === false) return false;
  return (Array.isArray(r.events) && r.events.length > 0) || (Array.isArray(r.depts) && r.depts.some((d) => d && d.hasSchedule));
}
function dlOf(r, code) { return dlUploads(r).find((e) => String(e.deptCode) === String(code)) || null; }   // 依系代碼取上傳截止
function dlEarliest(r) { return dlUploads(r).find((e) => { const n = dlDays(e, r.today); return n === null || n >= 0; }) || null; }   // 志願裡還沒過（含今天）的最早一筆；全過了回 null
function dlLine(r, code) {   // 一系那一行的字：有上傳截止／這一系有行程但沒寫上傳截止／這一系的行程還沒整理（含整體讀不到、depts 找不到這一系）
  if (!dlHasData(r)) return DL_NO_DATA;
  const ev = dlOf(r, code); if (ev) return dlText(ev, r.today);
  const d = (Array.isArray(r.depts) ? r.depts : []).find((x) => x && String(x.deptCode) === String(code));   // depts[] 用 deptCode 對系代碼（29l 第 173 行）
  return d && d.hasSchedule ? DL_NO_DEADLINE : DL_NO_DATA;
}
function dlEarliestLine(r) {   // 寫稿頁 N、O 用：沒有還沒過的截止日就回空字串（不顯示）
  const ev = dlEarliest(r); return ev ? DL_FIRST + dlText(ev, r.today) : '';
}
function dlMapOf(r, items) {   // 給準備指引頁：系代碼 → 字
  const out = {}; (items || []).forEach((it) => { out[String(it.deptCode)] = dlLine(r, it.deptCode); }); return out;
}

// ── 取資料（叫一次、記在記憶體）──
async function dlFetch() {
  try { const r = await call('my_schedule', {}, { quiet: true }); return r && typeof r === 'object' && r.ok !== false ? r : null; }
  catch (e) { return null; }   // 登入過期、斷線、後端沒有這支：一律當沒有資料
}
function dlLoad() {   // 回 Promise（永遠不會 reject）；同一位使用者重複用同一份；換人就重叫
  const uid = S.uid || '';
  if (DL.uid !== uid) { DL.uid = uid; DL.p = null; DL.r = undefined; DL.busy = false; DL.at = 0; }
  if (DL.p && (DL.busy || DL.r !== null || Date.now() - DL.at < DL_FAIL_MS)) return DL.p;
  DL.busy = true; DL.at = Date.now();
  const p = dlFetch().then((r) => { if (DL.p === p) { DL.r = r; DL.busy = false; DL.at = Date.now(); dlPaint(); } return r; });
  DL.p = p; return p;
}
// ── 畫面：先放空位（已讀過就直接帶字），資料回來再填；code＝系代碼，'*'＝志願裡最早的；沒有代碼就不放 ──
function dlSlot(code) {
  if (code === undefined || code === null || code === '') return '';
  try { dlLoad(); } catch (e) { /* 不影響畫面 */ }
  const c = String(code), text = DL.r === undefined ? '' : c === '*' ? dlEarliestLine(DL.r) : dlLine(DL.r, c);
  return `<div class="muted small" data-dl="${esc(c)}">${esc(text)}</div>`;
}
function dlPaint() {   // 把畫面上所有空位填上字（換頁後找不到的就略過）
  if (DL.r === undefined || typeof document === 'undefined') return;
  try { document.querySelectorAll('[data-dl]').forEach((el) => { const c = el.getAttribute('data-dl'); el.textContent = c === '*' ? dlEarliestLine(DL.r) : dlLine(DL.r, c); }); } catch (e) { /* 不影響畫面 */ }
}
