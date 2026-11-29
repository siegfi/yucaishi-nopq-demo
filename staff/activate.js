/* NOPQ通 後台「開通碼」頁：A1 開通情形、A4 改信箱、A5 解除認領、A6 警告條。
   staff/index.html 先載入這支，再在主程式裡呼叫 NOPQ_ACTIVATE.init(ctx)；ctx 是主程式交出來的現成工具
   （call、toast、view、ACT、IN、S、esc、$、errText、ERRS）。產碼、下載、重產在 activate_issue.js。
   純函式（不碰畫面、不連線）一併匯出，Node 可以直接 require 來測。
   這支檔不碰開通碼：後端的碼只在產碼那一次回來，由 activate_issue.js 立刻組成檔案；這裡不存、不印。 */
(function (root) {
  'use strict';

  // ── 畫面文字（草稿第 3 節 A1 到 A6 的字；草稿沒有的標「新」，逐句列在 CHANGES.md）──
  const TX = {
    title: '開通碼',                                                                                        // 新（分頁與標題，名稱照工單）
    intro: '選班別，看每位學生開通了沒。還沒開通的人，可以產開通碼，並下載一份每人一條開通連結的清單。',                  // 新
    cohort: '班別',                                                                                         // 新
    loading: '載入中…',                                                                                     // 沿用後台現有的字
    reading: '讀取中…',                                                                                     // 沿用
    noData: '還沒讀到資料。請按「重新讀取」。',                                                                // 新
    empty: '這一班目前沒有學生。',                                                                           // 新
    reload: '重新讀取',                                                                                     // 沿用（校系指引頁同一個鈕名）
    pickAll: '全選還沒有碼的人',                                                                           // 新
    picked: (n) => `已選 ${n} 位`,                                                                          // 新
    issuing: '正在產碼…',                                                                                    // 新
    issueBtn: '產碼並下載清單',                                                                             // 新（草稿 A2 標題「產碼與下載清單」）
    rowIssue: '產碼', rowRegen: '重產', rowEmail: '改信箱', rowUnclaim: '解除認領',                              // 改信箱＝草稿 A4；其餘新
    claimed: '已開通', legacy: '已開通（舊帳號）', none: '還沒產碼，或碼已過期',                                  // 草稿 A1
    active: (d) => `碼有效到 ${d}`,                                                                         // 草稿 A1
    emailLabel: '新的 Email', save: '存', no: '先不要',                                                      // 「新的 Email」新；「存」「先不要」沿用
    saved: '已存', unchanged: '沒有變',                                                                      // 「已存」沿用；「沒有變」草稿 A4
    badEmail: 'email 格式不對。',                                                                            // 沿用（建帳號的同一句）
    unclaimIntro: '解除後，他要用新的開通碼重新開通。原本的碼作廢。',                                             // 草稿 A5
    noteLabel: '備註（必填，200 字內）',                                                                     // 草稿 A5
    unclaimGo: '確認解除', unclaimed: '已解除認領',                                                            // 新
    noteBad: '備註要填，而且不能超過 200 字。',                                                                // 新
    daysNotSet: '請先到「訂單與額度」頁，設定開通碼有效幾天。',                                                    // 草稿 A2
    notClaimed: '這位不是用開通碼接上的，請用原本的工具處理。',                                                    // 草稿 A5
    emailAlready: '已經開通的人不能改信箱。',                                                                  // 草稿 A4
    emailUnavailable: '這個 Email 不能用。',                                                                  // 草稿 A4
    rowWrongCompany: '不是這家公司的學生', rowAlreadyActive: '已經開通', rowNoEmail: '沒有 Email',                // 草稿 A2
    resend: '資料沒有送出去，請重新整理再試一次。',                                                             // 沿用 ERRS.CLIENT_REQUEST_ID_REQUIRED 同一句
    tooMany: '一次最多產 300 位。請重新整理，再分批選。',                                                         // 新
    warnRed: '雲端的「註冊要先收確認信」被關掉了，開通時的信箱比對現在不可靠。',                                    // 草稿 A6
    warnGrey: '開通沒有比對信箱，但雲端還在要求確認信。',                                                        // 草稿 A6
    warnSus: (n) => `最近 7 天有 ${n} 次，帳號建好就被當成已確認。`,                                              // 草稿 A6
  };

  // ── 四支行政函式的錯誤代碼 → 字。['ERRS'] 表示用主程式 ERRS 裡現成的同一個代碼的字；字串表示這一支專用的字 ──
  const ERR = {
    staff_activation_status: { NOT_STAFF: ['ERRS'], COHORT_NOT_FOUND: ['ERRS'] },
    staff_issue_activation_codes: {
      NOT_STAFF: ['ERRS'], CLIENT_REQUEST_ID_REQUIRED: ['ERRS'], VALIDATION: TX.resend, TOO_MANY_ROWS: TX.tooMany,
      CLIENT_REQUEST_ID_REUSED: TX.resend, ACTIVATION_DAYS_NOT_SET: TX.daysNotSet,
    },
    staff_change_student_email: {
      NOT_STAFF: ['ERRS'], STUDENT_NOT_FOUND: ['ERRS'], ALREADY_ACTIVE: TX.emailAlready, VALIDATION: TX.badEmail, EMAIL_UNAVAILABLE: TX.emailUnavailable,
    },
    staff_unclaim_student: { NOT_STAFF: ['ERRS'], VALIDATION: TX.noteBad, STUDENT_NOT_FOUND: ['ERRS'], NOT_CLAIMED: TX.notClaimed },
  };
  // 產碼每一列的 result（不是 ok:false，是整批成功、這一列沒產）
  const ROW_ERR = { WRONG_COMPANY: TX.rowWrongCompany, ALREADY_ACTIVE: TX.rowAlreadyActive, NO_EMAIL: TX.rowNoEmail, ACTIVATION_DAYS_NOT_SET: TX.daysNotSet };

  // fn：後端函式名；r：後端回的 { ok:false, error }；base：主程式的 ERRS；fallback：查不到時的退路（主程式的 errText）
  function errTextFor(fn, r, base, fallback) {
    const v = (ERR[fn] || {})[r && r.error];
    if (typeof v === 'string') return v;
    if (Array.isArray(v) && base && base[r.error]) return base[r.error];
    return typeof fallback === 'function' ? fallback(r || {}) : '這個動作沒做成，請再按一次。還是不行，請把畫面截圖給育才仕行政。';
  }
  const rowTextFor = (code) => ROW_ERR[code] || String(code || '');

  // ── 純函式 ──
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 台北時間的日期（不看瀏覽器所在時區）
  function dayTaipei(iso) { const t = Date.parse(iso); return isNaN(t) ? '' : new Date(t + 8 * 3600 * 1000).toISOString().slice(0, 10); }
  // 一位學生的 state → 畫面字、顏色、能不能勾選、有哪些鈕。不認得的 state 不給任何動作
  function stateInfo(s) {
    const st = s && s.state;
    if (st === 'claimed') return { key: st, text: TX.claimed, cls: 'ok', pick: false, acts: ['unclaim'] };
    if (st === 'legacyAccount') return { key: st, text: TX.legacy, cls: 'ok', pick: false, acts: [] };
    if (st === 'codeActive') return { key: st, text: TX.active(dayTaipei(s.codeExpiresAt)), cls: 'main', pick: true, acts: ['regen', 'email'] };
    if (st === 'noCode') return { key: st, text: TX.none, cls: 'warn', pick: true, acts: ['issue', 'email'] };
    return { key: String(st || ''), text: String(st || '—'), cls: '', pick: false, acts: [] };
  }
  // 頁首警告條：requireEmailMatch 是後端的旗標，autoconfirm 是雲端公開設定的 mailer_autoconfirm（讀不到給 null）
  function warnBars(requireEmailMatch, autoconfirm, suspected) {
    const out = [];
    if (typeof autoconfirm === 'boolean') {
      if (requireEmailMatch === true && autoconfirm === true) out.push({ cls: 'red', text: TX.warnRed });
      else if (requireEmailMatch === false && autoconfirm === false) out.push({ cls: 'grey', text: TX.warnGrey });
    }
    const n = Number(suspected) || 0;
    if (n > 0) out.push({ cls: 'red', text: TX.warnSus(n) });
    return out;
  }
  // 讀 GET /auth/v1/settings（唯讀、不用登入、只帶公開金鑰）的 mailer_autoconfirm；任何一步失敗都回 null（＝不顯示前兩種警告）
  async function readAutoconfirm(url, key, fetchFn) {
    try {
      if (!url || !key || typeof fetchFn !== 'function') return null;
      const ctl = typeof AbortController === 'function' ? new AbortController() : null, timer = ctl ? setTimeout(() => ctl.abort(), 6000) : 0;
      try {
        const res = await fetchFn(String(url).replace(/\/+$/, '') + '/auth/v1/settings', { headers: { apikey: key }, cache: 'no-store', signal: ctl ? ctl.signal : undefined });
        if (!res || !res.ok) return null;
        const j = await res.json();
        return j && typeof j.mailer_autoconfirm === 'boolean' ? j.mailer_autoconfirm : null;
      } finally { clearTimeout(timer); }
    } catch (e) { return null; }
  }
  const codePoints = (s) => Array.from(String(s == null ? '' : s)).length;   // 後端用 char_length（以字元算），這裡也用字元算
  const emailOk = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v || '').trim());   // 同「建帳號」那一格的檢查

  // ── 接上後台 ──
  function init(ctx) {
    const { ACT, IN, S, $ } = ctx, e = ctx.esc || esc;
    const fresh = () => ({ cohort: '', ver: 0, busy: '', list: null, sel: {}, panel: null, result: '', warn: [], loadFail: false });
    const st = () => (S.ui.act = S.ui.act || fresh());
    const selectable = (x) => (x.list || []).filter((s) => stateInfo(s).pick);
    const noCodeOnes = (x) => (x.list || []).filter((s) => s.state === 'noCode');   // 全選的範圍：只有「還沒產碼，或碼已過期」的人；碼還有效的人要個別勾
    const find = (x, id) => (x.list || []).find((s) => s.studentId === id);

    // ── 畫面 ──
    function barHtml(x) {
      const sel = selectable(x), n = sel.filter((s) => x.sel[s.studentId]).length, off = x.busy === 'issue', nc = noCodeOnes(x);
      return `<div class="row spread"><label class="chk" style="margin:0"><input type="checkbox" data-in="actAll" ${nc.length && nc.every((s) => x.sel[s.studentId]) ? 'checked' : ''} ${nc.length ? '' : 'disabled'}> ${TX.pickAll}</label>
        <span class="muted small" id="act-count">${TX.picked(n)}</span><span class="row"><button class="btn sm ghost" data-act="actReload" ${x.busy ? 'disabled' : ''}>${TX.reload}</button><button class="btn" data-act="actIssueSel" ${n && !x.busy ? '' : 'disabled'}>${TX.issueBtn}</button></span></div>${off ? `<div class="muted small" style="margin-top:6px"><span class="spin"></span>${TX.issuing}</div>` : ''}`;
    }
    function panelHtml(x, s) {
      const p = x.panel; if (!p || p.id !== s.studentId) return '';
      if (p.kind === 'email') return `<div class="ok-box" style="grid-column:1/-1"><label class="f" for="act-email-in" style="margin-top:0">${TX.emailLabel}</label><input type="email" id="act-email-in" data-in="actEmailVal" value="${e(p.val)}" autocomplete="off">
        <div class="row" style="margin-top:8px"><button class="btn sm" data-act="actEmailGo" data-id="${e(s.studentId)}">${TX.save}</button><button class="btn sm ghost" data-act="actPanelClose">${TX.no}</button></div></div>`;
      if (p.kind === 'unclaim') return `<div class="bad-box" style="grid-column:1/-1"><div>${TX.unclaimIntro}</div><label class="f" for="act-note-in">${TX.noteLabel}</label><textarea id="act-note-in" data-in="actNote" maxlength="200" style="min-height:70px">${e(p.val)}</textarea>
        <div class="row" style="margin-top:8px"><button class="btn sm" data-act="actUnclaimGo" data-id="${e(s.studentId)}">${TX.unclaimGo}</button><button class="btn sm ghost" data-act="actPanelClose">${TX.no}</button></div></div>`;
      return '';
    }
    function rowHtml(x, s) {
      const i = stateInfo(s), id = e(s.studentId), off = x.busy === 'issue' ? 'disabled' : '';
      const who = i.pick ? `<label class="chk" style="margin:0"><input type="checkbox" data-in="actPick" data-id="${id}" ${x.sel[s.studentId] ? 'checked' : ''}> <b>${e(s.nickname)}</b></label>` : `<b>${e(s.nickname)}</b>`;
      const btn = { issue: ['actIssueOne', TX.rowIssue, ''], regen: ['actIssueOne', TX.rowRegen, ' ghost'], email: ['actEmailOpen', TX.rowEmail, ' ghost'], unclaim: ['actUnclaimOpen', TX.rowUnclaim, ' ghost'] };
      return `<div class="rrow" data-student="${id}"><div>${who}<div class="muted small">${e(s.email || '')}</div></div><div><span class="pill ${i.cls}">${e(i.text)}</span></div>
        <div class="row">${i.acts.map((a) => `<button class="btn sm${btn[a][2]}" data-act="${btn[a][0]}" data-id="${id}" ${off}>${btn[a][1]}</button>`).join('')}</div>${panelHtml(x, s)}</div>`;
    }
    function listHtml(x) {
      if (x.list === null) return x.busy === 'load' ? `<p class="muted"><span class="spin"></span>${TX.reading}</p>` : `<p class="muted">${TX.noData}</p>`;
      return x.list.length ? x.list.map((s) => rowHtml(x, s)).join('') : `<p class="muted">${TX.empty}</p>`;
    }
    const warnHtml = (x) => x.warn.map((w) => (w.cls === 'red' ? `<div class="bad-box small" role="alert">${e(w.text)}</div>` : `<div class="small" style="margin-top:10px;padding:10px 12px;border:1px solid var(--line);border-radius:6px;background:var(--soft)">${e(w.text)}</div>`)).join('');
    function paint() {
      const x = st(), put = (id, h) => { const n = $(id); if (n) n.innerHTML = h; };
      put('act-warn', warnHtml(x)); put('act-result', x.result || ''); put('act-confirm', ctx.ISSUE ? ctx.ISSUE.panelHtml(x, ctx) : ''); put('act-bar', barHtml(x)); put('act-list', listHtml(x));
    }
    function shell(x) {
      const cohorts = (S.cohorts || []).map((c) => `<option value="${e(c.id)}" ${x.cohort === c.id ? 'selected' : ''}>${e(c.name)}（${e((ctx.TRACK || {})[c.track] || c.track)}｜${c.caseCount} 人）</option>`).join('');
      return `<div class="card"><h2>${TX.title}</h2><p class="muted" style="margin:0 0 6px">${TX.intro}</p><label class="f" for="act-cohort">${TX.cohort}</label><select id="act-cohort" data-in="actCohort">${cohorts}</select><div id="act-warn"></div></div>
        <div id="act-result"></div><div id="act-confirm"></div><div class="card"><div id="act-bar"></div><div id="act-list" style="margin-top:8px"></div></div>`;
    }

    // ── 讀這個班的開通情形，同時讀雲端公開設定（A6）──
    async function load() {
      const x = st(); if (!x.cohort) { x.list = []; paint(); return; }
      const ver = ++x.ver; x.busy = 'load'; x.loadFail = false; paint();
      const cohort = x.cohort, auto = readAutoconfirm(ctx.supabaseUrl, ctx.supabaseKey, typeof fetch === 'function' ? fetch.bind(root) : null);
      let r = null;
      try { r = await ctx.call('staff_activation_status', { p: { cohortId: cohort } }, { quiet: true }); } catch (err) { r = null; }   // call() 已經提示過（連線、登入過期）
      const ac = await auto;
      if (S.ui.act !== x || x.ver !== ver) return;
      x.busy = '';
      if (r && r.ok) {
        x.list = r.students || []; x.warn = warnBars(r.requireEmailMatch, ac, r.autoconfirmSuspected7d);
        const pickable = {}; selectable(x).forEach((s) => { if (x.sel[s.studentId]) pickable[s.studentId] = true; }); x.sel = pickable;
        if (x.panel && !find(x, x.panel.id)) x.panel = null;
      } else {
        x.warn = []; if (x.list === null || (r && r.error === 'COHORT_NOT_FOUND')) x.list = null;
        if (r && r.ok === false) ctx.toast(errTextFor('staff_activation_status', r, ctx.ERRS, ctx.errText), true);
      }
      paint();
    }
    function view() {
      if (!S.cohorts) { ctx.view(`<div class="center muted"><span class="spin"></span>${TX.loading}</div>`); return; }
      const x = st();
      if (!S.cohorts.some((c) => c.id === x.cohort)) { x.cohort = (S.cohorts[0] || {}).id || ''; x.list = null; x.sel = {}; }
      if (x.busy !== 'issue') { x.panel = null; x.result = ''; }
      ctx.view(shell(x)); paint(); load();
    }

    // ── 操作 ──
    IN.actCohort = (el) => { const x = st(); x.cohort = el.value; x.list = null; x.sel = {}; x.panel = null; x.result = ''; x.warn = []; load(); };
    IN.actPick = (el) => { const x = st(); x.sel[el.dataset.id] = el.checked; if ($('act-bar')) $('act-bar').innerHTML = barHtml(x); };
    IN.actAll = (el) => { const x = st(); noCodeOnes(x).forEach((s) => { if (el.checked) x.sel[s.studentId] = true; else delete x.sel[s.studentId]; }); paint(); };
    IN.actEmailVal = (el) => { const x = st(); if (x.panel && x.panel.kind === 'email') x.panel.val = el.value; };
    IN.actNote = (el) => { const x = st(); if (x.panel && x.panel.kind === 'unclaim') x.panel.val = el.value; };
    ACT.actReload = () => { const x = st(); if (!x.busy) load(); };
    ACT.actPanelClose = () => { const x = st(); x.panel = null; paint(); };
    ACT.actEmailOpen = (el) => { const x = st(), s = find(x, el.dataset.id); if (!s || x.busy === 'issue') return; x.panel = { kind: 'email', id: s.studentId, val: s.email || '' }; x.result = ''; paint(); const n = $('act-email-in'); if (n) n.focus(); };
    ACT.actUnclaimOpen = (el) => { const x = st(), s = find(x, el.dataset.id); if (!s || x.busy === 'issue') return; x.panel = { kind: 'unclaim', id: s.studentId, val: '' }; x.result = ''; paint(); const n = $('act-note-in'); if (n) n.focus(); };

    // A4 改信箱
    ACT.actEmailGo = async (el) => {
      const x = st(), p = x.panel, s = find(x, el.dataset.id); if (!p || p.kind !== 'email' || !s || x.busy) return;
      const v = String(p.val || '').trim(); if (!emailOk(v)) return ctx.toast(TX.badEmail, true);
      el.disabled = true; x.busy = 'email';
      let r = null; try { r = await ctx.call('staff_change_student_email', { p: { studentId: s.studentId, email: v } }, { quiet: true }); } catch (err) { r = null; } finally { x.busy = ''; el.disabled = false; }
      if (S.ui.act !== x || !r) return;
      if (!r.ok) { ctx.toast(errTextFor('staff_change_student_email', r, ctx.ERRS, ctx.errText), true); if (r.error === 'ALREADY_ACTIVE' || r.error === 'STUDENT_NOT_FOUND') { x.panel = null; load(); } return; }
      x.panel = null; if (!r.unchanged) s.email = r.email || v;
      ctx.toast(r.unchanged ? TX.unchanged : TX.saved); paint();
    };
    // A5 解除認領：備註必填、200 字內，按「確認解除」才送
    ACT.actUnclaimGo = async (el) => {
      const x = st(), p = x.panel, s = find(x, el.dataset.id); if (!p || p.kind !== 'unclaim' || !s || x.busy) return;
      const note = String(p.val || '').trim(); if (!note || codePoints(note) > 200) return ctx.toast(TX.noteBad, true);
      el.disabled = true; x.busy = 'unclaim';
      let r = null; try { r = await ctx.call('staff_unclaim_student', { p: { studentId: s.studentId, note } }, { quiet: true }); } catch (err) { r = null; } finally { x.busy = ''; el.disabled = false; }
      if (S.ui.act !== x || !r) return;
      if (!r.ok) { ctx.toast(errTextFor('staff_unclaim_student', r, ctx.ERRS, ctx.errText), true); if (r.error === 'NOT_CLAIMED' || r.error === 'STUDENT_NOT_FOUND') { x.panel = null; load(); } return; }
      x.panel = null; ctx.toast(TX.unclaimed); load();
    };

    ctx.A = { st, paint, load, selectable, find, TX, errTextFor, rowTextFor, dayTaipei };
    API.view = view;   // 主程式的路由呼叫 NOPQ_ACTIVATE.view()
  }

  const API = { TX, ERR, ROW_ERR, errTextFor, rowTextFor, dayTaipei, stateInfo, warnBars, readAutoconfirm, codePoints, emailOk, init, view: null };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.NOPQ_ACTIVATE = API;
})(typeof window !== 'undefined' ? window : globalThis);
