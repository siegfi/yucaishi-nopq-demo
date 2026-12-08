(function (root) {
  'use strict';
  const nx = root.NX = root.NX || {};
  const state = { hosts: new Map(), all: [], quota: null, overlay: null };
  const Q = 'my_original_upload_quota', ALL = 'my_all_original_versions';
  const MB = 1048576;
  const text = (x) => String(x == null ? '' : x);
  const e = (x) => (typeof esc === 'function' ? esc(x) : text(x));
  const stamp = (x) => x ? new Date(x).toLocaleString('zh-TW') : '—';
  const size = (x) => `${(Number(x || 0) / MB).toFixed(1)} MB`;
  const noteCount = (v) => {
    const t = Array.isArray(v.teacherAnnotations) ? v.teacherAnnotations.length : Number(v.teacherAnnotationCount || 0);
    const a = Array.isArray(v.aiAnnotations) ? v.aiAnnotations.length : Number(v.aiAnnotationCount || 0);
    return t || a ? `老師 ${t}、AI ${a}` : '無';
  };
  const active = (v) => !v.deleteRequestedAt;
  async function quota() {
    const r = await call(Q, {}, { quiet: true });
    if (r && r.ok) state.quota = r;
    return r;
  }
  async function versions(scope, deptCode, materialCode) {
    const r = await call('my_original_versions', { p_scope: scope, p_dept_code: deptCode || null, p_material_code: materialCode || null }, { quiet: true });
    return r && r.ok ? r.versions || [] : [];
  }
  function hostKey(scope, deptCode, materialCode) { return [scope, deptCode || '', materialCode || ''].join('|'); }
  function row(v, all) {
    const pending = !active(v), disabled = v.isCurrent ? ' disabled' : '';
    const kind = v.isCurrent ? '正本' : '舊版';
    const title = all ? `${v.scope === 'material' ? (v.materialCode || '素材') : `${v.deptCode || '本系'} NOPQ 全文`}　` : '';
    const actions = pending ? '' : `<div class="ov-actions"><button type="button" class="btn sm" data-act="ovDownload" data-id="${e(v.id)}">下載原檔</button>${/\.docx$/i.test(v.fileName || '') ? `<button type="button" class="btn sm ghost" data-act="ovPdf" data-id="${e(v.id)}">轉成 PDF（只有文字）</button>` : ''}<button type="button" class="btn sm ghost" data-act="ovNotes" data-id="${e(v.id)}">看批改意見</button><button type="button" class="btn sm ghost" data-act="ovDelete" data-id="${e(v.id)}"${disabled}>刪除</button></div>${v.isCurrent ? '<div class="ov-note">要先上傳新版才能刪</div>' : ''}`;
    return `<article class="ov-row" data-ov-id="${e(v.id)}"><div class="ov-meta"><b>${e(title)}第 ${e(v.versionNumber)} 版</b><span>${kind}</span></div><div class="ov-note">${e(v.fileName)}｜${size(v.sizeBytes)}｜${e(stamp(v.uploadedAt))}</div><div class="ov-note">批改意見：${e(noteCount(v))}</div>${pending ? '<div class="ov-status">刪除處理中</div>' : actions}<div class="ov-annotations hidden"></div></article>`;
  }
  function uploadHtml(meta) {
    return `<div class="ov-upload"><label class="btn sm ghost">上傳新版本<input type="file" data-in="ovFile" data-scope="${e(meta.scope)}" data-dept="${e(meta.deptCode || '')}" data-material="${e(meta.materialCode || '')}" data-case-doc-ids="${e((meta.caseDocIds || []).join(','))}" style="display:none"></label></div>`;
  }
  async function drawHost(meta) {
    const key = hostKey(meta.scope, meta.deptCode, meta.materialCode), host = state.hosts.get(key);
    if (!host || !host.isConnected) return;
    host.innerHTML = `<section class="card ov-card"><h3 class="ov-title">${meta.scope === 'material' ? `${e(meta.materialCode)} 原檔版本` : '本系 NOPQ 全文版本'}</h3><div class="muted small">讀取中…</div>${uploadHtml(meta)}</section>`;
    try {
      const list = await versions(meta.scope, meta.deptCode, meta.materialCode);
      if (!host.isConnected) return;
      const shown = list;
      host.innerHTML = `<section class="card ov-card"><h3 class="ov-title">${meta.scope === 'material' ? `${e(meta.materialCode)} 原檔版本` : '本系 NOPQ 全文版本'}</h3><div class="ov-list">${shown.length ? shown.map((v) => row(v, false)).join('') : '<div class="muted small">還沒有上傳原檔版本。</div>'}</div>${uploadHtml(meta)}</section>`;
    } catch (err) {
      if (!host.isConnected) return;
      let missing = false;
      if (err && err.message === 'NET') {
        const keep = lastFailMsg;
        try {
          const probe = await sb.rpc('my_original_versions', { p_scope: meta.scope, p_dept_code: meta.deptCode || null, p_material_code: meta.materialCode || null });
          missing = !!(probe.error && probe.error.code === 'PGRST202');
        } catch (probeErr) { /* 探不到就當一般連線失敗 */ }
        lastFailMsg = keep;
        if (missing) { host.innerHTML = ''; return; }
      }
      const msg = typeof lastFailMsg !== 'undefined' && lastFailMsg ? lastFailMsg : '連線失敗，請檢查網路再試一次。';
      host.innerHTML = `<section class="card ov-card"><h3 class="ov-title">${meta.scope === 'material' ? `${e(meta.materialCode)} 原檔版本` : '本系 NOPQ 全文版本'}</h3><div class="muted small">${e(msg)}</div><button type="button" class="btn sm ghost" data-act="ovRetry" data-scope="${e(meta.scope)}" data-dept="${e(meta.deptCode || '')}" data-material="${e(meta.materialCode || '')}" data-case-doc-ids="${e((meta.caseDocIds || []).join(','))}">再試一次</button>${uploadHtml(meta)}</section>`;
    }
  }
  function mountNopq(meta) {
    if (!meta || !meta.host) return;
    const m = { scope: 'nopq_full', deptCode: meta.deptCode, materialCode: '', caseDocIds: meta.caseDocIds || [] };
    state.hosts.set(hostKey(m.scope, m.deptCode, m.materialCode), meta.host); drawHost(m).catch(() => null);
  }
  function mountMaterial(meta) {
    if (!meta || !meta.host) return;
    const m = { scope: 'material', deptCode: '', materialCode: meta.materialCode, caseDocIds: [] };
    state.hosts.set(hostKey(m.scope, m.deptCode, m.materialCode), meta.host); drawHost(m).catch(() => null);
  }
  async function refreshMineQuotaLine() {
    if (typeof refreshUploadQuota !== 'function') return;
    await refreshUploadQuota().catch(() => null);
    if (typeof renderInvUploadQuota === 'function') renderInvUploadQuota();
  }
  async function refresh() {
    await quota().catch(() => null);
    await refreshMineQuotaLine();
    [...state.hosts.entries()].forEach(([key]) => {
      const [scope, deptCode, materialCode] = key.split('|');
      drawHost({ scope, deptCode, materialCode, caseDocIds: [] }).catch(() => null);
    });
    if (state.overlay) await openAll();
  }
  function closeAll() { if (state.overlay) state.overlay.remove(); state.overlay = null; }
  async function openAll() {
    closeAll();
    const box = document.createElement('div'); box.className = 'ov-overlay'; state.overlay = box;
    box.innerHTML = '<section class="ov-dialog"><div class="ov-dialog-head"><h2>管理版本</h2><button type="button" class="btn sm ghost" data-act="ovClose">關閉</button></div><div class="muted small">讀取中…</div></section>';
    document.body.appendChild(box);
    const [q, r] = await Promise.all([quota().catch(() => null), call(ALL, {}, { quiet: true }).catch(() => null)]);
    if (!box.isConnected) return;
    state.all = r && r.ok ? r.versions || [] : [];
    const listed = state.all.slice().sort((a, b) => Number(b.sizeBytes || 0) - Number(a.sizeBytes || 0));
    box.querySelector('.ov-dialog').innerHTML = `<div class="ov-dialog-head"><h2>管理版本</h2><button type="button" class="btn sm ghost" data-act="ovClose">關閉</button></div><div class="ov-all-list">${listed.length ? listed.map((v) => row(v, true)).join('') : '<div class="muted small">還沒有上傳原檔版本。</div>'}</div>${q && q.ok ? `<div class="ov-note">已用 ${(Number(q.bytes || 0) / MB).toFixed(1)} MB／${Number(q.maxBytes || 0) / MB} MB</div>` : ''}`;
  }
  async function upload(file, meta) {
    const q = await quota().catch(() => null);
    if (!q || !q.ok) { toast('讀不到雲端用量，請稍後再試。', true); return; }
    if (Number(file.size) > Number(q.maxFileBytes)) { toast(UP_ERR.FILE_TOO_LARGE, true); return; }
    if (q.full || Number(q.bytes) + Number(file.size) > Number(q.maxBytes) || Number(q.files) >= Number(q.maxFiles)) { toast('請先刪掉舊版本再傳', true); return; }
    const ext = ((file.name || '').split('.').pop() || '').toLowerCase();
    if (!ext) { toast('檔案名稱沒有副檔名，無法上傳。', true); return; }
    const ss = await sb.auth.getSession(), uid = S.uid || (ss.data && ss.data.session && ss.data.session.user && ss.data.session.user.id);
    if (!uid) { toast('登入已過期，請重新登入。', true); return; }
    const versionId = crypto.randomUUID(), key = `${uid}/original-version/${versionId}/original.${ext}`;
    const contentType = file.type || 'application/octet-stream';
    const put = await sb.storage.from('student-files').upload(key, file, { contentType, upsert: false });
    if (put.error) { toast('檔案傳不上去。', true); return; }
    const r = await call('upload_original_version', {
      p_scope: meta.scope, p_dept_code: meta.deptCode || null, p_material_code: meta.materialCode || null,
      p_case_doc_id: (meta.caseDocIds || []).at(0) || null, p_file_name: file.name, p_mime: contentType,
      p_size: file.size, p_storage_key: key, p_file_asset_id: null
    }, { quiet: true });
    if (!r || !r.ok) { toast('檔案已經放上去了，但沒登記成功。', true); return; }
    await refresh();
    const after = r.quota || state.quota;
    if (after && after.warn && !after.full) { toast('空間快滿了，請刪掉不用的舊版本'); openAll(); }
  }
  async function download(id) {
    const r = await call('my_original_version_download', { p_version_id: id, p_format: 'original' }, { quiet: true });
    if (!r || !r.ok) return;
    const signed = await sb.storage.from(r.bucket).createSignedUrl(r.storageKey, 120);
    if (signed.error || !signed.data || !signed.data.signedUrl) { toast('下載連結沒有建立。', true); return; }
    const a = document.createElement('a'); a.href = signed.data.signedUrl; a.download = r.fileName; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  }
  const xmlText = (s) => text(s).replace(/<w:tab[^>]*\/>/g, '\t').replace(/<w:br[^>]*\/>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  async function docxText(file) {
    const bytes = new Uint8Array(await file.arrayBuffer()), view = new DataView(bytes.buffer);
    let end = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error('ZIP_END');
    let pos = view.getUint32(end + 16, true), found = null, count = view.getUint16(end + 10, true);
    for (let i = 0; i < count && pos + 46 <= bytes.length; i++) {
      if (view.getUint32(pos, true) !== 0x02014b50) break;
      const nameLen = view.getUint16(pos + 28, true), extraLen = view.getUint16(pos + 30, true), commentLen = view.getUint16(pos + 32, true);
      const name = new TextDecoder().decode(bytes.slice(pos + 46, pos + 46 + nameLen));
      if (name === 'word/document.xml') found = { method: view.getUint16(pos + 10, true), length: view.getUint32(pos + 20, true), offset: view.getUint32(pos + 42, true) };
      pos += 46 + nameLen + extraLen + commentLen;
    }
    if (!found || view.getUint32(found.offset, true) !== 0x04034b50) throw new Error('DOC_XML');
    const localName = view.getUint16(found.offset + 26, true), localExtra = view.getUint16(found.offset + 28, true), start = found.offset + 30 + localName + localExtra;
    let data = bytes.slice(start, start + found.length);
    if (found.method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    if (found.method !== 0 && found.method !== 8) throw new Error('DOC_METHOD');
    return [...new TextDecoder().decode(data).matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((m) => xmlText(m[0]).trim()).filter(Boolean).join('\n\n');
  }
  async function pdfText(id) {
    const r = await call('my_original_version_download', { p_version_id: id, p_format: 'original' }, { quiet: true });
    if (!r || !r.ok) return;
    const signed = await sb.storage.from(r.bucket).createSignedUrl(r.storageKey, 120);
    if (signed.error || !signed.data) { toast('下載連結沒有建立。', true); return; }
    const response = await fetch(signed.data.signedUrl), file = new File([await response.blob()], r.fileName, { type: r.mimeType });
    try { nx.print.open({ title: r.fileName, text: await docxText(file) }, { title: r.fileName }); }
    catch (err) { toast('這份 Word 無法抽出文字。', true); }
  }
  async function annotations(el) {
    const rowEl = el.closest('.ov-row'), box = rowEl && rowEl.querySelector('.ov-annotations'); if (!box) return;
    if (!box.classList.contains('hidden')) { box.classList.add('hidden'); return; }
    const r = await call('my_original_version_annotations', { p_version_id: el.dataset.id }, { quiet: true });
    const notes = r && r.ok ? r.annotations || [] : [];
    box.textContent = notes.length ? notes.map((n) => `${n.authorKind === 'teacher' ? '老師' : 'AI'}｜${stamp(n.createdAt)}\n${n.body}`).join('\n\n') : '無';
    box.classList.remove('hidden');
  }
  async function remove(id) {
    let r = await call('delete_original_version', { p_version_id: id, p_confirm: false }, { quiet: true });
    if (!r) return;
    if (r.needsConfirmation) {
      const message = r.confirmMessage || '這版有批改意見，刪了就看不到了，確定嗎？';
      if (!root.confirm(message)) { await refresh(); return; }
      r = await call('delete_original_version', { p_version_id: id, p_confirm: true }, { quiet: true });
    }
    if (r && r.ok) { await refresh(); toast('已提出刪除。'); }
    else if (r && r.ok === false) toast(errText(r), true);
  }
  if (typeof ACT !== 'undefined') {
    ACT.ovOpenAll = () => openAll(); ACT.ovClose = () => closeAll();
    ACT.ovDownload = (el) => download(el.dataset.id); ACT.ovPdf = (el) => pdfText(el.dataset.id);
    ACT.ovNotes = (el) => annotations(el); ACT.ovDelete = (el) => remove(el.dataset.id);
    ACT.ovRetry = (el) => drawHost({ scope: el.dataset.scope, deptCode: el.dataset.dept, materialCode: el.dataset.material, caseDocIds: (el.dataset.caseDocIds || '').split(',').filter(Boolean) }).catch(() => null);
  }
  if (typeof IN !== 'undefined') IN.ovFile = (el) => {
    const file = el.files && el.files[0]; if (!file) return;
    return upload(file, { scope: el.dataset.scope, deptCode: el.dataset.dept, materialCode: el.dataset.material, caseDocIds: (el.dataset.caseDocIds || '').split(',').filter(Boolean) });
  };
  nx.originalVersions = { mountNopq, mountMaterial, openAll, refresh };
})(window);
