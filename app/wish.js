'use strict';   // 原本整支主程式包在一個函式裡並開嚴格模式；拆檔後每個檔各自開
// ── 志願分頁 ──
async function viewWish() {
  const box = $('sc-wish-body'); if (!box) return; box.innerHTML = loading; const my = S.rt;
  const w = await call('my_wishlist'); if (!w.ok || my !== S.rt) return;
  const items = (w.items || []).slice().sort((a, b) => a.rank - b.rank);
  const scores = wishScores(), vr = scores ? await wishVerdicts(items, scores) : { verdicts: {}, reasons: {} }, verdicts = vr.verdicts, reasons = vr.reasons;
  if (my !== S.rt) return;
  // 2026-11-12 換 116（D4）：換碼時系名略有不同、或 116 沒有同名系組的志願，列在最上面請學生看一眼或重選（不替學生換）
  let carry = [];
  try { const c = await call('my_wishlist_carry', {}, { quiet: true }); if (my !== S.rt) return; if (c.ok) carry = c.items || []; } catch (e) { /* 舊後端沒有這支就不顯示 */ }
  const carryHtml = carryCardHtml(carry);
  // 2026-11-12 繁星顯示：每系只放一行「這系也有繁星推薦」，點開才看細節（設計稿 §五③）；先畫頁面，繁星資料回來再補
  const starP = items.length ? fetchStars(items) : Promise.resolve({});
  if (!items.length) { box.innerHTML = carryHtml + `<p>還沒存志願。從下面的清單挑最多六個你想去的系。</p><div class="row" style="margin-top:8px"><button type="button" class="btn" data-act="saveWish" ${S.sc && S.sc.sel.length ? '' : 'disabled'}>存成志願</button></div>`; return; }
  // 2026-11-09 落點分析改版：最近一筆「存成志願」紀錄跟現在的志願一樣，就標「來自第 N 版」；不一樣（落點通匯入、改版前存的）就說不是從落點分析存的
  let from = '';
  try {
    const ev = await call('my_wishlist_events', { p_limit: 1 }, { quiet: true }); if (my !== S.rt) return;
    const e = ev.ok && (ev.items || [])[0], key = (arr) => arr.slice().sort((a, b) => a.rank - b.rank).map((x) => String(x.deptCode) + '@' + x.rank).join(',');
    if (e && Array.isArray(e.picks) && key(e.picks) === key(items)) from = '';   // 2026-11-25 第 1 批 N16-01：版號是系統編號，不寫給學生看（原：這組志願來自第 n 版…）
    else if (items.every((x) => x.snapshot && x.snapshot.carriedFrom)) from = `這組志願是你 ${esc(items[0].snapshot.carriedFrom.year)} 學年存的，已經幫你換成 116 年同名的系。`;
    else from = '';   // 2026-11-25 第 1 批 N16-02（原：這組志願不是從落點分析存的…）
  } catch (e) { /* 查不到紀錄就不標 */ }
  const render = (stars) => { if (box !== $('sc-wish-body')) return; box.innerHTML = carryHtml + `<p class="muted" style="margin:0 0 6px">最多六個，之後還可以從下面的清單換。</p>${from ? `<p class="small" style="margin:0 0 6px">${from}</p>` : ''}${scores ? '' : '<p class="small" style="margin:0 0 6px">到落點分析填成績，這裡才會顯示判定。</p>'}
    ${items.map((it) => { const code = verdicts[String(it.deptCode)], reason = reasons[String(it.deptCode)];
      return `<div class="doc-row"><div class="dmain"><b>${it.rank}. ${esc(it.schoolName)} ${esc(it.name)}</b> ${code ? snapPill({ code }) : (reason ? `<span class="muted small">${esc(reason)}</span>` : '')}<div class="muted small">${esc(s2Line(it.stage2))}</div>${typeof dlSlot === 'function' ? dlSlot(it.deptCode) : ''}${code ? `<div class="muted small">對照 ${esc(BASIS_YEAR)} 年資料</div>` : ''}${stars[String(it.deptCode)] ? `<details class="small"><summary>這系也有繁星推薦</summary>${NG.renderStar(stars[String(it.deptCode)])}</details>` : ''}</div></div>`; }).join('')}
    <div class="row" style="margin-top:12px"><button type="button" class="btn" data-act="saveWish" ${S.sc && S.sc.sel.length ? '' : 'disabled'}>存成志願</button><a class="btn ghost" href="#/need">看每一系的準備指引</a></div>`; };
  render({});
  const stars = await starP; if (my !== S.rt || !Object.keys(stars).length) return;
  const y = window.scrollY; render(stars); window.scrollTo(0, y);
}
function wishScores() {
  const sc = S.sc;
  if (sc && sc.scores && Object.keys(sc.scores).length) return { scores: sc.scores, listen: sc.listen || '' };
  return normScores((S.home || {}).journey);
}
async function wishVerdicts(items, scores) {
  if (typeof assessDept !== 'function' || typeof BASIS_YEAR === 'undefined') return { verdicts: {}, reasons: {} };
  try { await ldReady(); } catch (e) { return { verdicts: {}, reasons: {} }; }
  if (typeof CAAC_DEPTS === 'undefined') return { verdicts: {}, reasons: {} };
  const byCode = new Map();
  CAAC_DEPTS.forEach((d) => { byCode.set(String(codeOf(d.id)), d); });
  return items.reduce((out, it) => {
    const d = byCode.get(String(it.deptCode)), a = d && assessDept(scores.scores, scores.listen, d);
    if (!a) return out;
    if (a.status === 'ok' && a.pred && a.pred.verdict) out.verdicts[String(it.deptCode)] = a.pred.verdict;
    else out.reasons[String(it.deptCode)] = (typeof STATUS_TEXT !== 'undefined' && STATUS_TEXT[a.status]) || '沒有去年資料';   // 同 score_new.js scRows 的規則
    return out;
  }, { verdicts: {}, reasons: {} });
}
function carryCardHtml(list) {
  if (!list || !list.length) return '';
  const row = (c) => {
    const nm = esc((c.school || '') + ' ' + (c.fromName || ''));
    const msg = c.kind === 'near' ? `${nm}：116 簡章的系名是「${esc(c.toName || '')}」，已經幫你換過去（系名略有不同，請確認是同一個系）。`
      : `${nm}：116 簡章沒有同名的系組，這個志願沒有帶過來，請重選。${c.hint ? `<div class="muted small">同校可能相關的 116 系（系統比對，請自己確認）：${esc(String(c.hint).replace(/(^|[、，,；;\s])\d{6}\s+/g, '$1'))}</div>` : ''}`;
    return `<div class="doc-row"><div class="dmain">${c.rank ? `原本第 ${esc(c.rank)} 志願　` : ''}${msg}</div><button type="button" class="btn sm ghost" data-act="carryOk" data-id="${esc(c.id)}">看過了</button></div>`;
  };
  return `<div class="card active"><h2>這幾個系請你確認</h2><p class="muted small" style="margin:0 0 6px">我們是照「同一所學校、同樣系名」幫你把之前的志願換到今年。下面這幾個請你自己確認。</p>${list.map(row).join('')}
    <div class="row" style="margin-top:8px"><a class="btn sm" href="#/score">去落點分析重選</a></div></div>`;
}
ACT.carryOk = async (el) => { el.disabled = true; try { const r = await call('dismiss_wishlist_carry', { p_id: el.dataset.id }); if (r.ok) viewWish(); } finally { el.disabled = false; } };
