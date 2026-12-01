'use strict';

(function () {
  const { api, badge, esc, fmtDate, notice, clearNotice, renderShell, t } = App;
  renderShell('verify', t('verifyTitle'), t('verifySub'));

  const form = document.getElementById('verifyForm');
  const busy = document.getElementById('verifyBusy');
  const vNotice = document.getElementById('verifyNotice');
  const report = document.getElementById('report');

  function check(label, value, passText, failText, skipText) {
    const state = value === null || value === undefined ? 'skip' : (value ? 'pass' : 'fail');
    const icon = { pass: '✓', fail: '✕', skip: '–' }[state];
    const text = { pass: passText, fail: failText, skip: skipText }[state];
    return `<li class="${state}"><span class="icon">${icon}</span><div><strong>${esc(label)}</strong><small>${esc(text)}</small></div></li>`;
  }

  function render(r) {
    const ok = r.verdict === 'VALID';
    const v = document.getElementById('verdict');
    v.className = `verdict ${r.verdict}`;
    v.innerHTML = `
      <div class="ring">${ok ? '✓' : '✕'}</div>
      <div>
        <div class="big">${esc(t(ok ? 'valid' : 'invalid'))}</div>
        <div><strong>${esc(r.licenseId)}</strong> &nbsp; ${badge(r.license.status)}</div>
        <div class="small" style="opacity:.9">${esc(t('verifiedBy', { org: r.verifiedBy }))}${fmtDate(r.checkedAt)}</div>
      </div>`;

    const c = r.checks;
    document.getElementById('checks').innerHTML = [
      check(t('cHash'), c.hashMatch, t('cHashPass'), r.document && !r.document.hasDocument ? t('cHashNoDoc') : t('cHashFail'), t('cHashSkip')),
      check(t('cStatus'), c.statusValid, t('cStatusPass'), t('cStatusFail', { status: t('s' + r.license.status) }), ''),
      check(t('cLast'), c.lastTxBySCFHS, t('cLastPass'), t('cLastFail'), ''),
      check(t('cTx'), c.txIdOnLedger, t('cTxPass', { event: r.txCheck && r.txCheck.event }), t('cTxFail'), t('cTxSkip')),
    ].join('');

    document.getElementById('licTable').innerHTML = `
      <tr><th>${esc(t('kPractitionerHash'))}</th><td><code>${esc(r.license.practitionerHash)}</code><div class="muted small">${esc(t('privateOnly'))}</div></td></tr>
      <tr><th>${esc(t('kSpecialty'))}</th><td>${esc(r.license.specialty)}</td></tr>
      <tr><th>${esc(t('kDates'))}</th><td>${esc(r.license.issueDate)} → ${esc(r.license.expiryDate)}</td></tr>
      <tr><th>${esc(t('issuer'))}</th><td><strong>${esc(r.issuer)}</strong></td></tr>`;

    const d = r.document;
    document.getElementById('docTable').innerHTML = d ? `
      <tr><th>${esc(t('uploadedFile'))}</th><td>${esc(r.fileName || t('hashManual'))}</td></tr>
      <tr><th>${esc(t('uploadedHash'))}</th><td><code>${esc(d.providedHash)}</code></td></tr>
      <tr><th>${esc(t('ledgerHash'))}</th><td>${d.storedHash ? `<code>${esc(d.storedHash)}</code>` : `<span class="muted">${esc(t('noneRecorded'))}</span>`}</td></tr>
      <tr><th>${esc(t('kCID'))}</th><td>${r.license.docCID ? `<code>${esc(r.license.docCID)}</code>` : '<span class="muted">—</span>'}</td></tr>`
      : `<tr><td class="muted">${esc(t('noFile'))}</td></tr>`;

    const lt = r.lastTransaction;
    document.getElementById('ledgerTable').innerHTML = `
      <tr><th>${esc(t('lastTx'))}</th><td>${lt ? `${esc(t('ev' + lt.event) === 'ev' + lt.event ? lt.event : t('ev' + lt.event))} · ${fmtDate(lt.timestamp)} · ${esc(t('by'))} <strong>${esc(lt.org)}</strong>` : '—'}</td></tr>
      <tr><th>${esc(t('lastTxId'))}</th><td>${lt ? `<code>${esc(lt.txId)}</code>` : '—'}</td></tr>
      <tr><th>${esc(t('versions'))}</th><td>${r.historyLength} · <a href="history.html?id=${encodeURIComponent(r.licenseId)}">${esc(t('fullHistory'))}</a></td></tr>
      ${r.txCheck ? `<tr><th>${esc(t('checkedTx'))}</th><td><code>${esc(r.txCheck.txId)}</code> → ${esc(t(r.txCheck.onLedger ? 'found' : 'notFound'))}</td></tr>` : ''}`;

    document.getElementById('rawReport').textContent = JSON.stringify(r, null, 2);
    report.classList.remove('hidden');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearNotice(vNotice);
    report.classList.add('hidden');
    const fd = new FormData(form);
    const id = String(fd.get('licenseId')).trim();
    const file = fd.get('file');
    const body = new FormData();
    if (file && file.size > 0) body.append('file', file);
    const txId = String(fd.get('txId') || '').trim();
    if (txId) body.append('txId', txId);
    busy.classList.remove('hidden');
    try { render(await api('POST', `/api/licenses/${encodeURIComponent(id)}/verify`, { form: body })); }
    catch (err) { notice(vNotice, 'error', esc(err.message)); }
    finally { busy.classList.add('hidden'); }
  });

  const preset = new URLSearchParams(location.search).get('id');
  if (preset) form.licenseId.value = preset;
})();
