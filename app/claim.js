'use strict';
// 2026-11-28 第 ④ 步：按開通連結認領（S3 小字、S4 開通中與結果、S5 已開通再按）與「還沒開通」頁（S6）。
// 後端：profile-db/29q_activation_claim.sql 的 my_claim_student(p_code)（第 85～147 行），一律回 jsonb：{ok:true, studentId, nickname} 或 {ok:false, error}。
// 依據：_codex_out/20261128-1152_agent_activation-student/brief.md 定論 1、2、4、5；畫面字照前端施工清單甲版草稿第 3 節 S3～S6。
// 定論 1：開通碼只在網址 #activate= 後面與這一支的記憶體變數 claimCode 裡；不存 localStorage、sessionStorage、cookie，也不放進註冊的導回網址。
// 全域名稱一律 claim 開頭，畫面元素 id 用 clm- 開頭（write.js 已用 cl- 開頭）。

const CLAIM_HEX = /^[0-9a-f]{64}$/;
const CLAIM_MSG = {
  BUSY: '正在開通…',
  LOGIN_HINT: '登入後，會用這個連結幫你開通。',
  FORMAT: '這個開通連結不完整。請把整條連結複製再開一次，或找給你連結的老師或行政重發一條。',   // 前端擋下，不送後端（送了會被記成一次失敗）
  ALREADY_LINKED: '這個帳號已經開通了。',
  INVALID: '這個開通連結不能用了，可能已經用過、過期，或不完整。請找給你連結的老師或行政重發一條。',   // 2026-11-28 文字同事定稿（原為主線暫定字）：後端故意不分用過／過期／找不到，前端用一句涵蓋
  EMAIL_NOT_CONFIRMED: '你的 Email 還沒確認。請先去信箱按確認信，再按一次開通連結。',
  EMAIL_MISMATCH: '你註冊的 Email 跟名單上登記的不一樣。請找給你連結的老師或行政，確認名單上的 Email。',
  CHECK_UNAVAILABLE: '開通沒有成功，不是你的網路問題。請稍後再試；一直不行，請找給你連結的老師或行政。',   // G 組：其他後端錯誤
  AUTOCONFIRM_SUSPECTED: '開通沒有成功，不是你的網路問題。請稍後再試；一直不行，請找給你連結的老師或行政。',
  CLAIM_FAILED: '開通沒有成功，不是你的網路問題。請稍後再試；一直不行，請找給你連結的老師或行政。',   // 也用在：後端有回應但是 HTTP 錯誤（core.js 丟出的 NET 帶 heard）
  TOO_MANY: '試太多次了，請一小時後再試。',   // G 組：錯太多次被擋
  NOT_ALLOWED: '這個帳號不能開通學生資料。老師請到老師頁登入。',
  NOT_LOGGED_IN: '請先登入。',
};
const claimText = (code) => CLAIM_MSG[code] || CLAIM_MSG.CLAIM_FAILED;   // 沒列到的代碼一律用「現在沒辦法完成開通」那一句，不露內部原因
const claimWelcome = (nick) => `開通好了。歡迎，${nick || ''}。`;

// ── 純函式：從網址的 # 取出開通碼。回 { has: 網址有沒有 activate=, code: 合格才有（小寫）, ok } ──
function claimNorm(raw) {   // 去前後空白、轉小寫；格式不對回 ''
  const c = String(raw == null ? '' : raw).trim().toLowerCase();
  return CLAIM_HEX.test(c) ? c : '';
}
function claimParse(hash) {
  const h = String(hash || '').replace(/^#/, '');
  const part = h.split('&').find((x) => /^activate=/i.test(x));
  if (part == null) return { has: false, code: '', ok: false };
  let v = part.slice(part.indexOf('=') + 1);
  try { v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { /* 解不開就照原字檢查 */ }
  const code = claimNorm(v);
  return { has: true, code, ok: !!code };
}
function claimPasted(text) {   // S6 貼上的：可以是 64 字的碼，也可以是整條開通連結
  const t = String(text == null ? '' : text).trim(), i = t.indexOf('#');
  if (i >= 0 && /activate=/i.test(t.slice(i))) return claimParse(t.slice(i)).code;
  return claimNorm(t);
}

// ── 「已登入、還沒開通」的判斷 ──
// 第一關（同步）：學生的 RPC 回 NOT_STUDENT 才往下問。
function claimUnlinked(fn, data) { return !!data && data.ok === false && data.error === 'NOT_STUDENT'; }
// 第二關（非同步）：問後端 my_account_kind()（G1）。把回應換成 'none'｜'other'｜'unknown'：
// 'none'＝ok 而且 kind 是 none；'other'＝ok 而且 kind 是 teacher、staff、channel；其餘（函式不存在、出錯、形狀不對、甚至回 student）＝'unknown'
const CLAIM_OTHER = new Set(['teacher', 'staff', 'channel']);
function claimKindOf(res) {
  const d = res && !res.error ? res.data : null;
  if (!d || typeof d !== 'object' || d.ok !== true || typeof d.kind !== 'string') return 'unknown';
  return d.kind === 'none' ? 'none' : CLAIM_OTHER.has(d.kind) ? 'other' : 'unknown';
}
// 同一個帳號短時間內只問一次：開機時 me_home、my_plan 會同時回 NOT_STUDENT，兩個共用同一個答案；回登入頁時（claimLoginHint）清掉
let claimKindMemo = null;
const CLAIM_KIND_TTL = 15000;
function claimKindAsk() {
  const uid = S.uid, now = Date.now();
  if (claimKindMemo && claimKindMemo.uid === uid && now - claimKindMemo.at < CLAIM_KIND_TTL) return claimKindMemo;
  const ask = typeof rpcLimited === 'function' ? Promise.resolve().then(() => rpcLimited('my_account_kind', {})) : Promise.resolve(null);   // 直接打，不經 call()：不跳錯誤字、不動首頁快取
  claimKindMemo = { uid, at: now, out: false, p: ask.then(claimKindOf, () => 'unknown') };
  return claimKindMemo;
}
// core.js call() 在 ok:false 時叫。回 true＝這裡處理完了（call 丟出原本的代碼）；回 false＝照 core.js 原本的分支（登出並顯示原句）
async function claimRoute(fn, data) {
  if (!claimUnlinked(fn, data)) return false;   // NOT_TEACHER、NOT_STAFF 等：完全照舊
  if (!S.uid) return true;   // 已經回登入頁了（例如同一輪的另一個呼叫剛把老師登出）：不再畫、不再登出
  const uid = S.uid, m = claimKindAsk(), k = await m.p;
  if (!S.uid || S.uid !== uid) return true;   // 等答案時已經登出或換人
  if (k !== 'other') { claimLanding(); return true; }   // none 或不知道：進「還沒開通」頁（不登出）
  if (m.out) return true;   // 老師、行政、通路：同一個答案只登出一次
  m.out = true; return false;
}

let claimCode = '', claimMsg = '', claimBusy = false;   // claimCode：開通碼（只在記憶體）；claimMsg：下一次畫 S6 或回首頁時要說的一句
function claimTake(p) {   // 收下網址上的碼；格式不對的不收，只留一句話
  if (!p || !p.has) return;
  if (p.ok) { claimCode = p.code; claimMsg = ''; } else { claimCode = ''; claimMsg = CLAIM_MSG.FORMAT; claimHashClear(); }
}
function claimHashClear() {   // 把網址上的 #activate=… 拿掉（不觸發 hashchange）
  if (!/activate=/i.test(location.hash || '')) return;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; }
}
function claimForget() { claimCode = ''; claimMsg = ''; claimHashClear(); }
claimTake(claimParse(BOOT_URL.hash));   // 開機：core.js 在建立 sb 之前記下的網址

function claimLoginHint() {   // acct.js 的 loginPane 每次回登入頁都叫：帶碼時多一行小字＋〔不是我的連結〕；碼格式不對時只說那一句
  claimKindMemo = null;   // 回到登入頁：下一次登入重新問是哪一種帳號
  if (!$('l-claim')) return;
  const t = claimCode ? CLAIM_MSG.LOGIN_HINT : claimMsg;
  $('l-claim-t').textContent = t || ''; show('l-claim-x', !!claimCode); show('l-claim', !!t);
}
ACT.claimDrop = () => { claimForget(); claimLoginHint(); };   // 公用電腦：別人留下的連結，按了把碼丟掉、網址的 # 清掉、小字藏起來
// 一般的登出（首頁、帳號頁、連不上時的〔回登入頁〕）也把碼丟掉：在這裡包一層 core.js 的 ACT.logout，core.js 不用改
const claimLogoutBase = ACT.logout;
ACT.logout = async (...a) => { claimForget(); return claimLogoutBase(...a); };
function claimShow(w, msg) {   // 'run'｜'net'｜'unlinked'
  show('boot', false); show('login', false); show('app', false); show('resetpw', false); show('claim', true);
  show('clm-run', w !== 'unlinked'); show('clm-form', w === 'unlinked');
  if (w !== 'unlinked') {
    const m = $('clm-run-msg');
    if (w === 'run') m.innerHTML = '<span class="spin"></span>' + esc(CLAIM_MSG.BUSY); else m.textContent = msg || ACCT_NET;
    show('clm-run-act', w === 'net');
  }
}
let claimMode = '';
// S6：core.js 的 call() 判斷「還沒開通」時叫（同一次開機 me_home、my_plan 可能各叫一次，畫過就不重畫）
function claimLanding() {
  if (claimMode === 'unlinked' && !$('claim').classList.contains('hidden')) return;
  claimMode = 'unlinked';
  S.home = null; homeCache = null; homeAt = 0; if (typeof stopPoll === 'function') stopPoll();
  claimShow('unlinked');
  $('clm-code').value = ''; $('clm-btn').disabled = false;
  $('clm-err').textContent = claimMsg || ''; show('clm-err', !!claimMsg); claimMsg = '';
}

// 登入之後的入口（main.js 開機、core.js 登入送出都改叫這一支）：有碼先認領，沒碼照舊 enter()
async function claimEnter() {
  if (claimCode) return claimRun();
  await enter();
  if (S.home && claimMsg) { toast(claimMsg, true); claimMsg = ''; }   // 已開通的學生帶了格式不對的連結：首頁上說一句
}
async function claimRun() {
  if (claimBusy) return;
  const code = claimCode;
  if (!CLAIM_HEX.test(code)) { claimCode = ''; return enter(); }
  claimBusy = true; claimMode = 'run'; claimShow('run');
  let r;
  try { r = await call('my_claim_student', { p_code: code }, { quiet: true }); }
  catch (e) {
    const m = e && e.message;
    if (m === 'NET') { claimMode = 'net'; claimShow('net', e.heard ? CLAIM_MSG.CLAIM_FAILED : lastFailMsg || ACCT_NET); return; }   // 2026-11-28 G 組：真的連不上（沒收到後端回應）才用原本那一句；碼照舊留著，按〔再試一次〕   // 不確定有沒有送到：碼留著，按〔再試一次〕
    if (m === 'AUTH') return;   // call 已經回登入頁；碼還在記憶體，重新登入後接著認領
    r = { ok: false, error: 'CLAIM_FAILED' };   // DENIED 等：當成沒辦法完成
  } finally { claimBusy = false; }
  if (r && r.ok === false && r.error === 'NOT_LOGGED_IN') { claimMode = ''; await toLogin(CLAIM_MSG.NOT_LOGGED_IN); return; }   // 碼留著，登入後接著認領
  claimCode = ''; claimHashClear();   // 後端已經給了答案：碼不再留（失敗也清，免得重新整理又送一次、多記一筆失敗）
  claimMode = ''; show('claim', false);
  if (r && (r.ok === true || r.error === 'ALREADY_LINKED')) {   // 定論 4：ALREADY_LINKED 當成功
    homeCache = null; homeAt = 0; claimMsg = ''; claimKindMemo = null;   // 帳號種類變了（none → student），舊答案作廢
    await enter();
    if (S.home) toast(r.ok === true ? claimWelcome(r.nickname || S.home.nickname) : CLAIM_MSG.ALREADY_LINKED);
    return;
  }
  claimMsg = claimText(r && r.error);   // 失敗：重讀一次首頁資料，還沒開通的落在 S6 並顯示這一句；已經是學生的（例如 TOO_MANY）回首頁並跳出這一句
  await enter();
  if (S.home && claimMsg) { toast(claimMsg, true); claimMsg = ''; }
}
ACT.claimRetry = () => claimRun();
ACT.claimLogout = async () => { claimMode = ''; await ACT.logout(); };   // 公用電腦：登出時碼一起忘掉（上面包過的 ACT.logout），下一個登入的人用不到
$('clm-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const c = claimPasted($('clm-code').value);
  if (!c) { $('clm-err').textContent = CLAIM_MSG.FORMAT; show('clm-err', true); return; }   // 格式不對不送
  $('clm-code').value = ''; show('clm-err', false); claimCode = c; claimMsg = '';
  await claimRun();
});
// 頁面開著時又按了一次開通連結（只換 # 不重新載入）：有登入就直接認領，沒登入就讓登入頁多那一行小字
window.addEventListener('hashchange', () => {
  const p = claimParse(location.hash); if (!p.has) return;
  claimTake(p);
  sb.auth.getSession().then(({ data }) => {
    if (data && data.session) claimEnter(); else claimLoginHint();
  }).catch(() => claimLoginHint());
});
