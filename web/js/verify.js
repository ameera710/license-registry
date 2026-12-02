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
    v.className = `verdict ${ok ? 'VALID' : 'INVALID'}`;
    v.innerHTML = `
      <div class="ring">${ok ? '✓' : '✕'}</div>
      <div>
        <div class="big">${esc(t(ok ? 'valid' : 'invalid'))}</div>
        <div><strong>${esc(r.licenseId)}</strong> &nbsp; ${badge(r.license.status)}</div>
        <div class="small">${esc(t('licenseCheckCompleted'))}</div>
      </div>`;

    const c = r.checks;
    // Do not report the document as verified when no document was uploaded.
    const hashState = c.hashMatch == null ? 'skip' : (c.hashMatch ? 'pass' : 'fail');
    const checkItems = [
      ['statusValid', !!c.statusValid, 'licenseStatusChecked', c.statusValid ? 'licenseActive' : 'licenseInactive'],
      ['issuerVerified', !!c.lastTxBySCFHS, 'issuerChecked', c.lastTxBySCFHS ? 'issuerConfirmed' : 'issuerUnconfirmed'],
      ['docChecked', hashState, 'documentChecked', hashState === 'skip' ? 'documentNotChecked' : hashState === 'pass' ? 'documentConfirmed' : 'documentMismatch'],
    ];
    if (c.txIdOnLedger !== null && c.txIdOnLedger !== undefined) {
      checkItems.push(['txChecked', !!c.txIdOnLedger, 'transactionChecked', c.txIdOnLedger ? 'transactionConfirmed' : 'transactionMissing']);
    }
    document.getElementById('checks').innerHTML = checkItems.map(([key, value, title, msg]) => {
      const state = value === 'skip' ? 'skip' : value ? 'pass' : 'fail';
      const symbol = state === 'pass' ? '✓' : state === 'fail' ? '✕' : '–';
      return `<li class="${state}"><span class="icon">${symbol}</span><div><strong>${esc(t(title))}</strong><small>${esc(t(msg))}</small></div></li>`;
    }).join('');

    const facts = [
      ['licenseId', r.licenseId],
      ['kStatus', t('s' + r.license.status)],
      ['kSpecialty', r.license.specialty],
      ['issueDate', r.license.issueDate],
      ['expiryDate', r.license.expiryDate],
      ['issuer', t('orgSCFHS')],
    ];
    document.getElementById('licenseFacts').innerHTML = facts.map(([k,value]) =>
      `<div class="license-fact"><span>${esc(t(k))}</span><strong>${esc(value || '—')}</strong></div>`).join('');
    document.getElementById('historyLink').innerHTML = `<a class="btn btn-ghost" href="history.html?id=${encodeURIComponent(r.licenseId)}">${esc(t('fullHistory'))}</a>`;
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
