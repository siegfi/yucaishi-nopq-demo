'use strict';
// 2026-11-25 第 ① 步：首頁行程卡。讀 my_schedule()（後端 29l 多回 today 與每件的 daysLeft）；天數只用後端的 daysLeft，不用手機時鐘算。
// 回傳沒有 today、或函式不存在：整張卡不畫。卡不用 .card.active、不用 data-loading（看門狗會把它換成整頁失敗卡）。
// 畫面上的字：行程、下一個截止、還有 n 天、今天截止、看全部日期、選好志願那一句（12_五入口畫面稿_說明_v0.1.md 第 4 節新字表第 12、15、16、20、21 列）；收起＝待確認表第 84 條。
// 2026-11-25 第 ③ 步：行程卡加課（my_schedule 的 classes）與〔看上課頁〕；字照 nopq_step3_class_frontend_plan_20261125.md 第 4 節新字表第 13、14 行（課、申請、看上課頁）。

const SCHED = { r: null, open: false, loading: null, topOpen: false, topCollapsed: false, err: '' };
const SCHED_WD = '日一二三四五六';
const schedYmd = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? [+m[1], +m[2], +m[3]] : null; };
function schedDate(s) {   // 「2027-05-04」→「5/4（二）」；用年月日拆開組，不用 new Date(字串)（會被當零時區）
  const p = schedYmd(s); if (!p) return '';
  return `${p[1]}/${p[2]}（${SCHED_WD[new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()]}）`;
}
// 2026-11-28 合併表第 13 條：跟今天不同年的日期帶西元年（「2027/3/3（三）」，跟 deadline.js 同一種寫法）。schedDate 不改（deadline.js 會用它）
function schedDateY(s, today) {
  const p = schedYmd(s), t = schedYmd(today); if (!p) return '';
  return (t && p[0] !== t[0] ? p[0] + '/' : '') + schedDate(s);
}
// 2026-11-28 合併表第 17 條：官方日期把終點字樣寫出來——報名期間寫「m/d 截止」，公告結果的寫「放榜」類小標
const SCHED_KEY = [[/網路報名期間/, 'cut'], [/第一階段篩選結果公告/, '一階放榜'], [/公告錄取名單/, '放榜'], [/統一分發結果公告/, '分發放榜']];
function schedKeyHtml(g, today) {
  const k = SCHED_KEY.find((x) => x[0].test(g.label || ''));
  if (k && k[1] === 'cut') return g.end && g.end !== g.date ? `　<b>${esc(schedDateY(g.end, today))} 截止</b>` : '';
  if (k) return ` <span class="pill ok">${esc(k[1])}</span>`;
  return g.kind === 'result' ? ' <span class="pill ok">放榜</span>' : '';
}
// 把 events 與 general 攤成一串，照日期排；同一天、同一件事的系併成一列
function schedItems(r) {
  const out = [];
  (r.events || []).forEach((e) => {
    if (!schedYmd(e.date)) return;
    out.push({ date: String(e.date).slice(0, 10), end: e.endDate ? String(e.endDate).slice(0, 10) : '', kind: e.kind || '', label: e.label || '', name: (e.schoolName || '') + (e.name || ''), daysLeft: e.daysLeft });
  });
  (r.general || []).forEach((g) => {
    const from = schedYmd(g.dateFrom) ? g.dateFrom : g.dateTo;   // 2026-11-28：只有截止日的（例：複查申請截止、各大學公告錄取名單）原本整筆被略過
    if (!schedYmd(from)) return;
    out.push({ date: String(from).slice(0, 10), end: g.dateTo ? String(g.dateTo).slice(0, 10) : '', kind: 'general', label: g.label || '', name: '', daysLeft: g.daysLeft });
  });
  out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const by = new Map(), rows = [];
  out.forEach((x) => {
    const k = x.date + '|' + x.kind + '|' + x.label; let g = by.get(k);
    if (!g) { g = Object.assign({}, x, { names: [] }); by.set(k, g); rows.push(g); }
    if (x.name && !g.names.includes(x.name)) g.names.push(x.name);
  });
  return rows;
}
const schedWho = (g) => (g.names.length > 1 ? `${g.names[0]} 等 ${g.names.length} 系` : g.names[0] || '');
function schedTail(g) {   // 還有 n 天；當天的繳交截止寫「今天截止」。n 一律是後端的 daysLeft
  const n = g.daysLeft; if (typeof n !== 'number') return '';
  return n > 0 ? `還有 ${n} 天` : n === 0 && g.kind === 'uploadDeadline' ? '今天截止' : '';
}
function schedRowHtml(g, today) {
  const sameY = g.end && schedYmd(g.end) && schedYmd(g.date) && schedYmd(g.end)[0] === schedYmd(g.date)[0];
  const dt = schedDateY(g.date, today) + (g.end && g.end !== g.date ? '～' + (sameY ? schedDate(g.end) : schedDateY(g.end, today)) : ''), who = schedWho(g), tail = schedTail(g);
  return `<div class="sched-row"><span><span class="pill">申請</span>　<b>${esc(dt)}</b>　${esc(g.label)}${schedKeyHtml(g, today)}${who ? '　' + esc(who) : ''}</span>${tail ? `<span class="muted">${esc(tail)}</span>` : ''}</div>`;   // 2026-11-25 第 ③ 步：小標「申請」（全站共同日期也標）
}
function schedTopRender() {
  const el = $('sched-top'), r = SCHED.r; if (!el || !r || r.today == null) return;
  const rows = schedItems(r).filter((g) => typeof g.daysLeft !== 'number' || g.daysLeft >= 0).slice(0, 3);
  if (!rows.length) { el.classList.add('hidden'); return; }
  if (SCHED.topCollapsed && window.matchMedia('(max-width:640px)').matches) { el.innerHTML = '<button type="button" class="linkbtn sched-top-mini" data-act="schedTopShow">最近行程</button>'; el.classList.remove('hidden'); return; }
  const shown = SCHED.topOpen ? rows : rows.slice(0, 1);
  const detail = `<button type="button" class="linkbtn" data-act="schedTop">${SCHED.topOpen ? '收合' : '展開'}</button>`;
  const hide = '<button type="button" class="linkbtn sched-top-hide" data-act="schedTopHide">收起</button>';
  el.innerHTML = `<div class="sched-top-row">${shown.map((g) => schedRowHtml(g, r.today)).join('')}${detail}${hide}</div>`;
  el.classList.remove('hidden');
}
function schedTopSave() { try { sessionStorage.setItem('ycs-sched-top', SCHED.topCollapsed ? 'collapsed' : (SCHED.topOpen ? 'open' : 'closed')); } catch (e) { /* 不支援時仍可當次操作 */ } }
ACT.schedTop = () => { SCHED.topOpen = !SCHED.topOpen; schedTopSave(); schedTopRender(); };
ACT.schedTopHide = () => { SCHED.topCollapsed = true; schedTopSave(); schedTopRender(); };
ACT.schedTopShow = () => { SCHED.topCollapsed = false; schedTopSave(); schedTopRender(); };
// 2026-11-25 第 ③ 步：課（my_schedule 的 classes；一對一 kind 是 tutor、直播課 kind 是 live）。日期與時間一律換成台北時間；daysLeft 是後端算的，負的（今天以前）不列；今天稍早已結束的課後端還會回，這裡不用手機時鐘去濾
function schedTp(iso) {
  try {
    const d = new Date(iso); if (!iso || isNaN(d)) return null;
    const ps = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
    const g = (k) => { const x = ps.find((q) => q.type === k); return x ? x.value : ''; };
    const y = Number(g('year')), mo = Number(g('month')), da = Number(g('day')); if (!y || !mo || !da) return null;
    return { date: `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`, hm: String(g('hour')).padStart(2, '0') + ':' + String(g('minute')).padStart(2, '0') };
  } catch (e) { return null; }
}
function schedClassItems(r) {
  const out = [];
  (Array.isArray(r.classes) ? r.classes : []).forEach((c) => {
    if (!c || (typeof c.daysLeft === 'number' && c.daysLeft < 0)) return;
    const tp = schedTp(c.startsAt); if (!tp) return;
    out.push({ date: tp.date, t: tp.hm, kind: 'class', label: c.title || '', teacher: c.teacherName || '', daysLeft: c.daysLeft });
  });
  out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
  return out;
}
const schedCmp = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.kind === 'class' ? 0 : 1) - (b.kind === 'class' ? 0 : 1));   // 同一天課排在申請日期前面；其餘維持原順序（Array.sort 是穩定的）
function schedClassRowHtml(g, today) {
  return `<div class="sched-row"><span><span class="pill">課</span>　<b>${esc(schedDateY(g.date, today))}${esc(g.t)}</b>　${esc(g.label)}${g.teacher ? '　' + esc(g.teacher) : ''}</span></div>`;
}
function schedCardHtml(r, open) {
  const all = schedItems(r), hasDepts = !!(r.depts && r.depts.length);
  const upc = all.filter((g) => typeof g.daysLeft !== 'number' || g.daysLeft >= 0);   // 申請日期：展開也只列今天以後的（過了的日期不再列）
  const classes = schedClassItems(r), top = classes.concat(upc).sort(schedCmp).slice(0, 3);
  const rows = open ? top.filter((g) => g.kind === 'class').concat(upc).sort(schedCmp) : top;
  const nx = hasDepts ? upc.find((g) => g.kind === 'uploadDeadline') : null;
  const next = nx ? `<p class="sched-next"><b>下一個截止：${esc(schedDateY(nx.date, r.today))}</b>${schedWho(nx) ? '　' + esc(schedWho(nx)) : ''}${schedTail(nx) ? '　<b>' + esc(schedTail(nx)) + '</b>' : ''}</p>` : '';
  const hint = hasDepts ? '' : '<div class="hint" style="margin:0 0 6px">選好志願，這裡會排出每一系的繳交截止、面試／口試、放榜。</div>';
  const more = upc.length > top.filter((g) => g.kind !== 'class').length ? `<button type="button" class="btn sm ghost" data-act="schedMore" aria-expanded="${open ? 'true' : 'false'}">${open ? '收起' : '看完整日程'}</button>` : '';   // 有沒有「還沒列出的申請日期」才出現，不算課
  const acts = `<div class="row" style="margin-top:8px">${more}<a class="btn sm ghost" id="sched-class" href="#/class">看上課頁</a></div>`;   // 卡一出現就有〔看上課頁〕，不論有沒有課
  const help = hasDepts ? '<p class="muted small sched-help">來不及、不知道先做哪一篇？找你的老師幫你排先後（不用錢）。要一對一，<a href="#/shop">在這裡買時數</a>。</p>' : '';   // 2026-11-28 合併表 ★8（教育長「照推薦先做」的字）
  return `<div class="card" id="sched-card"><h2>重要日程</h2>${schedPendHtml(r)}${next}${hint}${rows.map((g) => (g.kind === 'class' ? schedClassRowHtml(g, r.today) : schedRowHtml(g, r.today))).join('')}${acts}${help}</div>`;
}
// 2026-11-25 第 ② 步：待付款訂單提醒（my_schedule 的 pendingOrders；後端 29m 只列沒逾時的、每張帶 expiresAt）。沒有 pendingOrders 或空的就不畫；期限用 shopDue（台北時間），沒有 shopDue 或沒有 expiresAt 就不寫期限
function schedPendHtml(r) {
  const list = Array.isArray(r.pendingOrders) ? r.pendingOrders : []; if (!list.length) return '';
  const money = (n) => (typeof shopMoney === 'function' ? shopMoney(n) : Number(n || 0).toLocaleString('en-US'));
  const sum = list.reduce((a, o) => a + (Number(o.totalTwd) || 0), 0);
  const dues = list.map((o) => ({ t: Date.parse(o.expiresAt || ''), iso: o.expiresAt })).filter((x) => !isNaN(x.t)).sort((a, b) => a.t - b.t);
  const due = dues.length && typeof shopDue === 'function' ? shopDue(dues[0].iso) : '';
  const t = list.length === 1 ? '有一張待付款訂單' : `有 ${list.length} 張待付款訂單`;
  const sub = list.length === 1 ? `${money(sum)} 元${due ? `，請在 ${due} 前付款。` : ''}` : `合計 ${money(sum)} 元${due ? `，最早的一張請在 ${due} 前付款。` : ''}`;
  return `<div class="sched-pend" id="sched-pend"><div><b>${esc(t)}</b><div class="muted">${esc(sub)}</div></div><a class="btn sm" href="#/acct">看訂單</a></div>`;
}
function schedErrHtml(msg) {
  return `<div class="card" id="sched-card"><h2>重要日程</h2><div class="state state-error" style="margin:0"><p style="margin:0">${esc(msg)}</p><div class="state-act"><button type="button" class="btn" data-act="schedRetry">重新載入</button></div></div></div>`;
}
async function schedPrime(my) {
  if (SCHED.r) return SCHED.r;
  if (SCHED.loading) return SCHED.loading;
  SCHED.loading = call('my_schedule', {}, { quiet: true }).then((r) => {
    if (r && r.ok !== false && r.today != null) {
      SCHED.r = r; SCHED.open = false;
      try { const saved = sessionStorage.getItem('ycs-sched-top'); SCHED.topOpen = saved === 'open'; SCHED.topCollapsed = saved === 'collapsed'; } catch (e) { /* 保持預設 */ }
      schedTopRender();
    }
    return r;
  }).catch((e) => { SCHED.err = (e && e.message === 'NET' && lastFailMsg) || '請檢查網路，再按「重新載入」。'; return null; }).finally(() => { SCHED.loading = null; });
  return SCHED.loading;
}
// 首頁其他卡先畫；行程卡晚到再填，不卡住首頁（core.js viewHome 畫好之後呼叫）
async function homeSched(my) {
  const slot = $('home-sched'); if (!slot) return;
  slot.innerHTML = '<div class="state state-loading">正在讀你的資料…</div>';
  if (SCHED.r) { schedTopRender(); slot.innerHTML = schedCardHtml(SCHED.r, SCHED.open); return SCHED.r; }
  const r = await schedPrime(my), msg = SCHED.err || '請檢查網路，再按「重新載入」。';
  if (my !== S.rt || $('home-sched') !== slot) return;   // 已經換頁，不蓋掉新的一頁
  if (!r) { slot.innerHTML = schedErrHtml(msg); return; }
  if (r.ok === false) { slot.innerHTML = schedErrHtml(errText(r)); return; }
  if (r.today == null) { slot.remove(); return; }   // 後端還沒多回 today：整張卡不畫
  slot.innerHTML = schedCardHtml(r, SCHED.open);
}
ACT.schedMore = () => { const slot = $('home-sched'); if (!slot || !SCHED.r) return; SCHED.open = !SCHED.open; slot.innerHTML = schedCardHtml(SCHED.r, SCHED.open); };
ACT.schedRetry = () => { homeSched(S.rt); };
