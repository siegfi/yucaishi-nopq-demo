'use strict';
// 2026-11-28 第 ④ 步：登入頁的〔還沒有帳號？註冊〕（S1）與「去信箱按確認信」（S2，含重寄）。
// 依據：_codex_out/20261128-1152_agent_activation-student/brief.md 定論 3、6、7；畫面字照前端施工清單甲版草稿第 3 節 S1、S2。
// 開通碼一律不經過這支：signUp 不帶開通碼，導回網址＝學生頁本身（不帶 #、不帶 ?），也不把碼或 Email 存進瀏覽器。
// 全域名稱一律 su 開頭，避免跟學生頁其他檔撞名。

// 定論 7 那一句（註冊送出後不管結果都顯示）寫在 index.html 的 #signup-sent 裡，畫面固定
const SU_RESENT = '信寄出去了。';
const SU_PW = { len: '密碼要 8 到 72 個字元。', mismatch: '兩次輸入的密碼不一樣。' };   // 註冊頁自己的字（忘記密碼、改密碼仍用 acct.js 的 ACCT_PW）
const SU_UNCONF = '這個 Email 還沒確認。請先去信箱按確認信。';   // 跟 core.js 登入送出那一句逐字相同：登入頁看到這一句才出〔再寄一封確認信〕
// 本機測試用的開關：只有本機平台（LOCAL_SERVER）而且網址帶 ?signup=1 才強制顯示註冊入口；雲端版不看這個參數
const SU_FORCE = typeof LOCAL_SERVER !== 'undefined' && LOCAL_SERVER && /(?:^|[?&])signup=1(?:&|$)/.test(BOOT_URL.search.replace(/^\?/, ''));
let suOn = false, suEmail = '';   // suEmail：剛送出註冊的 Email，只放在這一頁的記憶體裡（S2 顯示與重寄用）

// 認證服務的公開設定：disable_signup 明確是 false 才算開著；true、沒有這個鍵、讀不到都當成關著
function suOpenFrom(d) { return !!d && typeof d === 'object' && d.disable_signup === false; }
const suRedirect = () => location.origin + location.pathname;   // 確認信導回學生頁本身，不帶 #、不帶 ?（不會帶到開通碼）
async function suCheck() {
  if (SU_FORCE) return true;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null, t = setTimeout(() => { if (ctl) ctl.abort(); }, 8000);
  try {
    const r = await fetch(String(SUPABASE_URL).replace(/\/+$/, '') + '/auth/v1/settings', { headers: { apikey: SUPABASE_ANON_KEY }, signal: ctl ? ctl.signal : undefined });
    if (!r.ok) return false;
    return suOpenFrom(await r.json());
  } catch (e) { return false; }   // 本機平台沒有這個端點、斷線：當成讀不到，不顯示註冊入口
  finally { clearTimeout(t); }
}
suCheck().then((on) => { suOn = on; show('l-signup', on); }).catch(() => { suOn = false; });

function suSay(m) { $('su-err').textContent = m || ''; show('su-err', !!m); }
ACT.signupOpen = () => {
  if (!suOn) return;
  $('su-email').value = ($('l-email').value || '').trim(); $('su-pw').value = ''; $('su-pw2').value = '';
  show('l-err', false); suSay(''); $('su-btn').disabled = false; loginPane('signup'); $('su-email').focus();
};
ACT.signupBack = () => { if (suEmail && !$('l-email').value) $('l-email').value = suEmail; loginPane('login'); };
$('signup-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const em = $('su-email').value.trim(), a = $('su-pw').value, b = $('su-pw2').value, btn = $('su-btn');
  suSay('');
  if (!em) { suSay('先填 Email。'); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { suSay('Email 格式不對。'); return; }
  if (a.length < 8 || a.length > 72) { suSay(SU_PW.len); return; }
  if (a !== b) { suSay(SU_PW.mismatch); return; }
  btn.disabled = true;
  let r; try { r = await sb.auth.signUp({ email: em, password: a, options: { emailRedirectTo: suRedirect() } }); } catch (e) { r = { error: { name: 'AuthRetryableFetchError' } }; }
  btn.disabled = false;
  const er = r && r.error;
  if (er && acctNetErr(er)) { suSay(ACCT_NET); return; }   // 斷線
  if (er && (er.code === 'weak_password' || /password should|at least|characters/i.test(String(er.message || '')))) { suSay(SU_PW.len); return; }   // 密碼不合規則
  // 其他不管像成功還是失敗（已經註冊過、註冊關著…），畫面都是同一張（定論 7）
  $('su-pw').value = ''; $('su-pw2').value = '';
  suEmail = em; $('su-to').textContent = em; show('su-rmsg', false); $('su-resend').disabled = false; loginPane('signupSent');
});
async function suResend(email) {   // 重寄確認信；回畫面上那一句：斷線以外都說寄出去了（同定論 7，不透露這個信箱有沒有註冊）
  let r; try { r = await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: suRedirect() } }); } catch (e) { r = { error: { name: 'AuthRetryableFetchError' } }; }
  return r && r.error && acctNetErr(r.error) ? ACCT_NET : SU_RESENT;
}
ACT.signupResend = async (el) => {
  if (!suEmail) return;
  el.disabled = true;
  const m = await suResend(suEmail);
  el.disabled = false; $('su-rmsg').textContent = m; show('su-rmsg', true);
};
// 登入頁：後端回「還沒確認」時，那一句下面出〔再寄一封確認信〕，用登入框裡的 Email 重寄。acct.js 的 loginPane 每次切畫面都叫
function suLoginSync(w) {
  show('l-rmsg', false);
  show('l-resend', w === 'login' && !$('l-err').classList.contains('hidden') && $('l-err').textContent === SU_UNCONF);
}
ACT.signupResendLogin = async (el) => {
  const em = ($('l-email').value || '').trim(), say = (m) => { $('l-rmsg').textContent = m; show('l-rmsg', true); };
  if (!em) { say('先填 Email。'); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { say('Email 格式不對。'); return; }
  el.disabled = true; const m = await suResend(em); el.disabled = false; say(m);
};
// 重設密碼連結失效那一頁的〔回登入〕：給剛註冊、確認信過期的人（resetBoot 的判斷沒改）
ACT.signupToLogin = () => {
  try { history.replaceState(null, '', location.pathname); } catch (e) { /* 留著網址也沒關係 */ }
  showLogin('');
};
