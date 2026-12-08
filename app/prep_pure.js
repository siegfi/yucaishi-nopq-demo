/* 學生準備時程：純函式（不碰頁面、不連網、不用瀏覽器儲存）。2026-11-28 新檔。
   規格：準備時程規格_教育長_v0.1.md（第二節八段與四個天數、第三節畫面要看到的五樣、第五之二節第一版不做的）；用詞照用詞表_教育長_v0.1.md。
   寫法照 guide_pure.js：整支包在一個函式裡，瀏覽器裡只掛一個全域名稱 PREP；Node 裡 require 拿到同一個物件。
   輸入只用前端現在拿得到的：me_home() 的回傳、my_schedule() 的回傳、今天（呼叫的人傳進來，建議傳 my_schedule 回的 today）。
   天數：日期一律拆成年月日用 Date.UTC 相減（同 deadline.js 的 dlDays）；上傳截止日本身，傳進來的今天跟 my_schedule.today 同一天時用後端的 daysLeft（同 sched.js）。
   所有天數與門檻只在 TABLE；所有畫面字只在 WORDS。回傳形狀見 CONTRACT.md。 */
(function (root) {
  'use strict';

  // ==TABLE-START==（天數、門檻、開關、前端自己寫的官方日期都在這裡；改一行就生效）
  var TABLE = {
    days: {
      submitFirstBefore: 21,   // 第 5 段：第一個截止日前幾天交第一版給老師（規格第二節第 5 段；owner 2026-11-28「全部照推薦」）
      teacherReply: 3,         // 第 6 段：老師幾天內回（規格第二節第 6 段；同上）
      finalBefore: 7,          // 第 7 段：第一個截止日前幾天定稿（規格第二節第 7 段；同上）
      exportBefore: 3          // 第 8 段：第一個截止日前幾天匯出上傳（規格第二節第 8 段；同上）
    },
    tight: {
      behindStages: 2,         // 落後幾段以上算「時間有點緊」（規格第三節第 5 點；定稿驗收條件項 11）
      firstDeadlineWithin: 21  // 離第一個截止日「不到」幾天算「時間有點緊」：還有天數 < 這個數（剛好等於不算）
    },
    nextCount: 3,              // 接下來列幾件事（規格第三節第 3 點「接下來三件事」）
    journeyStepGuideSeen: 5,   // me_home().journey.step 到這個數以上＝看過「這幾系要交哪些審查資料」（後端 28f_review_guide.sql nopq_journey：step 5 以上必定有志願且看過）
    pqUseOwnDeadline: false,   // 開關：false＝每一篇都用第一個截止日往前推（規格原文）；true＝P、Q 用那一系自己的截止日往前推（見 CHANGES.md）
    // 後端 my_schedule().general 的事件代號（後端已回，前端不另寫日期；出處 profile-db 29g_closed_schedule.sql「全站共同日期」，讀自 116 簡章總則）
    generalKeys: { register: 'register_period', stage1: 'stage1_result', uploadOpen: 'upload_open' },
    // 後端沒有回、必須寫在前端的官方日期（每一個都標出處）
    official: {
      gsat: {
        date: '2027-01-22',
        source: 'luodian-analysis\\OUTPUTS\\02_學測查榜_整合規劃與時程_v0.1.md 第 349 行：學測 116.01.22（五）～01.24（日），標【官方可查】（大考中心）；準備時程規格_教育長_v0.1.md 第一節同一列',
        status: '官方可查',
        check: '待 116 簡章正式公告後核對'
      }
    },
    // 八段：每段的建議完成日掛在哪裡。free＝第 1 到第 4 段可以交叉做；reminderOnly＝第一版不打勾、只當提醒（規格第五之二節）
    //   anchor.type：official＝上面 official 表；general＝後端 general 的事件（use: from 起日／to 迄日）；first＝第一個截止日往前推 before 列的天數加總
    stages: [
      { no: 1, key: 'inventory', free: true, anchor: { type: 'official', ref: 'gsat' } },                       // 學測前（草案）
      { no: 2, key: 'wish', free: true, anchor: { type: 'general', ref: 'register', use: 'to' } },              // 報名截止前
      { no: 3, key: 'guide', free: true, anchor: { type: 'general', ref: 'register', use: 'to' } },             // 報名截止前，跟選志願一起
      { no: 4, key: 'shared', free: true, anchor: { type: 'general', ref: 'stage1', use: 'from' } },            // 一階放榜前（草案）
      { no: 5, key: 'pq', anchor: { type: 'first', before: ['submitFirstBefore'] } },                           // 截止前 21 天交第一版
      { no: 6, key: 'review', anchor: { type: 'first', before: ['finalBefore', 'teacherReply'] } },             // 改完再交：留老師回覆的天數給定稿（推算，待確認）
      { no: 7, key: 'final', anchor: { type: 'first', before: ['finalBefore'] } },                              // 截止前 7 天定稿
      { no: 8, key: 'upload', reminderOnly: true, anchor: { type: 'first', before: ['exportBefore'] } }         // 截止前 3 天匯出上傳
    ]
  };
  // ==TABLE-END==

  // ==WORDS-START==（所有畫面字；{x} 由程式填）
  var WORDS = {
    stage: {
      inventory: '盤點學習歷程', shared: '寫共用的兩篇', wish: '選志願', guide: '看準備指引',
      pq: '寫各系的兩篇', review: '交老師、改稿', final: '定稿', upload: '匯出、上傳'
    },
    stageSub: {
      inventory: '把高中做過的事列出來，標出缺什麼', shared: 'N 多元表現綜整心得、O 高中學習歷程反思', wish: '看落點，把系存成志願',
      guide: '每個系要交什麼、學校指引在問什麼', pq: 'P 就讀動機、Q 未來學習計畫與生涯規劃', review: '老師回意見，你改好再交',
      final: '老師按定稿', upload: '下載之後，到甄選會的系統上傳'
    },
    docName: { N: 'N 多元表現綜整心得', O: 'O 高中學習歷程反思', P: 'P 就讀動機', Q: 'Q 未來學習計畫與生涯規劃', X: '這一系要寫的' },
    date: '{m}月{d}日',
    dateY: '{y}年{m}月{d}日',
    dueLeft: '{date}前完成（還有 {n} 天）',
    dueToday: '今天要完成（{date}）',
    duePast: '建議 {date}前完成，已經過了',
    tight: '時間有點緊，先做這三件；需要的話預約一對一',
    tightWaiting: '時間有點緊；交出去的稿正在等回覆，需要的話預約一對一',
    tightSoon: '離第一個截止日只剩 {n} 天',
    tightBehind: '有 {n} 段過了建議完成日',
    noWish: '選好志願之後，這裡會換成你的系的截止日',
    noDeadlineData: '你的志願系還沒有上傳截止日的資料，請看簡章。',
    allPassed: '你志願裡的系，上傳截止日都過了。有問題請問你的老師。',
    goalRegister: '報名截止',
    goalStage1: '一階放榜',
    urgentLeft: '還有 {n} 天',
    urgentToday: '今天截止',
    teacherReply: '老師約 {n} 天內回',
    docLine: '這一篇建議在 {date}前交給老師（還有 {n} 天）',
    docLineToday: '這一篇建議在今天（{date}）交給老師',
    docLinePast: '這一篇建議交給老師的日子（{date}）已經過了，寫好就先交給老師',
    docLineRe: '改完建議在 {date}前再交給老師（還有 {n} 天）',
    docLineReToday: '改完建議在今天（{date}）再交給老師',
    docLineRePast: '建議再交給老師的日子（{date}）已經過了，改好就先再交給老師',
    docLineWait: '已交給老師，老師約 {n} 天內回',
    docLineFinal: '已定稿',
    exitTeacher: '找你的老師幫你排先後（不用錢）',
    exitTutor: '要一對一，在這裡買時數',
    view: {   // 2026-11-28 首頁時程條的標題字（prep_view.js 讀 PREP.WORDS.view；鍵名照它的 PV_WORDS）
      title: '我的準備時程', stageOf: '第 {n} 段／共 8 段', nowStage: '現在這一段', nextStage: '下一段', things: '接下來',
      urgent: '最急的截止', goal: '要趕上的日子', allStages: '看全部八段', tentative: '（日子以 116 簡章正式公告為準）', doneMark: '做完了', behindMark: '過了建議日',
      nextOne: '接下來', thisStage: '這一段',   // 2026-11-28 第三輪（brief2）：prep_view.js 在讀、字表原本沒有的兩個鍵
      look: '看'   // 第三輪：在等那一行與 allWaiting 那一件的〔看〕
    },
    waitingLabel: '在等',                                  // 第三輪（brief2 新字）
    systemChecking: '系統整理中',                          // 第三輪（brief2 新字）
    waitingTeacher: '在等：「{doc}」，老師約 {n} 天內回',   // view.waiting 每一行（〔看〕另由 WORDS.view.look）
    waitingSystem: '在等：「{doc}」，系統整理中',
    todo: {
      inventory: '盤點學習歷程',
      inventoryGate: '盤點好才能開始寫',
      inventoryFiles: '從你放的檔案挑好要用的，按〔盤點好了〕',
      inventoryQuick: '先按〔盤點好了〕，手上沒有檔案也可以',
      groups: '看學群',
      scoreLater: '成績還沒出來？可以先填模考或預估分數，看落點',   // 2026-11-29 第二十三版：原「學測成績出來後，填成績看落點」叫人等成績，跟 11-24 新手走查 P1 第 7 條修法相反；改同一說法（v22 這一項其實畫不出來：選志願段做完＝有志願，stageItems('wish') 走不到）
      mockHint: '成績還沒出來？可以先填模考或預估分數',           // 2026-11-29 第二十三版：沒成績的學生〔去挑志願〕底下那一行小字；字照 06 新手零素材走查 v0.2 第 238 行定稿（舊首頁第 2 步卡那句，時程條取代舊卡時連帶掉了）
      pickWish: '去挑志願，存成志願',
      guide: '看各系要交什麼',
      guideDept: '看{dept}要交什麼',
      write: '寫「{doc}」',
      answer: '回答「{doc}」的幾個小問題',
      firstPara: '寫第一段',
      save: '按〔儲存〕',
      open: '打開「{doc}」',
      give: '按〔交給老師〕',
      waitReply: '等老師的話（約 {n} 天）',
      returned: '老師退回了「{doc}」，看老師的話再改',
      giveAgain: '改好按〔再交給老師〕',
      giveAgainDoc: '改好「{doc}」，按〔再交給老師〕',
      waiting: '等老師的話：「{doc}」（老師約 {n} 天內回）',
      upload: '到「我要交的」下載，上傳到甄選會的系統',
      noDocs: '老師還沒幫你開好要寫的稿，請聯絡育才仕。',
      pickWishNew: '去挑志願',                                   // 第三輪：沒選志願的新學生第一件（填成績看落點，#/score）
      importWish: '已經在落點通選好了？匯入志願',               // 第三輪（brief2 新字）
      feedback: '看老師的話',                                    // 第三輪（brief2 新字）
      feedbackDoc: '看老師的話：「{doc}」',                      // 第三輪：老師的話出來了那一件
      allWaiting: '現在沒有要你做的，等老師的話（約 {n} 天）',  // 第三輪（brief2 新字）
      allWaitingSystem: '現在沒有要你做的，系統整理中'          // 11-29 教育長定：全部在等都屬系統類時
    }
  };
  // ==WORDS-END==

  // ── 稿的狀態分組（後端狀態值；不是數字、不是畫面字）──
  var TYPE_OF = { N_diverseSummary: 'N', O_reflection: 'O', P_motivation: 'P', Q_futurePlan: 'Q', X_extraWriting: 'X' };
  var UNSTARTED = ['warmup', 'interviewing', 'submission_pending'];   // 還在問答、學生動得了，還沒寫成稿
  // 第三輪（brief2 規則一）：學生現在動得了的／在等的
  var ACTIONABLE = ['warmup', 'interviewing', 'submission_pending', 'draft_open', 'feedback_published'];
  var WAITING = ['self_check_pending', 'review_pending', 'assignment_pending', 'feedback_pending'];
  function canAct(d) { return !!d && ACTIONABLE.indexOf(d.state) >= 0; }
  function isWaiting(d) { return !!d && WAITING.indexOf(d.state) >= 0; }

  // ── 日期 ──
  function ymd(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s == null ? '' : s)); return m ? m.slice(1).map(Number) : null; }   // [年, 月, 日]
  function dayNo(s) { var p = ymd(s); return p ? Date.UTC(p[0], p[1] - 1, p[2]) / 86400000 : null; }
  function iso(n) { var d = new Date(n * 86400000); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); }
  function addDays(s, k) { var n = dayNo(s); return n === null ? null : iso(n + k); }
  function diff(a, b) { var x = dayNo(a), y = dayNo(b); return x === null || y === null ? null : x - y; }   // a 減 b 幾天
  function fill(t, o) { return String(t).replace(/\{(\w+)\}/g, function (_, k) { return o && o[k] != null ? String(o[k]) : ''; }); }
  function dateText(s, today) {
    var p = ymd(s), t = ymd(today); if (!p) return '';
    return fill(t && t[0] !== p[0] ? WORDS.dateY : WORDS.date, { y: p[0], m: p[1], d: p[2] });
  }

  // ── 讀輸入 ──
  function arr(x) { return Array.isArray(x) ? x : []; }
  function journeyOf(home) { return (home && home.journey && typeof home.journey === 'object') ? home.journey : {}; }
  function deptLabel(o) { return ((o.schoolName || '') + ' ' + (o.name || '')).trim(); }
  function hasWishlistOf(home, sch) {
    var ws = journeyOf(home).wishlistSummary;
    return !!(ws && +ws.total > 0) || arr(sch && sch.depts).length > 0;
  }
  // 志願裡每一系的上傳截止，日期早的在前（同 deadline.js dlUploads 的排法）
  function deadlinesOf(sch, today) {
    var sameDay = !!(sch && sch.today && String(sch.today).slice(0, 10) === today);
    return arr(sch && sch.events).filter(function (e) { return e && e.kind === 'uploadDeadline' && ymd(e.date); })
      .map(function (e) {
        var d = String(e.date).slice(0, 10);
        return { deptCode: e.deptCode == null ? null : String(e.deptCode), deptName: deptLabel(e), rank: e.rank == null ? null : e.rank, date: d,
          daysLeft: sameDay && typeof e.daysLeft === 'number' ? e.daysLeft : diff(d, today) };
      })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.rank || 0) - (b.rank || 0); });
  }
  function generalDate(sch, ref, use) {
    var key = TABLE.generalKeys[ref], g = arr(sch && sch.general).find(function (x) { return x && x.key === key; });
    if (!g) return null;
    var d = use === 'to' ? (g.dateTo || g.dateFrom) : (g.dateFrom || g.dateTo);
    return ymd(d) ? String(d).slice(0, 10) : null;
  }
  function docType(d) { return TYPE_OF[d && d.nopqType] || ''; }
  function docsToWrite(home) {   // 這位學生要寫的稿：沒有系的（N、O），或那一系還在志願裡
    return arr(home && home.docs).filter(function (d) { return d && docType(d) && (d.deptCode == null || d.inWishlist !== false); });
  }
  function isReturned(d) { return !!d && d.state === 'draft_open' && d.lastReviewDecision === 'return'; }
  function submittedOnce(d) { return !!d && (d.state === 'review_pending' || d.state === 'finalized' || d.lastReviewDecision != null); }
  function docTitle(d) {
    var t = docType(d), n = t === 'X' ? ((d.itemCode || '') + ' ' + (d.itemLabel || WORDS.docName.X)).trim() : WORDS.docName[t];
    return n + (d.deptName ? '｜' + d.deptName : '');
  }
  function docHref(d) { return d && d.caseDocId ? '#/doc/' + d.caseDocId : '#/write'; }

  // ── 八段做完沒（判定與理由寫在 CHANGES.md）──
  function doneMap(home, sch) {
    var j = journeyOf(home), docs = docsToWrite(home);
    var no = docs.filter(function (d) { var t = docType(d); return t === 'N' || t === 'O'; });
    var pq = docs.filter(function (d) { var t = docType(d); return t === 'P' || t === 'Q'; });
    var m = {};
    m.inventory = !!j.scan;                                                          // 按過〔盤點好了〕（StartScan）
    m.shared = no.length > 0 && no.every(submittedOnce);                             // 2026-11-28 流程同事定：N、O 每一篇都交給老師過至少一次（同第 5 段判 P、Q）；走到寫稿只是開始寫
    m.wish = hasWishlistOf(home, sch);
    m.guide = (+j.step || 0) >= TABLE.journeyStepGuideSeen;
    m.pq = pq.length > 0 && pq.every(submittedOnce);
    m.review = m.pq && docs.length > 0 && docs.every(function (d) { return d.state === 'finalized'; });   // 分不出「老師看過、還沒按定稿」，等於全部定稿才打勾
    m.final = m.review;
    m.upload = false;                                                                // 第一版不打勾（規格第五之二節）
    return m;
  }

  function stageDue(st, sch, first) {
    var a = st.anchor || {};
    if (a.type === 'official') {
      var o = TABLE.official[a.ref];
      return o && ymd(o.date) ? { date: o.date, dateKind: 'official', dateSource: 'table', tentative: !!o.check } : { date: null, dateKind: 'none', dateSource: null, tentative: false };
    }
    if (a.type === 'general') {
      var g = generalDate(sch, a.ref, a.use);
      return g ? { date: g, dateKind: 'official', dateSource: 'backend', tentative: false } : { date: null, dateKind: 'none', dateSource: null, tentative: false };
    }
    if (a.type === 'first' && first) {
      var k = arr(a.before).reduce(function (s, x) { return s + (+TABLE.days[x] || 0); }, 0);
      return { date: addDays(first.date, -k), dateKind: 'computed', dateSource: 'firstDeadline', tentative: false };
    }
    return { date: null, dateKind: 'none', dateSource: null, tentative: false };
  }
  function dueText(date, n, today) {
    if (!date || n === null) return '';
    var dt = dateText(date, today);
    return n > 0 ? fill(WORDS.dueLeft, { date: dt, n: n }) : n === 0 ? fill(WORDS.dueToday, { date: dt }) : fill(WORDS.duePast, { date: dt });
  }

  // ── 接下來的事 ──
  function item(key, text, href, doc, stageNo) { return { key: key, text: text, href: href || null, docId: doc && doc.caseDocId ? doc.caseDocId : null, stage: stageNo }; }
  // 第三輪（brief2）：每一篇最多一件，不拆小步驟（「不重複同一篇」）；在等的稿不當任何一件
  function docStep(d, stageNo) {
    var t = docTitle(d), h = docHref(d);
    if (isReturned(d)) return item('returned', fill(WORDS.todo.returned, { doc: t }), h, d, stageNo);
    if (d.state === 'feedback_published') return item('feedback', fill(WORDS.todo.feedbackDoc, { doc: t }), h, d, stageNo);
    if (UNSTARTED.indexOf(d.state) >= 0) return item('answer', fill(WORDS.todo.answer, { doc: t }), h, d, stageNo);
    if (d.state === 'draft_open') return item(submittedOnce(d) ? 'giveAgain' : 'open', submittedOnce(d) ? fill(WORDS.todo.giveAgainDoc, { doc: t }) : fill(WORDS.todo.open, { doc: t }), h, d, stageNo);
    return null;
  }
  function stageItems(key, ctx, isCurrent) {
    var st = ctx.byKey[key], no = st.no, docs = ctx.docs, out = [];
    var of = function (types) { return docs.filter(function (d) { return types.indexOf(docType(d)) >= 0; }); };
    if (key === 'inventory') out.push(item('inventory', ctx.hasFiles ? WORDS.todo.inventoryFiles : WORDS.todo.inventory, '#/mine', null, no));
    else if (key === 'wish') {
      if (ctx.hasScores) out.push(item('pickWish', WORDS.todo.pickWish, '#/score', null, no));
      else { out.push(item('groups', WORDS.todo.groups, '#/score', null, no)); out.push(item('scoreLater', WORDS.todo.scoreLater, '#/score', null, no)); }
    } else if (key === 'guide') out.push(item('guide', ctx.first ? fill(WORDS.todo.guideDept, { dept: ctx.first.deptName }) : WORDS.todo.guide, '#/need', null, no));
    else if (key === 'shared' || key === 'pq') {
      var all = of(key === 'shared' ? ['N', 'O'] : ['P', 'Q']);
      var list = all.filter(function (d) { return !submittedOnce(d) && canAct(d); });
      if (!all.length) { if (isCurrent) out.push(item('noDocs', WORDS.todo.noDocs, null, null, no)); }
      else list.forEach(function (d, i) {
        out.push(isCurrent && i === 0 ? docStep(d, no) : item('write', fill(WORDS.todo.write, { doc: docTitle(d) }), docHref(d), d, no));
      });
    } else if (key === 'review') {
      docs.filter(function (d) { return d.state === 'draft_open' && !isReturned(d) && submittedOnce(d); }).forEach(function (d) { out.push(docStep(d, no)); });
    } else if (key === 'upload') out.push(item('upload', WORDS.todo.upload, '#/deliver', null, no));
    return out.filter(Boolean);
  }
  function tightItems(ctx) {   // 時間緊（規則一第 3 條）：寫稿頁要先盤點，還沒盤點的先盤點 → 動得了、還沒交給老師的稿，照那一系的截止日、N、O、P、Q、X 的順序
    var out = [], docs = ctx.docs, first = ctx.first, dl = ctx.deadlines;
    if (!ctx.done.inventory) out.push(item('inventory', WORDS.todo.inventoryQuick, '#/mine', null, ctx.byKey.inventory.no));
    var dueOf = function (d) { var e = d.deptCode != null ? dl.find(function (x) { return x.deptCode === String(d.deptCode) && x.daysLeft !== null && x.daysLeft >= 0; }) : null; return e ? e.date : first ? first.date : '9999-12-31'; };
    var ord = ['N', 'O', 'P', 'Q', 'X'];
    var todo = docs.filter(function (d) { return canAct(d) && !isReturned(d); })
      .sort(function (a, b) { var x = dueOf(a), y = dueOf(b); return x < y ? -1 : x > y ? 1 : ord.indexOf(docType(a)) - ord.indexOf(docType(b)); });
    todo.forEach(function (d) {
      var t = docType(d), no = (t === 'N' || t === 'O') ? ctx.byKey.shared.no : ctx.byKey.pq.no;
      out.push(d.state === 'feedback_published' || submittedOnce(d) ? docStep(d, no) : item('write', fill(WORDS.todo.write, { doc: docTitle(d) }), docHref(d), d, no));
    });
    return out.filter(Boolean);
  }
  function waitingOf(docs, sysOn, track) {   // view.waiting：在等的每一篇一筆；未傳 sysOn 時維持舊分法
    return docs.filter(isWaiting).map(function (d) {
      var sys = sysOn === true ? (d.state === 'self_check_pending' || (d.state === 'feedback_pending' && track === 'bigClass')) : sysOn === false ? false : d.state === 'self_check_pending', t = docTitle(d);
      return { docId: d.caseDocId || null, nopqType: d.nopqType, name: t, text: sys ? fill(WORDS.waitingSystem, { doc: t }) : fill(WORDS.waitingTeacher, { doc: t, n: TABLE.days.teacherReply }),
        href: docHref(d), kind: sys ? 'system' : 'teacher' };
    });
  }
  function stageHref(key, hasWish) {   // stages[].href（brief2 規則五；路由對照 core.js 的路由表）
    return { inventory: '#/mine', shared: '#/write', wish: hasWish ? '#/wish' : '#/score', guide: '#/need', pq: '#/write', review: '#/deliver', final: '#/deliver', upload: '#/deliver' }[key] || '';
  }

  // ── 主函式 ──
  function view(input) {
    var inp = input || {}, home = inp.home || null, sch = inp.schedule || null;
    var today = ymd(inp.today) ? String(inp.today).slice(0, 10) : (sch && ymd(sch.today) ? String(sch.today).slice(0, 10) : null);
    if (!today) return { ok: false, reason: 'noToday' };   // 沒有今天就不算（同 sched.js：沒回 today 整張卡不畫）
    var j = journeyOf(home), docs = docsToWrite(home), hasWish = hasWishlistOf(home, sch);
    var deadlines = deadlinesOf(sch, today);
    var upcoming = deadlines.filter(function (e) { return e.daysLeft !== null && e.daysLeft >= 0; });
    var first = upcoming[0] || null, allPassed = deadlines.length > 0 && upcoming.length === 0;
    var done = doneMap(home, sch);
    var byKey = {};
    var stages = TABLE.stages.map(function (st) {
      var due = stageDue(st, sch, first), n = due.date ? diff(due.date, today) : null;
      var s = { no: st.no, key: st.key, name: WORDS.stage[st.key], sub: WORDS.stageSub[st.key], done: !!done[st.key], reminderOnly: !!st.reminderOnly, free: !!st.free,
        isCurrent: false, behind: false, dueDate: due.date, dueText: '', daysLeft: n, dateKind: due.dateKind, dateSource: due.dateSource, tentative: due.tentative };
      s.behind = !s.done && !s.reminderOnly && n !== null && n < 0;
      s.dueText = dueText(due.date, n, today);
      byKey[st.key] = s; return s;
    });
    // 順序：段號已照建議完成日排，直接挑第一個還沒做完的；日期缺資料也不改順序
    var cur = stages.find(function (s) { return !s.done; }) || stages[stages.length - 1];
    cur.isCurrent = true;
    var ci = stages.indexOf(cur), nxt = stages.slice(ci + 1).find(function (s) { return !s.done; }) || null;
    var behindCount = stages.filter(function (s) { return s.behind; }).length;
    var reasons = [];
    if (behindCount >= TABLE.tight.behindStages) reasons.push({ key: 'behind', n: behindCount, text: fill(WORDS.tightBehind, { n: behindCount }) });
    if (first && first.daysLeft < TABLE.tight.firstDeadlineWithin) reasons.push({ key: 'soon', n: first.daysLeft, text: fill(WORDS.tightSoon, { n: first.daysLeft }) });
    var tight = reasons.length > 0;
    var ctx = { byKey: byKey, docs: docs, first: first, deadlines: deadlines, done: done, hasFiles: (+j.materialsCount || 0) > 0 || !!(home && home.inventorySummary && +home.inventorySummary.entryCount > 0),
      hasScores: !!j.scores };
    // 接下來（brief2 規則一～三）：被退回 → 老師的話出來了 → 沒選志願的新學生三件／時間緊時最急又動得了的／照段挑動得了的；同一篇只出現一次；在等的稿不進來
    var things = [];
    docs.filter(isReturned).forEach(function (d) { things.push(docStep(d, byKey.review.no)); });
    docs.filter(function (d) { return d.state === 'feedback_published'; }).forEach(function (d) { var t = docType(d); things.push(docStep(d, (t === 'N' || t === 'O') ? byKey.shared.no : byKey.pq.no)); });
    if (!hasWish) {
      if (!done.inventory) things.push(item('inventory', ctx.hasFiles ? WORDS.todo.inventoryFiles : WORDS.todo.inventory, '#/mine', null, byKey.inventory.no));
      var pick = item('pickWish', WORDS.todo.pickWishNew, '#/score', null, byKey.wish.no);
      if (!ctx.hasScores) pick.sub = WORDS.todo.mockHint;   // 2026-11-29 第二十三版：沒成績時告訴他可以先填模考或預估分數（prep_view 已會畫 sub：第一件在收合區、其餘在展開的「接下來」）
      things.push(pick);
      things.push(item('importWish', WORDS.todo.importWish, '#/import', null, byKey.wish.no));
      if (done.inventory) stages.slice(ci).filter(function (s) { return !s.done && !s.reminderOnly && s.key !== 'wish' && s.key !== 'guide'; }).forEach(function (s) { things = things.concat(stageItems(s.key, ctx, s === cur)); });
    } else if (tight) things = things.concat(tightItems(ctx));
    // 最後的提醒（第 8 段）只在它是現在或下一段時才列
    else stages.slice(ci).filter(function (s) { return !s.done && (!s.reminderOnly || s === cur || s === nxt); }).forEach(function (s) { things = things.concat(stageItems(s.key, ctx, s === cur)); });
    var seen = {}, seenDoc = {}, nextThings = [];
    things.forEach(function (x) {
      if (!x) return;
      var k = x.key + '|' + (x.docId || '') + '|' + x.text;
      if (seen[k] || (x.docId && seenDoc[x.docId]) || nextThings.length >= TABLE.nextCount) return;
      seen[k] = 1; if (x.docId) seenDoc[x.docId] = 1; nextThings.push(x);
    });
    if (tight && !done.inventory && docs.some(function (d) { var t = docType(d); return (t === 'N' || t === 'O') && d.state === 'warmup'; })) {
      nextThings.forEach(function (x) { if (x.key === 'inventory') x.sub = WORDS.todo.inventoryGate; });
    }
    var waiting = waitingOf(docs, inp.sysOn, inp.track);
    var allWaiting = false;
    if (!nextThings.length && waiting.length) {   // 什麼都在等：第一件是 allWaiting，〔看〕連到 N、O、P、Q、X 順序裡在等的第一篇（同類照 me_home.docs）
      allWaiting = true;
      var typeOrder = ['N', 'O', 'P', 'Q', 'X'];
      var w0 = waiting.map(function (w, i) { return { waiting: w, i: i, type: docType({ nopqType: w.nopqType }) }; }).sort(function (a, b) {
        var x = typeOrder.indexOf(a.type), y = typeOrder.indexOf(b.type); x = x < 0 ? typeOrder.length : x; y = y < 0 ? typeOrder.length : y;
        return x - y || a.i - b.i;
      })[0].waiting;
      nextThings.push({ key: 'allWaiting', text: inp.sysOn === true && waiting.every(function (w) { return w.kind === 'system'; }) ? WORDS.todo.allWaitingSystem : fill(WORDS.todo.allWaiting, { n: TABLE.days.teacherReply }), href: w0.href, docId: w0.docId, stage: cur.no });
    } else if (!nextThings.length && tight) nextThings.push(item('upload', WORDS.todo.upload, '#/deliver', null, byKey.upload.no));
    stages.forEach(function (s) { s.href = stageHref(s.key, hasWish); });
    var urgent = first ? { deptCode: first.deptCode, deptName: first.deptName, date: first.date, dateText: dateText(first.date, today), daysLeft: first.daysLeft,
      text: first.daysLeft === 0 ? WORDS.urgentToday : fill(WORDS.urgentLeft, { n: first.daysLeft }) } : null;
    var goal;
    if (first) goal = { kind: 'dept', items: [{ key: 'firstDeadline', label: first.deptName, date: first.date, dateText: dateText(first.date, today), daysLeft: first.daysLeft }] };
    else {
      var gi = [];
      var rg = generalDate(sch, 'register', 'to'), s1 = generalDate(sch, 'stage1', 'from');
      if (rg) gi.push({ key: 'register', label: WORDS.goalRegister, date: rg, dateText: dateText(rg, today), daysLeft: diff(rg, today) });
      if (s1) gi.push({ key: 'stage1', label: WORDS.goalStage1, date: s1, dateText: dateText(s1, today), daysLeft: diff(s1, today) });
      gi = gi.filter(function (x) { return x.daysLeft >= 0; });   // 已經過了的官方日期不當終點
      goal = gi.length ? { kind: 'official', items: gi } : { kind: 'none', items: [] };
    }
    var note = !hasWish ? WORDS.noWish : allPassed ? WORDS.allPassed : !first ? WORDS.noDeadlineData : '';
    var pub = function (s) { return s ? { no: s.no, key: s.key, name: s.name, dueDate: s.dueDate, dueText: s.dueText, daysLeft: s.daysLeft, dateKind: s.dateKind, tentative: s.tentative, href: s.href } : null; };   // 第三輪加 tentative、href（prep_view.js 讀 next.tentative）
    return {
      ok: true, today: today, hasWishlist: hasWish, noWishHint: hasWish ? '' : WORDS.noWish, note: note,
      stages: stages, currentStage: cur.no, current: pub(cur), next: pub(nxt),
      nextThings: nextThings, waiting: waiting, urgent: urgent, deadlines: upcoming.map(function (e) { return { deptCode: e.deptCode, deptName: e.deptName, date: e.date, dateText: dateText(e.date, today), daysLeft: e.daysLeft }; }),
      allDeadlinesPassed: allPassed, goal: goal, behindCount: behindCount,
      tight: tight, tightReasons: reasons, tightText: tight ? (allWaiting ? WORDS.tightWaiting : WORDS.tight) : '',
      exits: tight ? [{ key: 'teacher', text: WORDS.exitTeacher, href: null }, { key: 'tutor', text: WORDS.exitTutor, href: '#/shop' }] : [],
      teacherReplyText: fill(WORDS.teacherReply, { n: TABLE.days.teacherReply })
    };
  }

  // 每一篇那一小行：這一篇建議在哪天前交給老師
  function docLine(input, doc) {
    var inp = input || {}, sch = inp.schedule || null, home = inp.home || null, d = doc || {};
    var today = ymd(inp.today) ? String(inp.today).slice(0, 10) : (sch && ymd(sch.today) ? String(sch.today).slice(0, 10) : null);
    var none = function (reason) { return { kind: 'none', reason: reason, date: null, dateText: '', daysLeft: null, dateKind: 'none', text: '' }; };
    var t = docType(d);
    if (!t) return none('notDoc');
    if (d.state === 'finalized') return { kind: 'finalized', reason: '', date: null, dateText: '', daysLeft: null, dateKind: 'none', text: WORDS.docLineFinal };
    if (d.state === 'review_pending') return { kind: 'waiting', reason: '', date: null, dateText: '', daysLeft: null, dateKind: 'none', text: fill(WORDS.docLineWait, { n: TABLE.days.teacherReply }) };
    if (d.state === 'self_check_pending') return none('checking');   // 系統整理中：不一定已到老師那邊，不寫
    if (!today) return none('noToday');
    if (d.deptCode != null && d.inWishlist === false) return none('notInWishlist');
    if (!hasWishlistOf(home, sch)) return none('noWishlist');
    var dl = deadlinesOf(sch, today), up = dl.filter(function (e) { return e.daysLeft !== null && e.daysLeft >= 0; });
    if (!dl.length) return none('noDeadline');
    if (!up.length) return none('allPassed');
    var base = up[0];
    if (TABLE.pqUseOwnDeadline && (t === 'P' || t === 'Q') && d.deptCode != null) {
      var own = up.find(function (e) { return e.deptCode === String(d.deptCode); });
      if (own) base = own; else return none('noDeptDeadline');   // 開關開著、這一系沒有還沒過的截止日：不寫
    }
    var re = isReturned(d);
    var k = re ? (TABLE.days.finalBefore + TABLE.days.teacherReply) : TABLE.days.submitFirstBefore;
    var date = addDays(base.date, -k), n = diff(date, today), dt = dateText(date, today);
    var text = re ? (n > 0 ? fill(WORDS.docLineRe, { date: dt, n: n }) : n === 0 ? fill(WORDS.docLineReToday, { date: dt }) : fill(WORDS.docLineRePast, { date: dt }))
      : (n > 0 ? fill(WORDS.docLine, { date: dt, n: n }) : n === 0 ? fill(WORDS.docLineToday, { date: dt }) : fill(WORDS.docLinePast, { date: dt }));
    return { kind: re ? 'resubmit' : 'submit', reason: '', date: date, dateText: dt, daysLeft: n, dateKind: 'computed', basedOn: { deptCode: base.deptCode, deptName: base.deptName, date: base.date }, text: text };
  }

  var PREP = { TABLE: TABLE, WORDS: WORDS, view: view, docLine: docLine, _: { ymd: ymd, diff: diff, addDays: addDays, dateText: dateText, doneMap: doneMap, deadlinesOf: deadlinesOf } };
  root.PREP = PREP;
  if (typeof module !== 'undefined' && module && module.exports) module.exports = PREP;
})(typeof window !== 'undefined' ? window : globalThis);
