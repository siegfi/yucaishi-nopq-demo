'use strict';
// 2026-11-28 準備時程畫面層（UI／UX 線）。只畫，不算：資料全部來自 prep_pure.js 的 PREP.view／PREP.docLine（回傳鍵照主線 CONTRACT.md）。
// 2026-11-28 第三輪（brief2）：畫在等的稿、allWaiting 的〔看〕、八段段名連結、段數帶入，以及 look 備用字。（Codex 實作；18:4x～5x 驗收時加兩條：時間緊時收合區不露在等那一行、也不露「下一段」那一行）第四輪（11-29 教育長）：時間緊時收合區在等改短字一行
// 第十七版起畫 nextThings 的 sub（Codex 補件）。
// 不連網、不碰儲存、不改別的檔；畫面字一律用 PREP 回傳的 text／name／sub。只有標題這幾個字 PREP.WORDS 還沒有，集中放在 PV_WORDS（請主線加進 PREP.WORDS.view，加了就優先用那邊的）。
// 17:3x 照教育長新規格（edu_nopq_prep_timeline 第三節「首頁預設收合」）改：
//   收合時只露三行「第 n 段／共 8 段：段名」「下一段：…前（還有 n 天）」「最急的截止：…（還有 n 天）」（還沒有截止日時寫「要趕上的日子：…」），
//   時間緊那一行與兩個出口也露在外面，再一行「接下來：〔第一件事〕」一顆主按鈕（取代原本「下一步」卡）；其餘收進〔看全部八段〕。收合高度約 300 像素內。
// 載入順序：prep_pure.js 之後（core.js 前後都可以；用到 core.js 的 esc 時有就用，沒有自己轉）。
// 呼叫方式（接線工單照這個接）：
//   PV.mountHome(el, { home, schedule, today })  首頁：el＝放時程條的容器（首頁最上面，取代「下一步」「走過的」兩張卡）。view.ok 是 false 時清空 el。
//   PV.mountDocLine(el, { home, schedule, today }, doc)  寫稿頁頁頭、我要交的每一篇：el＝那一小行的容器。kind 是 'none' 時清空 el。
//   PV.homeHtml(view)／PV.docLineHtml(line)  只要 HTML 字串時用（不碰 DOM）。
//   home＝me_home() 回傳、schedule＝my_schedule() 回傳、today＝schedule.today（CONTRACT 第一節）。
(function (root) {
  const PV_WORDS = {
    title: '我的準備時程', stageOf: '第 {n} 段／共 8 段', nextStage: '下一段', thisStage: '這一段', things: '接下來', nextOne: '接下來', today: '今天', daysLeft: '還有 {n} 天', look: '看',   // 備用字：PREP.WORDS.view 有的鍵一律用那邊的（第三輪起字表都有了，這裡只當備用）
    urgent: '最急的截止', goal: '要趕上的日子', allStages: '看全部八段', tentative: '（日子以 116 簡章正式公告為準）', doneMark: '做完了', behindMark: '過了建議日', waitTeacherShort: '在等老師：「{doc}」', waitSystemShort: '系統整理中：「{doc}」',
  };
  const W = (k) => { const v = root.PREP && root.PREP.WORDS && root.PREP.WORDS.view && root.PREP.WORDS.view[k]; return v || PV_WORDS[k]; };
  const fill = (t, o) => String(t).replace(/\{(\w+)\}/g, (_, k) => (o && o[k] != null ? o[k] : ''));
  const e = (s) => (typeof root.esc === 'function' ? root.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const link = (text, href) => (href ? `<a href="${e(href)}">${e(text)}</a>` : e(text));
  const left = (n) => (typeof n !== 'number' ? '' : n === 0 ? W('today') : n > 0 ? fill(W('daysLeft'), { n }) : '');
  // 八段進度條：做完＝實心、現在＝主色、落後＝警告色；第 8 段只當提醒（虛線）
  const barHtml = (stages) => `<ol class="prep-bar" aria-hidden="true">${stages.map((s) => `<li class="${[s.done ? 'done' : '', s.isCurrent ? 'now' : '', s.behind ? 'behind' : '', s.reminderOnly ? 'remind' : ''].filter(Boolean).join(' ')}"></li>`).join('')}</ol>`;
  const stageRow = (s) => `<li class="prep-st ${s.done ? "done" : ""} ${s.isCurrent ? "now" : ""} ${s.behind ? "behind" : ""}"><span class="prep-no">${s.no}</span><span class="prep-sm"><b>${s.href ? `<a href="${e(s.href)}">${e(s.name)}</a>` : e(s.name)}</b>${s.done ? ` <span class="pill ok">${e(W("doneMark"))}</span>` : s.behind ? ` <span class="pill warn">${e(W("behindMark"))}</span>` : ""}<span class="muted small">${e(s.sub)}</span>${s.dueText ? `<span class="small prep-due">${e(s.dueText)}${s.tentative ? e(W("tentative")) : ""}</span>` : ""}</span></li>`;
  const waitLine = (w) => `<p class="prep-wait" data-doc="${e(w.docId)}"><span class="prep-wait-t">${e(w.text)}</span> <a class="prep-look" href="${e(w.href)}" aria-label="${e(W("look"))}：${e(w.name)}">${e(W("look"))}</a></p>`;
  const shortWaitLine = (w) => `<p class="prep-wait short" data-doc="${e(w.docId)}"><span class="prep-wait-t">${e(fill(w.kind === 'system' ? W('waitSystemShort') : W('waitTeacherShort'), { doc: w.name }))}</span> <a class="prep-look" href="${e(w.href)}" aria-label="${e(W("look"))}：${e(w.name)}">${e(W("look"))}</a></p>`;
  // 收合時的第三行：有志願系截止日＝最急的截止；沒有＝要趕上的日子（官方日期第一筆）
  function endLine(v) {
    if (v.urgent) return `<p class="prep-l prep-l3"><span class="prep-k">${e(W('urgent'))}：</span><b>${e(v.urgent.dateText)}</b>（${e(v.urgent.text)}）</p>`;   // 系名放展開區（收合時不折行）
    const g = v.goal && v.goal.items && v.goal.items[0];
    if (g) return `<p class="prep-l prep-l3"><span class="prep-k">${e(W('goal'))}：</span>${e(g.label)} <b>${e(g.dateText)}</b>${left(g.daysLeft) ? `（${e(left(g.daysLeft))}）` : ''}</p>`;
    return '';
  }
  function homeHtml(v) {
    if (!v || v.ok !== true || !Array.isArray(v.stages) || !v.stages.length) return '';
    const cur = v.current || v.stages.find((s) => s.isCurrent) || v.stages[0];
    // 第一行：第 n 段／共 8 段：段名
    const l1 = `<p class="prep-l prep-l1"><b>${e(fill(W('stageOf'), { n: v.currentStage, m: v.stages.length }))}：${e(cur.name)}</b></p>`;
    // 第二行：下一段哪天前完成；已在第 8 段（沒有下一段）時改寫這一段的日子；都沒有日子就不畫
    // 18:5x：時間緊時收合區不畫這一行——實機（walk_t_uiux1128，手機 375）被退回＋緊的學生收合 341 像素，而且「下一段：2027年3月24日前」排在「最急的截止：12月5日（還有 7 天）」上面容易看錯；展開區的八段照樣有每段日子
    const nx = v.next && v.next.dueText ? v.next : null;
    const l2 = v.tight ? '' : nx ?`<p class="prep-l prep-l2"><span class="prep-k">${e(W('nextStage'))}：</span>${e(nx.dueText)}${nx.tentative ? `<span class="muted small">${e(W('tentative'))}</span>` : ''}</p>`
      : cur.dueText ? `<p class="prep-l prep-l2"><span class="prep-k">${e(W('thisStage'))}：</span>${e(cur.dueText)}</p>` : '';
    const l3 = endLine(v);
    const nw = !v.urgent && v.noWishHint ? `<p class="muted small prep-l">${e(v.noWishHint)}</p>` : '';
    const tight = v.tight && v.tightText ? `<div class="prep-tight" role="status"><b>${e(v.tightText)}</b>${(v.exits || []).length ? `<div class="prep-exits">${v.exits.map((x) => `<span>${link(x.text, x.href)}</span>`).join('')}</div>` : ''}</div>` : '';
    // 接下來：第一件事做成一顆主按鈕（取代原本「下一步」卡）；沒有頁可去的（等老師、還沒開好稿）照字寫
    const t0 = (v.nextThings || [])[0];
    const waiting = Array.isArray(v.waiting) ? v.waiting : [];
    const go = t0 ? `<div class="prep-go-row"><span class="prep-k">${e(W("nextOne"))}：</span>${t0.key === "allWaiting" ? `<span class="prep-go-text prep-allwait">${e(t0.text)}</span> <a class="prep-look" href="${e(t0.href)}">${e(W("look"))}</a>` : t0.href ? `<a class="btn prep-go${t0.key === "returned" ? " ret" : ""}" href="${e(t0.href)}">${e(t0.text)}</a>` : `<span class="prep-go-text">${e(t0.text)}</span>`}</div>` : "";
    // 收合區只露第一篇在等；全在等時不露（〔看〕已在「接下來」那一列）；時間緊時改短字一行（手機 375 實測收合可到 342 像素）
    const collapsedWait = waiting.length && (!t0 || t0.key !== "allWaiting") ? (v.tight ? shortWaitLine(waiting[0]) : waitLine(waiting[0])) : "";
    // 展開才看到的：進度條、這一段的說明、接下來全部（最多三件）、為什麼時間緊、要趕上的日子全部、提示、八段
    const more = [
      barHtml(v.stages),
      `<div class="prep-now"><div class="prep-name">${e(cur.name)}</div><div class="muted small">${e(cur.sub)}</div>${cur.dueText ? `<p class="small prep-due">${e(cur.dueText)}${cur.tentative ? e(W('tentative')) : ''}</p>` : ''}</div>`,
      v.urgent ? `<p class="small prep-l"><span class="prep-k">${e(W('urgent'))}：</span>${e(v.urgent.deptName)}　${e(v.urgent.dateText)}（${e(v.urgent.text)}）</p>` : '',
      (v.nextThings || []).length > 1 ? `<h3 class="prep-h">${e(W('things'))}</h3><ol class="prep-things">${v.nextThings.map((t) => `<li class="${t.key === 'returned' ? 'ret' : ''}">${link(t.text, t.href)}${t.sub ? `<span class="prep-sub">${e(t.sub)}</span>` : ''}</li>`).join('')}</ol>` : '',
      waiting.length ? `<div class="prep-waits">${waiting.map(waitLine).join("")}</div>` : "",
      v.tight && (v.tightReasons || []).length ? `<div class="small prep-why">${v.tightReasons.map((r) => `<div>${e(r.text)}</div>`).join('')}</div>` : '',
      !v.urgent && v.goal && v.goal.items && v.goal.items.length > 1 ? `<p class="prep-end"><span class="muted small">${e(W('goal'))}</span>${v.goal.items.map((g) => `<b>${e(g.label)}　${e(g.dateText)}</b>${left(g.daysLeft) ? `　<span class="prep-left">${e(left(g.daysLeft))}</span>` : ''}`).join('<br>')}</p>` : '',
      v.note && v.note !== v.noWishHint ? `<p class="hint small" style="margin:8px 0 0">${e(v.note)}</p>` : '',
      `<ol class="prep-sts">${v.stages.map(stageRow).join('')}</ol>`,
    ].join('');
    return `<section class="card prep" id="prep-card" aria-labelledby="prep-title">
  <h2 id="prep-title" class="prep-title">${e(W('title'))}</h2>   <!-- 讀屏用；畫面上不佔一行（收合要在 300 像素內） -->
  ${l1}${l2}${l3}${nw}${tight}${go}${t0 && t0.sub ? `<p class="prep-sub">${e(t0.sub)}</p>` : ''}${collapsedWait}
  <details class="prep-all"><summary>${e(W('allStages'))}</summary>${more}</details>
</section>`;
  }
  function docLineHtml(l) {
    if (!l || !l.kind || l.kind === 'none' || l.kind === 'finalized' || !l.text) return '';   // 17:4x：已定稿不畫（寫稿頁、我要交的那一列本來就有〔定稿〕標籤，再寫一次重複）
    const late = typeof l.daysLeft === 'number' && l.daysLeft < 0;
    return `<p class="small prep-docline ${e(l.kind)}${late ? ' late' : ''}" data-prep-kind="${e(l.kind)}">${e(l.text)}</p>`;
  }
  function mountHome(el, input) {
    if (!el) return null; let v = null;
    try { v = root.PREP ? root.PREP.view(input || {}) : null; } catch (err) { v = null; if (root.console) console.warn('prep view', err && err.message); }
    el.innerHTML = homeHtml(v); return v;
  }
  function mountDocLine(el, input, doc) {
    if (!el) return null; let l = null;
    try { l = root.PREP ? root.PREP.docLine(input || {}, doc) : null; } catch (err) { l = null; if (root.console) console.warn('prep docLine', err && err.message); }
    el.innerHTML = docLineHtml(l); return l;
  }
  root.PV = { homeHtml, docLineHtml, mountHome, mountDocLine, WORDS: PV_WORDS };
})(typeof window !== 'undefined' ? window : globalThis);
