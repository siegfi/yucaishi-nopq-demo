'use strict';   // 原本整支主程式包在一個函式裡並開嚴格模式；拆檔後每個檔各自開
// ── 第 2、3 幕：成績落點、挑科系 ──
// 2026-11-09 落點分析改版 L2：原 score.js 原樣搬來（「新作落點分析」子分頁），再加：子分頁列、模考／正式、存成一版、存志願確認框＋留痕、每系「這系在做什麼」
const GROUPS = ['資訊學群', '工程學群', '數理化學群', '醫藥衛生學群', '生命科學學群', '生物資源學群', '地球與環境學群', '建築與設計學群', '藝術學群', '社會與心理學群', '大眾傳播學群', '外語學群', '文史哲學群', '教育學群', '法政學群', '管理學群', '財經學群', '遊憩與運動學群', '其他學群'];
const REGIONS = [['北', '北部'], ['中', '中部'], ['南', '南部'], ['東', '東部'], ['離島', '離島']];
const LD = { byId: null, byCode: null, by115: null };
// 2026-11-12 換 116：CAAC_DEPTS 是 116 校系；by115＝115 代碼 → 同名的 116 系（caac_116_full.js 的 match115，同校＋系名對照，1,854 對）
function ldIndex() {
  if (LD.byId) return LD;
  LD.byId = new Map(); LD.byCode = new Map(); LD.by115 = new Map();
  for (let i = 0; i < CAAC_DEPTS.length; i++) { const d = CAAC_DEPTS[i]; LD.byId.set(d.id, d); LD.byCode.set(codeOf(d.id), d); if (d.match115) LD.by115.set(codeOf(d.match115), d); }
  return LD;
}
// 依代碼年找系：目前代碼年直接查；前一年（舊版本、舊志願碼）照對照表換；對不到回 null（不拿同一個 6 碼硬套，代碼每年重排）
// 舊版本（luodianYear＝前一年）讀進來就把 picks 換成目前代碼年：對得到的換碼；對不到的代碼加前綴「115:」，避免被當成 116 同碼的別系。只改前端記憶體，不回寫。
function normVersions(list) {
  (list || []).forEach((v) => {
    if (!v || v.codeYear || Number(v.luodianYear) === YEAR) return;
    const y = Number(v.luodianYear);
    v.picks = (v.picks || []).map((p) => { const d = ldDept(p.deptCode, y); return Object.assign({}, p, d ? { deptCode: codeOf(d.id), fromCode: p.deptCode } : { deptCode: y + ':' + p.deptCode, fromCode: p.deptCode, unmapped: true }); });
    v.fromYear = y; v.codeYear = YEAR;
  });
  return list;
}
function ldDept(code, year) { const L = ldIndex(); const y = Number(year) || YEAR; return y === YEAR ? (L.byCode.get(String(code)) || null) : y === YEAR - 1 ? (L.by115.get(String(code)) || null) : null; }
function scInit(h) {
  const ns = normScores(h.journey);
  S.sc = { scores: ns ? Object.assign({}, ns.scores) : {}, listen: ns ? ns.listen : '', rows: [], byId: new Map(), groups: {}, regions: {}, schools: {}, q: '', zone: 'safe',
    shown: { safe: 40, reach: 40, dream: 40 }, nfShown: { exam: 30, listen: 30, other: 30, math: 30 }, sel: [], snapOld: {}, panel: false, saveT: 0, wishLoaded: false, kind: 'mock', from: null, intro: {}, hist: {}, avoid: {} };
}
// 從歷史「載回新作」：用那一版的成績、篩選、勾的系重建（不覆蓋那一版，再存就是新的一版）
const arrObj = (a) => { const o = {}; (Array.isArray(a) ? a : []).forEach((x) => { o[x] = true; }); return o; };
function scFromVersion(v) {
  ldIndex(); const f = v.filters || {};
  S.sc = { scores: Object.assign({}, v.scores || {}), listen: v.listen || '', rows: [], byId: new Map(), groups: arrObj(f.groups), regions: arrObj(f.regions), schools: arrObj(f.schools), q: f.q || '', zone: 'safe',
    shown: { safe: 40, reach: 40, dream: 40 }, sel: (v.picks || []).slice().sort((a, b) => a.rank - b.rank).map((p) => (ldDept(p.deptCode, v.codeYear || v.luodianYear) || {}).id).filter(Boolean),
    snapOld: {}, panel: false, saveT: 0, wishLoaded: true, kind: v.scoreKind === 'official' ? 'official' : 'mock', from: { seq: v.seq, at: v.createdAt }, intro: {}, hist: {}, avoid: arrObj(f.avoid), nfShown: { exam: 30, listen: 30, other: 30, math: 30 }, autoZone: true };
}
// 落點資料檔版本（存進每一版，之後資料更新時看得出是哪一份算的）：caac_history_116.js 的 SHA-1 前 8 碼；拿不到就空（2026-11-12 換 116 前是 caac_history.js）
async function dataVersion() {
  if (typeof S.dataVer === 'string') return S.dataVer;
  try {
    const buf = await (await fetch('../luodian/data/caac_history_116.js')).arrayBuffer(), h = new Uint8Array(await crypto.subtle.digest('SHA-1', buf));
    S.dataVer = 'caac_history_116:' + Array.from(h.slice(0, 4)).map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch (e) { S.dataVer = ''; }
  return S.dataVer;
}
async function viewScore() {
  setTab('score'); view(loading); const my = S.rt; let h;
  try { h = await call('me_home'); } catch (e) { return; }
  if (!h.ok || my !== S.rt) return; S.home = h;
  if (S.scoreJump === 'wish' && !normScores(h.journey)) {
    view('<section class="card" id="sc-wish"><h2>我的志願</h2><div id="sc-wish-body" class="muted">正在讀你的志願…</div></section>');
    return viewWish();
  }
  try { await ldReady(); } catch (e) {
    if (S.scoreJump === 'wish') {
      return new Promise((resolve) => setTimeout(resolve, 0)).then(() => {
        view('<section class="card" id="sc-wish"><h2>我的志願</h2><div id="sc-wish-body" class="muted">正在讀你的志願…</div></section>');
        return viewWish();
      });
    }
    return;
  }
  if (!(await ensureAck()) || my !== S.rt) return;
  if (typeof CAAC_DEPTS === 'undefined' || typeof predictCrossYear !== 'function') {
    view('<div class="card"><h2>落點資料沒有載入</h2><p class="muted">這一頁要用到 116 學年的校系資料。請重新整理；還是不行就聯絡育才仕。</p></div>'); return;
  }
  ldIndex(); if (!S.sc) scInit(h);
  if (!S.sc.wishLoaded) { await loadWishInto(); if (!S.sc || my !== S.rt) return; }
  scMount();
}
async function loadWishInto() {
  try {
    const w = await call('my_wishlist', {}, { quiet: true });
    if (S.sc && w.ok) {
      const items = (w.items || []).slice().sort((a, b) => a.rank - b.rank);
      S.sc.sel = items.map((it) => LD.byCode.get(String(it.deptCode))).filter(Boolean).map((d) => d.id);
      items.forEach((it) => { const d = LD.byCode.get(String(it.deptCode)); if (d && it.snapshot) S.sc.snapOld[d.id] = it.snapshot; });
      S.sc.wishLoaded = true;   // 2026-11-09 Codex 審查 P0-2：只有真的讀到志願才算載入過；讀失敗下次進頁再讀（避免空選取蓋掉原本的志願）
    }
  } catch (e) { /* 取不到已存的志願，這次先從空的開始挑，下次進頁再讀 */ }
}
function scMount() {
  const sc = S.sc, opts = '<option value="">—</option>' + Array.from({ length: 16 }, (_, i) => 15 - i).map((n) => `<option value="${n}">${n}</option>`).join('');
  // 2026-12-01 落點第一期：115 規定獨立背景載入，漏檔不影響主頁。
  if (!S.scr115) { S.scr115 = 'loading'; ldScript('caac_115_screen.js?v=20261201').then(() => { S.scr115 = 'ok'; if (S.sc && Object.keys(S.sc.hist || {}).length) Object.keys(S.sc.hist).forEach((id) => scRepaintRow(id)); }).catch(() => { S.scr115 = 'fail'; console.warn('caac_115_screen.js 載入失敗'); }); }
  const fromLine = sc.from ? `<div class="hint" style="margin:0 0 10px">你正在改第 ${esc(sc.from.seq)} 版（${esc(mdOf(sc.from.at))}）。再存就是新的一版，原本那一版不會被蓋掉。 <button type="button" class="linkbtn" data-act="scFresh">改成從我存的成績重排</button></div>` : '';
  view(`<div class="card choose-search"><h2>選系</h2><div class="yearline small"><b>校系、名額照 ${OPEN_YEAR} 學年簡章；落點拿 ${typeof BASIS_YEAR !== 'undefined' ? esc(BASIS_YEAR) : '115'} 學年（去年）各系第一階段實際通過的分數來比。</b>116 年的五標還沒公布，檢定先用 ${SCORE_YEAR} 年的五標估。</div>${discShortHtml()}<label for="sc-q">找校名或系名</label><input type="text" id="sc-q" data-in="q" placeholder="例如：資訊、臺大" autocomplete="off" value="${esc(sc.q)}"></div><section class="card" id="sc-wish"><h2>我的志願</h2><div id="sc-wish-body" class="muted">正在讀你的志願…</div></section>${fromLine}<div class="card choose-section" id="choose-score"><h2>你的成績</h2>
    <p class="muted" style="margin:0 0 8px">學測級分。填幾科算幾科，填了就會馬上算。</p>
    <p class="muted small" style="margin:0 0 8px">申請入學篩選看的是學測（有些系另看英聽或術科），不看分科測驗，分科成績這裡不用填。</p>
    <div class="scgrid">${SUBJECTS.map((k) => `<div><label for="sc_${k}">${SUBJ_NAME[k]}</label><select id="sc_${k}" data-in="score" data-k="${k}">${opts}</select><div class="band" id="bh_${k}"></div></div>`).join('')}
      <div><label for="sc_listen">英聽</label><select id="sc_listen" data-in="listen"><option value="">—</option><option>A</option><option>B</option><option>C</option><option>F</option></select></div></div>
    <div class="row small" style="margin-top:8px" role="radiogroup" aria-label="這是哪一種成績"><span class="muted">這是：</span><label class="tick"><input type="radio" name="sckind" data-in="kind" value="mock" ${sc.kind !== 'official' ? 'checked' : ''}> 模考或預估</label><label class="tick"><input type="radio" name="sckind" data-in="kind" value="official" ${sc.kind === 'official' ? 'checked' : ''}> 正式學測成績</label></div>
    <div class="small muted" id="sc-saved" style="margin-top:6px"></div></div>
  <div class="card hidden" id="sc-cmp"></div>
  <div class="card"><details class="small"><summary>這幾個詞是什麼意思</summary><div style="margin-top:6px"><b>均標</b>：全部考生排在正中間的那個級分，一半的人比這高、一半比這低。</div><div style="margin-top:4px"><b>檢定</b>：系上要求某一科至少要到某個標準（例如均標），沒到就進不了下一關；到了就好，不另外加分。</div><div style="margin-top:4px"><b>保底</b>：你的成績比這個系去年第一階段通過的分數高 1 級分以上，照去年的情況很可能通過。</div><div style="margin-top:4px"><b>正常</b>：跟去年通過的分數差不多（剛好到、或差 1 級分），有機會也有風險。</div><div style="margin-top:4px"><b>夢幻</b>：比去年通過的分數低超過 1 級分，要今年的情況跟去年不一樣才有機會。</div><div style="margin-top:4px">有些系看的是幾科加起來的級分；一個系有好幾個條件時，照最不利的那一項算。這個系要看的科目都是 15 級分時，算保底。</div></details></div>
  <div id="sc-empty" class="card muted">先填成績，這裡就會出現你能去的校系，分成保底、正常、夢幻。</div>
  <div id="sc-res" class="hidden">
    <div class="card"><div class="small muted">你的位置</div><div class="posline" id="sc-pos"></div></div>
    <div class="teach" id="sc-teach"></div>
    <details class="card"><summary>想念哪些學群？</summary><p class="muted small" style="margin:6px 0">建議集中在 2 個學群方向，最多不要超過 3 個。括號是你過得了第一階段的系數。</p><div id="sc-groups"></div><div id="sc-gwarn"></div></details>
    <div class="card"><h2>有沒有不想被看的科目？</h2><p class="muted small" style="margin:0 0 6px">勾了哪一科，清單就只留第一階段不篩、檢定不看、二階也不採計那一科的系。可以跟學群、學校一起用。後面的數字是勾了之後還剩幾系。</p><div id="sc-avoid"></div></div>
    <div class="card"><h2>想去哪些學校？</h2><p class="muted small" style="margin:0 0 6px">先選地區，下面只列你選的學群裡、過得了第一階段的學校。不選就是全部。</p>
      <label class="f">地區</label><div id="sc-regions"></div>
      <label class="f">學校</label><div id="sc-schools"></div>
      </div>
    <div class="card"><div class="ztabs" id="sc-zones" role="tablist" aria-label="保底、正常、夢幻"></div><div class="small muted" id="sc-zinfo" style="margin-bottom:4px"></div><div id="sc-list" role="tabpanel"></div></div>
  </div>
  <div id="sc-sel" class="selwrap"></div><details class="card choose-history" id="choose-history"><summary>以前存的版本</summary><div id="choose-history-body"></div></details><details class="card" id="choose-assess"><summary>落點評估</summary><div id="choose-assess-body"></div></details><details class="card" id="sc-nofill" open><summary id="sc-nofill-sum"></summary><div id="sc-nofill-body"></div></details>`);
  SUBJECTS.forEach((k) => { $('sc_' + k).value = sc.scores[k] != null ? String(sc.scores[k]) : ''; });
  $('sc_listen').value = sc.listen || '';
  scRecalc(); scChooseInit(); viewWish();
}
// 篩出通過第一階段的系，並照 xuece.html 的順序判落點：有跨年精算的 verdict 就用它，否則用 classify
// 2026-11-12 落點引擎改法（luodian-analysis/OUTPUTS/07_落點引擎改法設計_v0.2.md ④）：classify 會多回 code:'na'＝沒有去年通過分數、不給字。
// 'na' 的系另成一格「沒有去年資料」，不算進 2／2／2；存版時 code 存 null、存志願時不留快照（資料庫只收 safe／reach／dream）。
const NA = 'na', ZONES = ['safe', 'reach', 'dream'];
const zName = (z) => (z === NA ? '沒有去年資料' : LPN[z]);
const zCls = (z) => (z === NA ? 'none' : z);
const rowName = (r) => (r.code === NA ? (r.label || zName(NA)) : LPN[r.code]);   // na 的列寫原因：沒有去年資料／過檢定就進二階／資料待校／今年標準有變
const SUBJ_CH = { chi: '國文', eng: '英文', math_a: '數A', math_b: '數B', soc: '社會', sci: '自然' };
// 2026-12-01 落點第一期：篩選與不能填清單共用「是否看這科」定義。
function deptUses(d, k) { return (d.counted || []).includes(k) || !!(d.thresholds && d.thresholds[k]) || !!(d.mults && d.mults[k]) || !!(d.combined && (d.combined.subjs || []).includes(k)); }
function cmpNum(n) { return n == null ? '—' : Number.isInteger(Number(n)) ? String(n) : Number(n).toFixed(1); }
function cmpHtml() {
  const sc = S.sc, y = typeof INPUT_YEAR !== 'undefined' ? INPUT_YEAR : '', b = typeof BASIS_YEAR !== 'undefined' ? BASIS_YEAR : '';
  const cells = (fn) => SUBJECTS.map((k) => `<td>${esc(fn(k))}</td>`).join('');
  return `<div class="small muted">你的級分放到去年</div><table class="sc-cmp"><thead><tr><th></th>${SUBJECTS.map((k) => `<th>${esc(SUBJ_ABBR[k])}</th>`).join('')}</tr></thead><tbody><tr><th>你今年（${esc(LUODIAN_YEAR)}）</th>${cells((k) => sc.scores[k] == null ? '—' : String(sc.scores[k]))}</tr><tr><th>放到去年（${esc(b)}）大約等於</th>${cells((k) => sc.scores[k] == null ? '—' : cmpNum(convertScore(k, sc.scores[k], y, b)))}</tr></tbody></table>${String(y) === String(b) ? '<p class="small muted">116 學測成績還沒公布，現在先用去年的尺；成績公布後這裡會換算。</p>' : ''}`;
}
function avoidHtml() { const sc = S.sc; return SUBJECTS.map((k) => `<label class="tick"><input type="checkbox" data-in="avoid" data-k="${esc(k)}" ${sc.avoid[k] ? 'checked' : ''}> 不看${esc(SUBJ_CH[k])}：${filteredRows(false, null, k).length} 系</label>`).join(''); }
// 引擎改版後每系一個狀態（assessDept）：檢定未過不列；沒考要看的科目、數A／數B 規則待確認也不列，但記下來在說明列報數；
// 資料待校、今年標準有變、沒有去年資料、只看檢定 → 'na' 格，列上寫原因（label）。
function scRows() {
  const sc = S.sc; sc.rows = []; sc.byId = new Map(); sc.nofill = [];
  if (!Object.keys(sc.scores).length) return;
  const A = typeof assessDept === 'function';
  for (let i = 0; i < CAAC_DEPTS.length; i++) {
    const d = CAAC_DEPTS[i]; let code, label = '', basis = null, margin = null;
    if (A) {
      const a = assessDept(sc.scores, sc.listen, d);
      if (a.status === 'fail' || a.status === 'missing' || a.status === 'mathRule' || a.status === 'otherExam') { sc.nofill.push({ d, status: a.status, failed: a.failed || [], missing: a.missing || [] }); continue; }
      if (a.status === 'ok' && a.pred && a.pred.verdict) { code = a.pred.verdict; basis = a.pred.basisYear; margin = a.pred.margin; }
      else { code = NA; label = (typeof STATUS_TEXT !== 'undefined' && STATUS_TEXT[a.status]) || '沒有去年資料'; }
    } else {   // 舊引擎
      if (!passesStage1(sc.scores, sc.listen, d)) continue;
      const p = predictCrossYear(sc.scores, d);
      if (p && p.verdict) { code = p.verdict; basis = p.basisYear; margin = p.margin; } else { const c = classify(sc.scores, d); code = c.code; label = c.label || ''; }
    }
    const r = { d, code, label, basis, margin }; sc.rows.push(r); sc.byId.set(d.id, r);
  }
}
// 2026-11-08 owner 試用回饋 #7：成績之後先選學群、再選學校，清單才收斂。noSchool＝算學校選項用（不套學校篩選）
function filteredRows(noSchool, from, extraAvoid) {
  const sc = S.sc, gk = Object.keys(sc.groups).length, rk = Object.keys(sc.regions).length, sk = noSchool ? 0 : Object.keys(sc.schools).length, q = sc.q.trim().toLowerCase(), avoid = Object.keys(sc.avoid || {});
  if (extraAvoid && !avoid.includes(extraAvoid)) avoid.push(extraAvoid);
  return (from || sc.rows).filter((r) => (!gk || sc.groups[r.d.group]) && (!rk || sc.regions[r.d.region]) && (!sk || sc.schools[r.d.school]) && (!q || (r.d.school + r.d.dept).toLowerCase().includes(q)) && !avoid.some((k) => deptUses(r.d, k)));
}
const scNarrowed = () => { const sc = S.sc; return Object.keys(sc.groups).length + Object.keys(sc.schools).length > 0 || !!sc.q.trim(); };
function bandHints() {
  const sc = S.sc;
  SUBJECTS.forEach((k) => {
    const el = $('bh_' + k); if (!el) return;
    if (sc.scores[k] == null) { el.textContent = ''; el.className = 'band'; return; }
    const lv = getStudentLevel(k, sc.scores[k]);
    el.textContent = lv < 0 ? '未達底標' : LV_NAME[lv]; el.className = 'band' + (lv === 4 ? ' top' : lv < 0 ? ' low' : '');
  });
}
function renderPos() {
  const sc = S.sc;
  $('sc-pos').innerHTML = SUBJECTS.filter((k) => sc.scores[k] != null).map((k) => { const lv = getStudentLevel(k, sc.scores[k]); return `${SUBJ_ABBR[k]} <b>${lv < 0 ? '未達底標' : LV_NAME[lv]}</b>`; }).join('｜');
}
// 老師的話一句：位置由各科實際算出的級別填入（國英數社自的順序），數字是目前篩選後的實際系數，學群名來自目前選的學群
function teacherLine(fr, cnt) {
  const sc = S.sc, lv = {}; Object.keys(sc.scores).forEach((k) => { lv[k] = getStudentLevel(k, sc.scores[k]); });
  const ks = SUBJECTS.filter((k) => lv[k] != null), at = (n) => ks.filter((k) => lv[k] === n);
  const who = (list) => list.map((k) => SUBJ_ABBR[k]).join('、') + (list.length > 1 ? '都' : '');
  let head;
  if (at(4).length) head = who(at(4)) + '頂標';   // 例：英、數A、自都頂標
  else {   // 一科頂標也沒有：照實際位置說，最高的兩個級別為止。例：國前標、英均標
    const parts = []; for (let n = 3; n >= -1 && parts.length < 2; n--) { const g = at(n); if (g.length) parts.push(who(g) + (n < 0 ? '未達底標' : LV_NAME[n])); }
    head = parts.join('、') || '你的位置已經算出來了';
  }
  const gs = Object.keys(sc.groups); let mid;
  if (!fr.length) mid = head + '，這個範圍裡沒有過得了第一階段的系，換個學群或地區看看';
  else if (!(cnt.safe + cnt.reach + cnt.dream)) mid = head + '，這個範圍裡過得了第一階段的 ' + fr.length + ' 系，去年都沒有通過分數可以比，只能先看檢定';
  else if (gs.length) {
    const scope = gs.join('、') + (gs.length > 1 ? '合起來' : '');
    mid = cnt.safe + cnt.reach ? scope + '保底 ' + cnt.safe + ' 系、正常 ' + cnt.reach + ' 系' : scope + '目前只有夢幻的系（' + cnt.dream + ' 系），可以先看看，也可以換個學群';
  } else if (cnt.safe) mid = head + '，保底的就有 ' + cnt.safe + ' 系';
  else if (cnt.reach) mid = head + '，保底的還沒有，正常 ' + cnt.reach + ' 系';
  else mid = head + '，目前只有夢幻的系（' + cnt.dream + ' 系），可以先看看，也可以換個學群';
  if (!scNarrowed()) return mid + '。先選你想念的學群和學校，範圍小一點，再一系一系看。';
  return mid + '。先圈你想去的，我們再看每一系要什麼。';
}
// 2026-12-01 落點第一期：不能填清單純函式，供畫面與離線自測共用。
function nfMathPending(item) {
  const f = item.failed || [], maths = f.filter((k) => k === 'math_a' || k === 'math_b');
  return item.status === 'mathRule' || (item.status === 'fail' && maths.length && f.length === maths.length && mathRuleOf(item.d) !== null);
}
function nfWhyMath(item) {
  const d = item.d, sc = S.sc;
  return ['math_a', 'math_b'].filter((k) => d.thresholds && d.thresholds[k]).map((k) => {
    if (sc.scores[k] == null) return `${SUBJ_CH[k]} 沒填`;
    const gap = LEVEL_IDX[d.thresholds[k]] - getStudentLevel(k, sc.scores[k]);
    return gap > 0 ? `${SUBJ_CH[k]} 要${d.thresholds[k]}標，你差 ${gap} 級` : `${SUBJ_CH[k]} 到了`;
  }).join('；');
}
function nofillReason(item) {
  const d = item.d, sc = S.sc, failed = item.failed || [], nonMath = failed.filter((k) => k !== 'listen' && (mathRuleOf(d) === null || (k !== 'math_a' && k !== 'math_b'))), bits = [];
  nonMath.forEach((k) => { const need = d.thresholds && d.thresholds[k], gap = need == null || sc.scores[k] == null ? '' : `，你差 ${LEVEL_IDX[need] - getStudentLevel(k, sc.scores[k])} 級`; bits.push(`${SUBJ_CH[k]} 要${need}標${gap}`); });
  if (failed.includes('listen')) bits.push(`英聽要 ${d.listen} 級以上，你是 ${sc.listen} 級`);
  if (item.status === 'missing' && item.missing && item.missing.length) bits.push(`你沒填${item.missing.map((k) => SUBJ_CH[k]).join('、')}`);
  if (item.status === 'otherExam') bits.push(d.otherExam === 'apcs' ? '第一階段要看 APCS 成績，學測算不出來' : '第一階段要看術科成績，學測算不出來');
  return bits.join('；') || nfWhyMath(item);
}
function nfRow(item, warn) {
  const d = item.d, href = `https://www.cac.edu.tw/apply116/system/ColQry_116ApplyxForStudent_F75reOza/html/116_${codeOf(d.id)}.htm?v=1.0`, why = warn ? `數A、數B 都列在檢定；${nfWhyMath(item)}` : nofillReason(item);
  return `<div class="nfrow"><b>${esc(d.school)} ${esc(d.dept)}</b> <span class="nfwhy">${esc(why)}</span>${warn ? ' <span class="pill nfwarn">資格規則待確認</span>' : ''} <a href="${esc(href)}" target="_blank" rel="noopener">簡章</a></div>`;
}
function nofillParts(items) {
  const math = items.filter(nfMathPending), normal = items.filter((x) => !nfMathPending(x));
  return {
    exam: normal.filter((x) => x.status === 'fail' && (x.failed || []).some((k) => k !== 'listen')),
    listen: normal.filter((x) => x.status === 'fail' && (x.failed || []).length === 1 && x.failed[0] === 'listen'),
    other: normal.filter((x) => x.status === 'missing' || x.status === 'otherExam'), math
  };
}
function nfSection(key, title, list, pending) {
  const shown = (S.sc.nfShown && S.sc.nfShown[key]) || 30, slice = list.slice(0, shown);
  let rows = slice.length ? slice.map((x) => nfRow(x, pending && nfMathPending(x))).join('') : '<div class="muted small">沒有。</div>';
  if (pending) { const p = slice.filter(nfMathPending); if (p.length) rows = slice.filter((x) => !nfMathPending(x)).map((x) => nfRow(x, false)).join('') + `<h3 class="small">資格規則待確認（${p.length} 系）：這幾系的檢定同時列數A、數B，要兩科都到還是擇一，還在對簡章。</h3>` + p.map((x) => nfRow(x, true)).join(''); }
  return `<section class="nfsec"><h3>${esc(title)}（${list.length} 系）</h3>${rows}${list.length > shown ? `<button type="button" class="btn sm ghost" data-act="nfmore" data-sec="${key}">再看 30 系（還有 ${list.length - shown} 系）</button>` : ''}</section>`;
}
function nofillHtml(items) {
  const p = nofillParts(items), narrowed = Object.keys(S.sc.groups || {}).length || Object.keys(S.sc.regions || {}).length || Object.keys(S.sc.schools || {}).length || S.sc.q || Object.keys(S.sc.avoid || {}).length, shown = (S.sc.nfShown && S.sc.nfShown.math) || 30, slice = p.math.slice(0, shown), math = p.math.length ? `<h3 class="small">資格規則待確認（${p.math.length} 系）：這幾系的檢定同時列數A、數B，要兩科都到還是擇一，還在對簡章。</h3>${slice.map((x) => nfRow(x, true)).join('')}${p.math.length > shown ? `<button type="button" class="btn sm ghost" data-act="nfmore" data-sec="math">再看 30 系（還有 ${p.math.length - shown} 系）</button>` : ''}` : '';
  return `<p class="small">依 116 簡章，你目前不符合下面這些系的第一階段資格。檢定是用 115 年五標暫估，116 五標公布後會重算；每一系都附簡章連結，請以簡章為準。${narrowed ? '只列目前篩選範圍內的系。' : ''}</p>${nfSection('exam', '學測檢定沒過', p.exam).replace('</section>', math + '</section>')}${nfSection('listen', '英聽沒過', p.listen)}${nfSection('other', '要看 APCS、術科，或你沒填的科目', p.other)}`;
}
function histEmpty(h) { return !h || (!h.quota && !h.passStandard && !h.passCombo && !h.passTotal); }
function histScreen(d) { return typeof CAAC_115_SCREEN === 'undefined' || !d.match115 ? null : CAAC_115_SCREEN[d.match115]; }
function histFilter(m, c) {
  const a = SUBJECTS.filter((k) => m && m[k]).map((k) => `${SUBJ_ABBR[k]}：名額 ${m[k]} 倍`);
  if (c && (c.subjs || []).length) a.push(`${c.subjs.map((k) => SUBJ_ABBR[k]).join('+')} 相加：名額 ${c.mult} 倍`);
  return a.length ? a.join('<br>') : (m || c ? '只看檢定' : '沒有資料');
}
function histPass(h) {
  if (!h) return '沒有資料'; const a = SUBJECTS.filter((k) => h.passStandard && (h.passStandard[k] != null || (k === 'sci' && h.passStandard.nat != null))).map((k) => `${SUBJ_ABBR[k]} ${h.passStandard[k] != null ? h.passStandard[k] : h.passStandard.nat} 級分（滿分 15）`);
  (h.passCombo || []).forEach((x) => { const n = (x.subjects || []).length, cn = ['', '一', '兩', '三', '四', '五'][n] || n; a.push(`${(x.subjects || []).map((k) => k === 'math' ? '數學' : SUBJ_ABBR[k === 'nat' ? 'sci' : k] || k).join('+')} ${cn}科相加 ${x.threshold}（滿分 ${15 * n}）`); }); if (h.passTotal != null) a.push(`加權總分 ${h.passTotal}（各採計科目加權後相加）`);
  return a.length ? a.join('<br>') : '沒有資料';
}
function histStudent115(h) {
  const sc = S.sc, ks = new Set(); SUBJECTS.forEach((k) => { if (h && h.passStandard && (h.passStandard[k] != null || (k === 'sci' && h.passStandard.nat != null))) ks.add(k); }); (h && h.passCombo || []).forEach((x) => (x.subjects || []).forEach((k) => ks.add(k === 'nat' ? 'sci' : k)));
  const a = Array.from(ks).filter((k) => sc.scores[k] != null).map((k) => `${SUBJ_ABBR[k]} ${cmpNum(convertScore(k, sc.scores[k], INPUT_YEAR, '115'))}`); return a.length ? a.join('<br>') : '—';
}
function histModel(d) { const hs = typeof CAAC_HISTORY === 'undefined' ? {} : (CAAC_HISTORY[d.id] || {}), h115 = hs[115] || hs['115'], screen = histScreen(d); return { hs, h115, screen, empty: { 113: histEmpty(hs[113] || hs['113']), 114: histEmpty(hs[114] || hs['114']), 115: histEmpty(h115) && !screen } }; }
function histHtml(d) {
  const x = histModel(d), years = [116, 115, 114, 113], rows = [['名額', (y) => { const h = x.hs[y] || x.hs[String(y)]; return y === 115 ? ((x.h115 && x.h115.quota) || (x.screen && x.screen.q) || '沒有資料') : y === 116 ? d.quota : (h && h.quota) || '沒有資料'; }], ['第一階段篩什麼', (y) => y === 115 ? (x.screen ? histFilter(x.screen.m, x.screen.c) : '沒有資料') : y === 116 ? histFilter(d.mults, d.combined) : '—'], ['實際通過分數', (y) => y === 116 ? '還沒有' : histPass(x.hs[y] || x.hs[String(y)])], ['你放到那一年大約', (y) => y === 115 ? histStudent115(x.h115) : '—']];
  const tr = rows.map((row, ri) => `<tr><th>${row[0]}</th>${years.map((y) => x.empty[y] ? (ri ? '' : `<td data-year="${y}" rowspan="4">這一年沒有資料</td>`) : `<td data-year="${y}" data-f="${esc(row[0])}">${row[1](y)}</td>`).join('')}</tr>`).join('');
  return `<p class="hist-warn">門檻每年會變，這張表只能參考，不保證錄取；正式規定看 116 簡章。</p><table class="dhist-table"><caption>${d.changed ? '<span class="pill">今年標準有變</span>' : ''}</caption><thead><tr><th></th>${years.map((y) => `<th>${y === 116 ? '116（今年簡章）' : y}</th>`).join('')}</tr></thead><tbody>${tr}</tbody></table><p class="small muted">「名額 3 倍」是照那一科（或幾科相加）的級分由高到低排，留下大約名額 3 倍的人進第二階段。113、114 核對中。通過分數是各系第一階段篩選的最低級分；116 要等今年篩選結果出來才有。</p>`;
}
function rowHtml(r) {
  const d = r.d, on = S.sc.sel.includes(d.id), open = !!S.sc.intro[d.id], hist = !!S.sc.hist[d.id];
  return `<div class="drow-w" data-row="${esc(d.id)}"><label class="drow${S.sc.sel.length >= 6 && !on ? ' full' : ''}"><input type="checkbox" data-in="pick" data-id="${esc(d.id)}" ${on ? 'checked' : ''} aria-label="選 ${esc(d.school + ' ' + d.dept)}">
    <span class="dmain"><b>${esc(d.school)} ${esc(d.dept)}</b> ${r.code === NA ? `<span class="small muted">（${esc(r.label || '沒有去年資料')}）</span>` : `<span class="lp ${zCls(r.code)}">${esc(rowName(r))}</span>`}<span class="muted small" style="display:block">${esc(s2Line(d.stage2))}</span></span></label>
    <button type="button" class="btn sm ghost introbtn" data-act="intro" data-id="${esc(d.id)}" aria-expanded="${open}">這系在做什麼</button><button type="button" class="btn sm ghost histbtn" data-act="hist" data-id="${esc(d.id)}" aria-expanded="${hist}">歷年門檻</button>
    ${open ? `<div class="dintro">${introHtml(d)}</div>` : ''}${hist ? `<div class="dhist">${histHtml(d)}</div>` : ''}</div>`;
}

function scScoreJump() {
  const to = S.scoreJump, id = to === 'history' ? 'choose-history' : to === 'assess' ? 'choose-assess' : to === 'wish' ? 'sc-wish' : '';
  if (!id) return; S.scoreJump = ''; const el = $(id); if (!el) return;
  if (el.tagName === 'DETAILS') { el.open = true; scChooseLoad(to); } else if (to === 'wish') viewWish();
  setTimeout(() => el.scrollIntoView({ block: 'start' }), 0);
}
function scChooseLoad(which) { return which === 'history' ? viewScoreHistory() : which === 'assess' ? viewScoreAssess() : viewWish(); }
function scChooseInit() {
  [['history', 'choose-history'], ['assess', 'choose-assess']].forEach(([which, id]) => {
    const el = $(id); if (el) el.addEventListener('toggle', () => { if (el.open) scChooseLoad(which); });
  });
  scScoreJump();
}
// 「這系在做什麼」（設計稿 §4.1，B3 預設）：owner 12-01 20:17 已點頭，AI 讀系網後重寫並附來源連結。
function introHtml(d) {
  const info = S.dinfo && S.dinfo.items[codeOf(d.id)];
  if (!S.dinfo || info === undefined) return '<span class="muted small"><span class="spin"></span>載入中…</span>';
  return NG.renderDeptIntro(NG.deptIntroLines(d, info, S.dinfo.has116), mdOf, NG.renderStar(info && info.star));   // 2026-11-12 繁星：核准且一對一的對應才有
}
// 一次查一批系的分則連結、老師一句話、116 簡章欄位（快取在 S.dinfo；查不到的系記成 null）
async function deptInfo(codes) {
  if (!S.dinfo) S.dinfo = { has116: false, items: {} };
  const need = Array.from(new Set(codes)).filter((c) => !(c in S.dinfo.items)).slice(0, 60);
  if (!need.length) return S.dinfo;
  const r = await call('dept_info', { p_codes: need, p_year: LUODIAN_YEAR, p_channel: CHANNEL }, { quiet: true });
  if (r.ok) { S.dinfo.has116 = !!r.has116; need.forEach((c) => { S.dinfo.items[c] = (r.items && r.items[c]) || null; }); }
  return S.dinfo;
}
ACT.intro = async (el) => {
  const sc = S.sc, id = el.dataset.id, r = sc.byId.get(id); if (!r) return;
  sc.intro[id] = !sc.intro[id];
  const repaint = () => scRepaintRow(id);
  repaint();
  if (sc.intro[id]) { try { await deptInfo([codeOf(id)]); } catch (e) { /* 查不到就只顯示前端已有的學群與二階 */ if (S.dinfo && !(codeOf(id) in S.dinfo.items)) S.dinfo.items[codeOf(id)] = null; } repaint(); }
};
function scRepaintRow(id) { const r = S.sc && S.sc.byId.get(id), w = document.querySelector(`.drow-w[data-row="${CSS.escape(id)}"]`); if (r && w) w.outerHTML = rowHtml(r); }
ACT.hist = (el) => { const sc = S.sc, id = el.dataset.id; sc.hist[id] = !sc.hist[id]; scRepaintRow(id); };
ACT.scFresh = () => { S.sc = null; route(); };
IN.kind = (el) => { S.sc.kind = el.value === 'official' ? 'official' : 'mock'; };
function scFilterPills() {
  const sc = S.sc, ng = Object.keys(sc.groups).length, nr = Object.keys(sc.regions).length, ns = Object.keys(sc.schools).length;
  const gcnt = {}; sc.rows.forEach((r) => { gcnt[r.d.group] = (gcnt[r.d.group] || 0) + 1; });
  $('sc-groups').innerHTML = `<button type="button" class="pill ${ng ? '' : 'on'}" data-act="grp" data-g="">全部學群</button>` + GROUPS.filter((g) => gcnt[g] || sc.groups[g]).map((g) => `<button type="button" class="pill ${sc.groups[g] ? 'on' : ''}" data-act="grp" data-g="${esc(g)}">${esc(g.replace('學群', ''))}（${gcnt[g] || 0}）</button>`).join('');
  $('sc-regions').innerHTML = `<button type="button" class="pill ${nr ? '' : 'on'}" data-act="reg" data-r="">全國</button>` + REGIONS.map((r) => `<button type="button" class="pill ${sc.regions[r[0]] ? 'on' : ''}" data-act="reg" data-r="${esc(r[0])}">${esc(r[1])}</button>`).join('');
  // 學校：只列目前學群＋地區裡過得了第一階段的學校，系數多的在前；已選的學校就算不在範圍裡也留著，才取消得掉
  const scnt = new Map(); filteredRows(true).forEach((r) => { scnt.set(r.d.school, (scnt.get(r.d.school) || 0) + 1); });
  Object.keys(sc.schools).forEach((s) => { if (!scnt.has(s)) scnt.set(s, 0); });
  const list = Array.from(scnt.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant'));
  $('sc-schools').innerHTML = `<button type="button" class="pill ${ns ? '' : 'on'}" data-act="sch" data-s="">全部學校</button>` + list.map(([s, n]) => `<button type="button" class="pill ${sc.schools[s] ? 'on' : ''}" data-act="sch" data-s="${esc(s)}">${esc(s)}（${n}）</button>`).join('');
  $('sc-avoid').innerHTML = avoidHtml();
  renderGroupWarn();
}
function scRender() {
  const sc = S.sc, fr = filteredRows(), cnt = { safe: 0, reach: 0, dream: 0, na: 0 };
  if (sc.zone === NA) sc.zone = 'safe';
  fr.forEach((r) => { cnt[r.code]++; });
  $('sc-teach').innerHTML = `<b>小提醒</b><p>${esc(teacherLine(fr, cnt))}</p>`;
  const zones = ZONES;
  // 按鈕的名字不靠裡面那顆一個字的色塊（讀屏與無障礙樹會把它丟掉，只剩數字）：aria-label 寫完整字
  $('sc-zones').innerHTML = zones.map((z) => `<button type="button" role="tab" aria-selected="${sc.zone === z}" aria-controls="sc-list" aria-label="${zName(z)} ${cnt[z]} 系" class="ztab ${sc.zone === z ? 'on' : ''}" data-act="zone" data-z="${z}"><span class="lp ${zCls(z)}">${zName(z)}</span> ${cnt[z]}</button>`).join('');
  const nf = filteredRows(false, sc.nofill || []);
  $('sc-zinfo').textContent = `通過第一階段檢定：${fr.length} 系（保底 ${cnt.safe}／正常 ${cnt.reach}／夢幻 ${cnt.dream}）${nf.length ? `　另有 ${nf.length} 系今年不能填，列在清單最下面。` : ''}`;
  $('sc-nofill').classList.toggle('hidden', !nf.length);
  if (nf.length) { $('sc-nofill-sum').textContent = `今年你不能填的系：${nf.length} 系（暫估）`; $('sc-nofill-body').innerHTML = nofillHtml(nf); }
  if (sc.autoZone) { sc.autoZone = false; if (!cnt[sc.zone]) { const z = ZONES.find((k) => cnt[k]); if (z) { sc.zone = z; return scRender(); } } }
  const mainList = fr.filter((r) => r.code === sc.zone), naList = fr.filter((r) => r.code === NA), list = mainList.concat(naList), n = sc.shown[sc.zone] || 40;
  const naHint = naList.length ? `<div class="hint na-sep">下面這幾系去年沒有第一階段通過分數，分不出保底、正常、夢幻，你已經過了它們的檢定。${naList.some((r) => r.label === '過檢定就進二階') ? '<br>標「過檢定就進二階」的系第一階段不篩人，過了檢定就進第二階段。' : ''}${naList.some((r) => r.label === '資料待校') ? '<br>標「資料待校」的系去年的通過分數還在核對。' : ''}</div>` : '';
  if (!scNarrowed()) { $('sc-list').innerHTML = '<div class="hint">先選學群或學校。</div>'; return; }
  $('sc-list').innerHTML = (mainList.length ? '' : `<div class="muted">這個範圍裡沒有「${zName(sc.zone)}」的系。</div>`)
    + (list.length ? list.slice(0, n).map((r, i) => `${r.code === NA && (!i || list[i - 1].code !== NA) ? naHint : ''}${rowHtml(r)}`).join('') : '')
    + (list.length > n ? `<div style="margin-top:8px"><button type="button" class="btn ghost sm" data-act="more">再看 ${Math.min(40, list.length - n)} 個（還有 ${list.length - n} 個）</button></div>` : '');
}
function scRecalc() {
  const sc = S.sc; scRows(); bandHints();
  const has = Object.keys(sc.scores).length > 0;
  $('sc-empty').classList.toggle('hidden', has); $('sc-res').classList.toggle('hidden', !has);
  $('sc-cmp').classList.toggle('hidden', !has); if (has) $('sc-cmp').innerHTML = cmpHtml();
  if (has) { renderPos(); scFilterPills(); scRender(); }
  renderSel();
}
const scResetShown = () => { S.sc.shown = { safe: 40, reach: 40, dream: 40 }; S.sc.nfShown = { exam: 30, listen: 30, other: 30, math: 30 }; S.sc.autoZone = true; };   // 2026-12-01 落點第一期：篩選或成績一變同時重設不能填清單
// 成績存檔：停手 0.7 秒才存，換頁前會立刻補存
// 2026-11-09 Codex 審查 P1-3：成績存檔排隊一個一個送（每次送出當下的成績），前一個還沒回來就不送下一個，舊成績不會晚到蓋掉新成績
let scoreChain = Promise.resolve();
function scoreSave() { scoreChain = scoreChain.then(scoreSaveNow, scoreSaveNow); return scoreChain; }
async function scoreSaveNow() {
  const sc = S.sc; if (!sc || !Object.keys(sc.scores).length) return;
  const el = $('sc-saved');
  try {
    const r = await call('save_scores', { p_year: SCORE_YEAR, p_scores: sc.scores, p_listen: sc.listen || null }, { quiet: true });
    if (el) el.textContent = r.ok ? '成績已存。' : '成績還沒存成功，再改一下會重存。';
  } catch (e) { if (el) el.textContent = '成績還沒存成功，再改一下會重存。'; }
}
function scSchedule() { const sc = S.sc; clearTimeout(sc.saveT); const el = $('sc-saved'); if (el) el.textContent = ''; sc.saveT = setTimeout(() => { sc.saveT = 0; scoreSave(); }, 700); }
function flushSave() { const sc = S.sc; if (sc && sc.saveT) { clearTimeout(sc.saveT); sc.saveT = 0; scoreSave(); } }
IN.score = (el) => {
  const sc = S.sc, k = el.dataset.k;
  if (el.value === '') delete sc.scores[k]; else sc.scores[k] = parseInt(el.value, 10);
  scResetShown(); scSchedule(); scRecalc();
};
IN.listen = (el) => { S.sc.listen = el.value; scResetShown(); scSchedule(); scRecalc(); };
IN.avoid = (el) => { const sc = S.sc, k = el.dataset.k; if (el.checked) sc.avoid[k] = true; else delete sc.avoid[k]; scResetShown(); scFilterPills(); scRender(); };
IN.q = (el) => { S.sc.q = el.value; scResetShown(); scFilterPills(); scRender(); };
ACT.zone = (el) => { S.sc.zone = el.dataset.z; scRender(); };
ACT.more = () => { const sc = S.sc; sc.shown[sc.zone] = (sc.shown[sc.zone] || 40) + 40; scRender(); };
ACT.nfmore = (el) => { const sc = S.sc, k = el.dataset.sec; sc.nfShown[k] = (sc.nfShown[k] || 30) + 30; scRender(); };
ACT.grp = (el) => {
  const sc = S.sc, g = el.dataset.g, before = Object.keys(sc.groups).length;
  if (!g) sc.groups = {}; else if (sc.groups[g]) delete sc.groups[g]; else sc.groups[g] = true;
  const after = Object.keys(sc.groups).length; if (after > 3 && before <= 3) toast(GROUP_WARN, true);   // 剛超過 3 個學群的那一下跳警示（不擋）
  scResetShown(); scFilterPills(); scRender();
};
ACT.reg = (el) => { const sc = S.sc, r = el.dataset.r; if (!r) sc.regions = {}; else if (sc.regions[r]) delete sc.regions[r]; else sc.regions[r] = true; scResetShown(); scFilterPills(); scRender(); };
ACT.sch = (el) => { const sc = S.sc, s = el.dataset.s; if (!s) sc.schools = {}; else if (sc.schools[s]) delete sc.schools[s]; else sc.schools[s] = true; scResetShown(); scFilterPills(); scRender(); };
// 勾選（最多六個）與「存成志願」
// 2026-11-12 工單 M1（OUTPUTS/nopq_biz_versions_design_v0.1.md §9.2，owner 11:28 原話「已經選取的科系視窗應該要浮在最上層，讓人可以做修正與修訂」，12:28「全照預設」）：
// 手機（<900px）：貼在底部分頁列上方的一行收合列（已選 N／6＋六個圓點），點開是從底部升起的面板，可以上移、下移、刪除（5 秒復原）；
// 寬螢幕：維持原本貼底那一條，「已選 N／6」展開的清單換成同一套六格。第七個勾不上 → 直接打開面板說「已經六個了」，不跳訊息。
const selMq = window.matchMedia('(max-width: 899px)');
const selMobile = () => selMq.matches;
IN.pick = (el) => {
  const sc = S.sc, id = el.dataset.id, at = sc.sel.indexOf(id), ngOf = () => new Set(sc.sel.map((x) => (LD.byId.get(x) || {}).group).filter(Boolean)).size, before = ngOf();
  if (el.checked && at < 0) {
    if (sc.sel.length >= 6) { el.checked = false; sc.fullMsg = true; selOpen(); return; }
    sc.sel.push(id); sc.bump = true;
  } else if (!el.checked && at >= 0) { sc.sel.splice(at, 1); sc.bump = true; }
  if (ngOf() > 3 && before <= 3) toast(GROUP_WARN, true);   // 勾的系剛橫跨超過 3 個學群：跳警示（不擋）
  renderSel();
};
// 2026-11-09 owner：方向建議 2 個學群，不建議超過 3 個；超過 3 個要跳警示，但不限制選取
const GROUP_WARN = '你選了超過 3 個學群。不同學群要的學習歷程差很多，可能準備不完，先看看你手上的學習歷程夠不夠。';
function groupWarnHtml(n, what) {
  if (n > 3) return `<div class="issue" style="margin-top:8px"><b>${esc(what)}已經 ${n} 個學群方向。</b>${esc(GROUP_WARN)}</div>`;
  if (n === 3) return `<div class="hint" style="margin-top:8px">${esc(what)} 3 個學群方向了，建議集中在 2 個；再多準備會來不及。</div>`;
  return '';
}
function renderGroupWarn() { const el = $('sc-gwarn'); if (el) el.innerHTML = groupWarnHtml(Object.keys(S.sc.groups).length, '你選的學群'); }
// 2026-11-09 owner：六個志願建議 2 夢幻、2 正常、2 保底
function mixLine(sc) {
  const c = { dream: 0, reach: 0, safe: 0, none: 0, na: 0 };
  sc.sel.forEach((id) => { const r = sc.byId.get(id); c[r ? r.code : 'none']++; });
  const part = (k) => `${LPN[k]} ${c[k]}${c[k] === 2 ? ' ✓' : ''}`;
  const ok = c.dream === 2 && c.reach === 2 && c.safe === 2;
  return `<div class="small" style="margin-bottom:6px">${part('dream')}｜${part('reach')}｜${part('safe')}${c.none ? `｜現在成績不在清單 ${c.none}` : ''}　<span class="muted">${ok ? '剛好 2／2／2，很平衡。' : '建議 2 個夢幻、2 個正常、2 個保底。'}</span></div>`;
}
// 選滿六個時，清單上還沒勾的系標「已滿 6 個」（勾選框變灰；硬點會打開面板，不是真的鎖住）
function markFull() {
  const full = S.sc && S.sc.sel.length >= 6;
  document.querySelectorAll('#sc-list input[data-in="pick"]').forEach((cb) => { const row = cb.closest('.drow'); if (row) row.classList.toggle('full', full && !cb.checked); });
}
// 六格：選了的每格有順位、校名系名、落點標籤、上移／下移／刪除，「這系看什麼」收在格子底下；沒選的一格虛線「還可以再選 N 個」
function selSlotsHtml(sc) {
  const n = sc.sel.length;
  const slots = sc.sel.map((id, i) => {
    const d = LD.byId.get(id), r = sc.byId.get(id); if (!d) return '';
    return `<div class="slot"><div class="dmain"><b>${i + 1}. ${esc(d.school)} ${esc(d.dept)}</b> ${r ? `<span class="lp ${zCls(r.code)}">${esc(rowName(r))}</span>` : '<span class="small muted">（現在的成績不在清單裡）</span>'}</div>
      <details class="small"><summary>這系看什麼</summary>${esc(s2Line(d.stage2).replace(/｜/g, '、'))}</details>
      <div class="sbtns"><button type="button" class="btn sm ghost" data-act="selUp" data-id="${esc(id)}" ${i ? '' : 'disabled'} aria-label="上移 ${esc(d.dept)}">上移</button><button type="button" class="btn sm ghost" data-act="selDown" data-id="${esc(id)}" ${i < n - 1 ? '' : 'disabled'} aria-label="下移 ${esc(d.dept)}">下移</button><button type="button" class="btn sm warn" data-act="selDel" data-id="${esc(id)}" aria-label="刪除 ${esc(d.dept)}">刪除</button></div></div>`;
  }).join('');
  return slots + (n < 6 ? `<div class="slot empty">還可以再選 ${6 - n} 個</div>` : '');
}
const selNoteHtml = () => '<div class="muted small" style="margin-top:4px">「存成一版」只留這次排的結果，不會動到志願。「存成志願」會換掉原本的志願。（<button type="button" class="linkbtn" data-act="discFull">完整說明</button>）。</div>';
function selUndoHtml(sc) { return sc.undo ? `<div class="selundo" role="status"><span>已拿掉 ${esc(sc.undo.name)}</span><button type="button" class="linkbtn" data-act="selUndo">復原</button></div>` : ''; }
function selDots(sc) {
  return '<span class="seldots" aria-hidden="true">' + Array.from({ length: 6 }, (_, i) => { const r = i < sc.sel.length ? sc.byId.get(sc.sel[i]) : null; return `<i class="${i < sc.sel.length ? 'on ' + (r ? zCls(r.code) : 'none') : ''}"></i>`; }).join('') + '</span>';
}
// 2026-11-13 改版建議第 28 條（owner 轉 USER 原話「紅色的框要浮動，而且已選了什麼，可能要簡單的摘要一下」）：寬螢幕已選區固定在畫面底部，
// 已選的系直接列成摘要（順位、校名系名、落點），不用點開；一格放不下的字截掉，滑鼠移上去看全名。手機維持 11-12 M1 的收合列＋面板。
function selSumHtml(sc) {
  const chips = sc.sel.map((id, i) => {
    const d = LD.byId.get(id), r = sc.byId.get(id); if (!d) return '';
    const full = (d.school || '') + ' ' + (d.dept || ''), short = String(d.school || '').replace(/^國立/, '') + ' ' + (d.dept || '');
    return `<div class="selchip" title="${esc(full)}"><span class="no">${i + 1}</span><span class="nm">${esc(short)}</span>${r ? `<span class="lp ${zCls(r.code)}">${esc(rowName(r))}</span>` : '<span class="lp none">不在清單</span>'}</div>`;
  }).join('');
  return `<div class="selsum" aria-label="已選的系">${chips}${sc.sel.length < 6 ? `<div class="selchip empty">還可以再選 ${6 - sc.sel.length} 個</div>` : ''}</div>`;
}
// 寬螢幕固定列：量它的高度，頁面底部留同樣的空間（最後一列不被擋）、提示訊息移到它上方；換頁或手機時拿掉
let selRO = null;
function selWide(box, on) {
  const b = document.body;
  if (!on || !box) { b.classList.remove('has-selbar-w'); if (selRO) { selRO.disconnect(); selRO = null; } return; }
  const set = () => { if (!box.isConnected || !box.firstElementChild) { b.classList.remove('has-selbar-w'); return; } document.documentElement.style.setProperty('--selh', box.offsetHeight + 'px'); b.classList.add('has-selbar-w'); };
  if (selRO) selRO.disconnect();
  if (window.ResizeObserver) { selRO = new ResizeObserver(set); selRO.observe(box); }
  set();
}
window.addEventListener('hashchange', () => selWide(null, false));
function renderSel() {
  const box = $('sc-sel'); if (!box) return; const sc = S.sc, n = sc.sel.length;
  markFull();
  if (!n && !sc.undo) { if (sc.panel) selClose(); box.innerHTML = ''; selBodyFlags(false, false); selWide(box, false); return; }
  const ng = new Set(sc.sel.map((id) => (LD.byId.get(id) || {}).group).filter(Boolean)).size;
  const hasScore = Object.keys(sc.scores).length > 0;
  const acts = `<button type="button" class="btn ghost" data-act="saveVer" ${hasScore && n ? '' : 'disabled title="先填成績才能存成一版"'}>存成一版</button><button type="button" class="btn" data-act="saveWish" ${n ? '' : 'disabled'}>存成志願</button>`;
  const fullLine = sc.fullMsg ? '<div class="issue small" style="margin:0 0 6px">已經六個了，先拿掉一個再選。</div>' : '';
  if (!selMobile()) {   // 寬螢幕：固定浮在畫面底部（11-13 第 28 條），已選的系直接列成摘要；展開是六格（調順序、刪除、這系看什麼）
    box.innerHTML = sc.mini ? `<div class="selbar mini${sc.bump ? ' bump' : ''}"><div class="selhead"><b>已選 ${n}／6</b><button type="button" class="btn ghost sm" data-act="selMini" aria-expanded="false">展開</button></div></div>` : `<div class="selbar${sc.bump ? ' bump' : ''}">${sc.panel ? `<div class="selpanel">${fullLine}${selSlotsHtml(sc)}${selUndoHtml(sc)}${selNoteHtml()}</div>` : selUndoHtml(sc)}
      <div class="selhead"><span class="row"><b>已選 ${n}／6</b><button type="button" class="btn ghost sm" data-act="selMini" aria-expanded="true">縮成一行</button></span>${mixLine(sc)}</div>${selSumHtml(sc)}${groupWarnHtml(ng, '勾的系橫跨')}
      <div class="row spread" style="margin-top:6px"><span class="row"><button type="button" class="btn ghost sm" data-act="selPanel" aria-expanded="${!!sc.panel}">${sc.panel ? '收起' : '調整順序、看這系看什麼'}</button>${sc.panel ? '' : '<span class="muted small">參考用，不是錄取保證（<button type="button" class="linkbtn" data-act="discFull">完整說明</button>）</span>'}</span><span class="row">${acts}</span></div></div>`;
    selBodyFlags(false, false); selWide(box, true); sc.bump = false; return;
  }
  selWide(box, false);
  const line = `<button type="button" class="selline${sc.bump ? ' bump' : ''}" data-act="selOpen" aria-expanded="${!!sc.panel}"><span><b>已選 ${n}／6</b>${selDots(sc)}</span><span class="small">看已選</span></button>`;
  const sheet = sc.panel ? `<div class="selback" data-act="selClose"></div><div class="selsheet" role="dialog" aria-modal="true" aria-label="已選志願">
      <div class="shead"><b>已選志願 ${n}／6</b><button type="button" class="btn sm ghost" data-act="selClose">收起</button></div>
      <div class="sbody">${fullLine}${selSlotsHtml(sc)}${mixLine(sc)}${groupWarnHtml(ng, '勾的系橫跨')}${selNoteHtml()}</div>
      ${selUndoHtml(sc)}<div class="sfoot">${acts}</div></div>` : '';
  box.innerHTML = line + sheet; sc.bump = false;
  selBodyFlags(true, !!sc.panel);
}
// 頁面底部多留收合列的高度、提示訊息移到收合列上方；面板開著時背景不捲
function selBodyFlags(bar, open) { document.body.classList.toggle('has-selbar', !!bar); document.body.classList.toggle('sel-open', !!open); }
// 面板開關：手機開面板時推一筆歷史，返回鍵只關面板、不離開頁面
function selOpen() {
  const sc = S.sc; if (!sc) return;
  if (!sc.panel) { sc.panel = true; if (selMobile()) { try { history.pushState({ selPanel: 1 }, ''); sc.panelPushed = true; } catch (e) { /* 推不了就只靠收起鈕 */ } } }
  renderSel();
}
function selClose(fromPop) {
  const sc = S.sc; if (!sc || !sc.panel) return;
  sc.panel = false; sc.fullMsg = false;
  if (sc.panelPushed) { sc.panelPushed = false; if (!fromPop) { try { history.back(); } catch (e) { /* 沒有歷史就算了 */ } } }
  renderSel();
}
window.addEventListener('popstate', () => { if (S.sc && S.sc.panel && S.sc.panelPushed) selClose(true); });
window.addEventListener('hashchange', () => { selBodyFlags(false, false); if (S.sc) { S.sc.panel = false; S.sc.panelPushed = false; S.sc.fullMsg = false; } });
selMq.addEventListener('change', () => { if (S.sc && $('sc-sel')) renderSel(); });
ACT.selPanel = () => { const sc = S.sc; sc.panel = !sc.panel; if (!sc.panel) sc.fullMsg = false; renderSel(); };
ACT.selMini = () => { const sc = S.sc; sc.mini = !sc.mini; if (sc.mini) sc.panel = false; renderSel(); };
ACT.selOpen = () => selOpen();
ACT.selClose = () => selClose();
const selCheck = (id, on) => document.querySelectorAll('input[data-in="pick"]').forEach((cb) => { if (cb.dataset.id === id) cb.checked = on; });
function selMove(id, dir) { const sc = S.sc, i = sc.sel.indexOf(id), j = i + dir; if (i < 0 || j < 0 || j >= sc.sel.length) return; [sc.sel[i], sc.sel[j]] = [sc.sel[j], sc.sel[i]]; renderSel(); }
ACT.selUp = (el) => selMove(el.dataset.id, -1);
ACT.selDown = (el) => selMove(el.dataset.id, 1);
// 刪除不跳確認：給 5 秒「復原」
ACT.selDel = (el) => {
  const sc = S.sc, id = el.dataset.id, at = sc.sel.indexOf(id); if (at < 0) return;
  const d = LD.byId.get(id) || {};
  sc.sel.splice(at, 1); sc.fullMsg = false; sc.bump = true; selCheck(id, false);
  clearTimeout(sc.undoT); sc.undo = { id, at, name: (d.school || '') + ' ' + (d.dept || '') };
  sc.undoT = setTimeout(() => { if (S.sc === sc) { sc.undo = null; renderSel(); } }, 5000);
  renderSel();
};
ACT.selUndo = () => {
  const sc = S.sc, u = sc.undo; if (!u) return;
  clearTimeout(sc.undoT); sc.undo = null;
  if (!sc.sel.includes(u.id) && sc.sel.length < 6) { sc.sel.splice(Math.min(u.at, sc.sel.length), 0, u.id); selCheck(u.id, true); sc.bump = true; }
  renderSel();
};
ACT.unpick = (el) => ACT.selDel(el);   // 舊名稱（寬螢幕舊版的「取消」）沿用刪除
function snapOf(id) {
  const sc = S.sc, r = sc.byId.get(id);
  if (r) return r.code === NA ? null : { code: r.code, basisYear: r.basis ? parseInt(r.basis, 10) : null, margin: r.margin };   // 沒有去年資料：不留快照
  const old = sc.snapOld[id]; return old && old.code ? { code: old.code, basisYear: old.basisYear == null ? null : old.basisYear, margin: old.margin == null ? null : old.margin } : null;   // 現在的成績不在清單裡、也沒有舊的：不補假資料，快照留空
}
// 一版要存的東西（設計稿 §5.1）：成績、篩選、勾的系（含當下算出的落點）、清單統計、規則檢查、兩個年份、資料版本
function scPayload() {
  const sc = S.sc, fr = filteredRows(), cnt = { safe: 0, reach: 0, dream: 0, na: 0 }; fr.forEach((r) => { cnt[r.code]++; });
  const picks = sc.sel.map((id, i) => {
    const d = LD.byId.get(id) || {}, r = sc.byId.get(id);
    return { deptId: id, deptCode: codeOf(id), rank: i + 1, group: d.group || null, code: r && r.code !== NA ? r.code : null, basisYear: r && r.basis ? parseInt(r.basis, 10) : null, margin: r && r.margin != null ? r.margin : null };
  });
  return { scoreKind: sc.kind === 'official' ? 'official' : 'mock', scores: Object.assign({}, sc.scores), listen: sc.listen || null,
    filters: { groups: Object.keys(sc.groups), regions: Object.keys(sc.regions), schools: Object.keys(sc.schools), q: sc.q.trim(), avoid: Object.keys(sc.avoid || {}) },
    picks, counts: { passed: fr.length, safe: cnt.safe, reach: cnt.reach, dream: cnt.dream }, rules: AP.ruleSummary(picks, Object.keys(sc.groups).length),
    luodianYear: LUODIAN_YEAR, openYear: OPEN_YEAR, channel: CHANNEL, dataVersion: S.dataVer || null };
}
// 「存成一版」：只存這次排的結果，不動志願；成功跳歷史
ACT.saveVer = async (el) => {
  const sc = S.sc; if (!sc.sel.length || !Object.keys(sc.scores).length) return;
  el.disabled = true;
  try {
    if (sc.saveT) { clearTimeout(sc.saveT); sc.saveT = 0; await scoreSave(); }
    await dataVersion();
    const r = await call('save_luodian_version', { p: scPayload() });
    if (!r.ok) return;
    sc.from = { seq: r.seq, at: new Date().toISOString() };
    toast(`存成第 ${r.seq} 版。` + (r.archivedId ? '最舊的一版移到「更早的版本」。' : '')); location.hash = '#/score/history';
  } finally { el.disabled = false; }
};
// 「存成志願」：確認框（短版警語＋這版 2／2／2 與學群數＋選填理由）→ new_to_wishlist（同畫面與最近一版相同就不另建版）→ 留一筆不能改的紀錄
ACT.saveWish = async (el) => {
  const sc = S.sc; if (!sc.sel.length) return;
  if (!(await ensureAck())) return;
  const p = scPayload(), ok = await wishConfirm(p.rules);
  if (!ok) return;
  el.disabled = true;
  try {
    if (sc.saveT) { clearTimeout(sc.saveT); sc.saveT = 0; await scoreSave(); }
    await dataVersion(); p.dataVersion = S.dataVer || null;
    const r = await call('new_to_wishlist', { p: Object.assign(p, { overrideNote: ok.note || null, disclaimerVersion: DISCLAIMER_VERSION }) });
    if (!r.ok) return;
    sc.from = { seq: r.seq, at: new Date().toISOString() };
    toast(r.reused ? `志願存好了（就是第 ${r.seq} 版）。` : `志願存好了，這次的選擇也留成第 ${r.seq} 版。`); location.hash = '#/score?to=wish';
  } finally { el.disabled = false; }
};
