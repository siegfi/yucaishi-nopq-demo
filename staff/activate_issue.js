/* NOPQ通 後台「開通碼」頁：A2 產碼與下載、A3 重產。
   staff/index.html 先載入 activate.js，再載入這支，主程式呼叫 NOPQ_ISSUE.init(ctx) 接上（要在 activate.js 的 init 之後）。
   純函式（不碰畫面、不連線）一併匯出，Node 可以直接 require 來測。
   碼的處理規矩（工單定論 2）：後端只在產碼那一次把碼回來；收到回應立刻在瀏覽器組成 CSV 下載；
   碼只活在這個函式的區域變數裡，不存 localStorage／sessionStorage／cookie、不放進 S.ui、不印到畫面、不寫 console。 */
(function (root) {
  'use strict';

  const BATCH = 300;   // 後端一次最多 300 人（29q:162）；超過就由這裡分批

  // ── 畫面文字（草稿第 3 節 A2、A3 的字；草稿沒有的標「新」，逐句列在 CHANGES.md）──
  const TX = {
    confirmRegen: (n) => `要幫選的 ${n} 位產新的開通碼。他們手上舊的碼會作廢。要繼續嗎？`,   // 草稿 A3
    confirmNew: (n) => `要幫選的 ${n} 位產開通碼，並下載清單。`,                          // 新
    split: (k) => `人數超過 300 位，清單會分成 ${k} 份下載。`,                              // 新
    reminder: '這份清單誰拿到誰就能開通，發完就刪。碼只出現這一次。',                         // 草稿 A2
    go: '確認產碼', no: '先不要',                                                         // 新；「先不要」沿用
    done: (n, m, k) => `已產 ${n} 位。已經開通 ${m} 位、沒有 Email ${k} 位，沒有產碼。`,       // 草稿 A2
    partial: (n) => `前面已經下載了 ${n} 份清單。`,                                         // 新
    replay: '這一批之前已經產過，碼不會再顯示。請重新產一批。',                                 // 草稿 A3
    unsure: '不確定有沒有產成功。請按重產，舊的會作廢。',                                      // 草稿 A2
    daysNotSetHtml: '請先到「<a href="#/orders">訂單與額度</a>」頁，設定開通碼有效幾天。',       // 草稿 A2（字同，「訂單與額度」做成連結）
    skipLine: (nick, why) => `${nick}：${why}`,                                           // 新
  };
  const CSV_HEAD = ['暱稱', 'Email', '開通連結', '有效到'];   // 工單定論 1

  // ── 純函式 ──
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function chunk(arr, n) { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; }
  // 每一次按確認都用新的請求代號（同一頁連產兩次也不同；後端用它防重送，重送回來的不含碼）
  let seq = 0;
  function newRequestId() {
    const g = typeof globalThis !== 'undefined' ? globalThis : root;
    const rnd = g.crypto && typeof g.crypto.randomUUID === 'function' ? g.crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
    return `activate-${Date.now().toString(36)}-${++seq}-${rnd}`;
  }
  // 學生頁網址：從後台頁自己的網址推出來（同一個網站底下的 app/）；去掉問號與井號的部分
  const studentPageUrl = (href) => new URL('../app/', href).href;
  const activationLink = (pageUrl, code) => `${pageUrl}#activate=${encodeURIComponent(code)}`;
  // 有效到：台北時間，到分鐘（碼是到幾點幾分失效，只寫日期會讓人以為整天都能用）
  function fmtExpiry(iso) { const t = Date.parse(iso); return isNaN(t) ? '' : new Date(t + 8 * 3600 * 1000).toISOString().slice(0, 16).replace('T', ' '); }
  // CSV 一格：含逗號、雙引號、換行的加引號；開頭是 = + - @ 或定位／換行字元的前面補一個單引號，試算表才不會當成公式
  function csvCell(v) {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  // items：[{ nickname, email, link, expires }]；開頭的 BOM 讓 Excel 認得 UTF-8 中文；列尾用 CRLF
  function buildCsv(items) {
    const rows = [CSV_HEAD].concat(items.map((i) => [i.nickname, i.email, i.link, i.expires]));
    return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
  }
  const csvName = (cohortName, ymd, part, total) => `開通清單_${String(cohortName || '').replace(/[\\/:*?"<>|\s]+/g, '_')}_${ymd}${total > 1 ? `_第${part}份共${total}份` : ''}.csv`;
  // 後端回應 → 前端要怎麼處理。unsure＝不確定有沒有產成功；replay＝重送（沒有碼）；error＝整批失敗；ok＝這一批成功（含每列各自的結果）
  function readIssue(r) {
    if (!r || typeof r !== 'object') return { kind: 'unsure' };
    if (r.ok === false) return r.error === 'EMPTY' ? { kind: 'unsure' } : { kind: 'error', error: r.error };
    if (r.ok !== true || !Array.isArray(r.rows)) return { kind: 'unsure' };
    if (r.idempotentReplay === true) return { kind: 'replay' };
    const issued = [], lost = [], skipped = [];
    r.rows.forEach((row) => {
      if (row && row.result === 'issued') (typeof row.code === 'string' && row.code ? issued : lost).push(row);
      else skipped.push(row || {});
    });
    return { kind: 'ok', issued, lost, skipped };
  }
  function tallyRows(rows) {
    const t = { issued: 0, ALREADY_ACTIVE: 0, NO_EMAIL: 0, WRONG_COMPANY: 0, ACTIVATION_DAYS_NOT_SET: 0 };
    (rows || []).forEach((r) => { const k = r && r.result; if (k in t) t[k]++; });
    return t;
  }

  // ── 接上後台 ──
  function init(ctx) {
    const { ACT, S, $ } = ctx, A = ctx.A, e = ctx.esc || esc;
    if (!A) throw new Error('activate.js 要先接上');

    function panelHtml(x) {
      const p = x.panel; if (!p || p.kind !== 'issue') return '';
      const n = p.ids.length, regen = p.ids.some((id) => { const s = A.find(x, id); return s && s.state === 'codeActive'; });
      return `<div class="ok-box" id="act-issue-box"><div>${regen ? TX.confirmRegen(n) : TX.confirmNew(n)}</div>${n > BATCH ? `<div class="small">${TX.split(Math.ceil(n / BATCH))}</div>` : ''}<div class="small" style="margin-top:6px">${TX.reminder}</div>
        <div class="row" style="margin-top:8px"><button class="btn" data-act="actIssueGo">${TX.go}</button><button class="btn ghost" data-act="actIssueClose">${TX.no}</button></div></div>`;
    }
    ctx.ISSUE = { panelHtml };

    const open = (ids) => {
      const x = A.st(); if (x.busy || !ids.length) return;
      x.panel = { kind: 'issue', ids }; x.result = ''; A.paint();
      const n = $('act-confirm'); if (n && n.scrollIntoView) n.scrollIntoView({ block: 'nearest' });
    };
    ACT.actIssueSel = () => { const x = A.st(); open(A.selectable(x).filter((s) => x.sel[s.studentId]).map((s) => s.studentId)); };
    ACT.actIssueOne = (el) => { const x = A.st(); if (A.selectable(x).some((s) => s.studentId === el.dataset.id)) open([el.dataset.id]); };
    ACT.actIssueClose = () => { const x = A.st(); x.panel = null; A.paint(); };

    function saveCsv(name, text) {
      const d = root.document, a = d.createElement('a'), url = root.URL.createObjectURL(new root.Blob([text], { type: 'text/csv;charset=utf-8' }));
      a.href = url; a.download = name; a.style.display = 'none'; d.body.appendChild(a); a.click(); d.body.removeChild(a);
      setTimeout(() => root.URL.revokeObjectURL(url), 30000);
    }
    const ymd = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };

    function stopHtml(stop) {
      if (stop.kind === 'unsure') return e(TX.unsure);
      if (stop.kind === 'replay') return e(TX.replay);
      if (stop.error === 'ACTIVATION_DAYS_NOT_SET') return TX.daysNotSetHtml;
      return e(A.errTextFor('staff_issue_activation_codes', { error: stop.error }, ctx.ERRS, ctx.errText));
    }
    function resultHtml(agg, nameOf) {
      const t = agg.tally; let h = '';
      if (agg.done > 0) {
        h += `<div class="ok-box"><b>${e(TX.done(t.issued, t.ALREADY_ACTIVE, t.NO_EMAIL))}</b>${agg.skipped.map((r) => `<div class="small">${e(TX.skipLine(nameOf(r), A.rowTextFor(r.result)))}</div>`).join('')}${agg.files ? `<div class="small" style="margin-top:6px">${e(TX.reminder)}</div>` : ''}</div>`;
      }
      if (agg.stop && agg.stop.kind !== 'silent') h += `<div class="bad-box" role="alert">${stopHtml(agg.stop)}${agg.files ? `<div class="small">${e(TX.partial(agg.files))}</div>` : ''}</div>`;
      return h;
    }

    // 按「確認產碼」：每批用新的請求代號；一批回來就立刻組檔下載，再送下一批
    ACT.actIssueGo = async () => {
      const x = A.st(), p = x.panel; if (!p || p.kind !== 'issue' || x.busy) return;
      const batches = chunk(p.ids.slice(), BATCH), pos = {};
      (x.list || []).forEach((s, i) => { pos[s.studentId] = { nick: s.nickname, email: s.email || '', i }; });
      const coh = (S.cohorts || []).find((c) => c.id === x.cohort), pageUrl = studentPageUrl(root.location.href), day = ymd();
      const agg = { done: 0, files: 0, tally: tallyRows([]), skipped: [], stop: null };
      x.busy = 'issue'; x.panel = null; A.paint();
      for (let b = 0; b < batches.length; b++) {
        let r;
        try { r = await ctx.call('staff_issue_activation_codes', { p: { studentIds: batches[b], clientRequestId: newRequestId() } }, { quiet: true }); }
        catch (err) { agg.stop = { kind: err && err.message === 'NET' ? 'unsure' : 'silent' }; break; }   // 連線斷了＝不知道後端有沒有收到；登入過期、沒權限＝這一批沒處理
        if (S.ui.act !== x) return;
        const h = readIssue(r);
        if (h.kind !== 'ok') { agg.stop = h; if (h.kind === 'error') ctx.toast(h.error === 'ACTIVATION_DAYS_NOT_SET' ? A.TX.daysNotSet : A.errTextFor('staff_issue_activation_codes', h, ctx.ERRS, ctx.errText), true); break; }
        agg.done++; const t = tallyRows(h.issued.concat(h.lost, h.skipped));
        Object.keys(t).forEach((k) => { agg.tally[k] += t[k]; }); agg.tally.issued -= h.lost.length;
        h.skipped.forEach((s) => agg.skipped.push(s));
        if (h.issued.length) {
          const items = h.issued.slice().sort((a, c) => ((pos[a.studentId] || {}).i || 0) - ((pos[c.studentId] || {}).i || 0))
            .map((row) => ({ nickname: row.nickname || (pos[row.studentId] || {}).nick || '', email: (pos[row.studentId] || {}).email || '', link: activationLink(pageUrl, row.code), expires: fmtExpiry(row.expiresAt) }));
          try { saveCsv(csvName(coh && coh.name, day, b + 1, batches.length), buildCsv(items)); agg.files++; } catch (err) { agg.stop = { kind: 'unsure' }; break; }
        }
        if (h.lost.length) { agg.stop = { kind: 'unsure' }; break; }
      }
      if (S.ui.act !== x) return;
      x.busy = ''; x.sel = {};
      x.result = resultHtml(agg, (r) => r.nickname || (pos[r.studentId] || {}).nick || r.studentId || '');
      A.paint();
      if (!agg.stop || agg.stop.kind !== 'silent') await A.load();   // 重新讀開通情形（連線不通時也試一次，讀得到就能看出到底有沒有產成功）
    };
  }

  const API = { BATCH, TX, CSV_HEAD, chunk, newRequestId, studentPageUrl, activationLink, fmtExpiry, csvCell, buildCsv, csvName, readIssue, tallyRows, init };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.NOPQ_ISSUE = API;
})(typeof window !== 'undefined' ? window : globalThis);
