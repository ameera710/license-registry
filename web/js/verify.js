'use strict';

(function () {
  const { api, badge, esc, fmtDate, notice, clearNotice, renderHeader } = App;
  renderHeader('verify');

  const form = document.getElementById('verifyForm');
  const busy = document.getElementById('verifyBusy');
  const vNotice = document.getElementById('verifyNotice');
  const report = document.getElementById('report');

  function check(label, value, passText, failText, skipText) {
    const state = value === null || value === undefined ? 'skip' : (value ? 'pass' : 'fail');
    const icon = { pass: '✔', fail: '✖', skip: '–' }[state];
    const text = { pass: passText, fail: failText, skip: skipText }[state];
    return `<li class="${state}"><span class="icon">${icon}</span><div><strong>${esc(label)}</strong><small>${esc(text)}</small></div></li>`;
  }

  function render(r) {
    document.getElementById('verdict').className = `verdict ${r.verdict}`;
    document.getElementById('verdict').innerHTML = `
      <div class="big">${r.verdict === 'VALID' ? '✔ VALID' : '✖ INVALID'}</div>
      <div>License <strong>${esc(r.licenseId)}</strong> · status ${badge(r.license.status)}<br>
      <small>verified by ${esc(r.verifiedBy)} at ${fmtDate(r.checkedAt)}</small></div>`;

    const c = r.checks;
    document.getElementById('checks').innerHTML = [
      check('Document hash matches ledger', c.hashMatch,
        'SHA-256 of the uploaded file equals the docHash stored on-chain.',
        r.document && !r.document.hasDocument ? 'No document hash is recorded for this license.' : 'The file was modified or is not the registered document.',
        'No file or hash provided.'),
      check('License status is ACTIVE', c.statusValid,
        'The license is active (not expired, suspended or revoked).',
        `Current status is ${r.license.status}.`,
        ''),
      check('Last transaction executed by SCFHSMSP', c.lastTxBySCFHS,
        'The issuing authority performed the latest change.',
        'The latest change was not made by the issuing authority.',
        ''),
      check('Transaction ID exists on the ledger', c.txIdOnLedger,
        `Found in the license history (${r.txCheck && r.txCheck.event}).`,
        'This transaction ID is not in the ledger history of the license.',
        'No transaction ID provided.'),
    ].join('');

    document.getElementById('licTable').innerHTML = `
      <tr><th>Practitioner</th><td>${esc(r.license.practitionerName)}</td></tr>
      <tr><th>Specialty</th><td>${esc(r.license.specialty)}</td></tr>
      <tr><th>Issue / expiry</th><td>${esc(r.license.issueDate)} → ${esc(r.license.expiryDate)}</td></tr>
      <tr><th>Issuing organization</th><td><strong>${esc(r.issuer)}</strong></td></tr>`;

    const d = r.document;
    document.getElementById('docTable').innerHTML = d ? `
      <tr><th>Uploaded file</th><td>${esc(r.fileName || '(hash supplied manually)')}</td></tr>
      <tr><th>SHA-256 of uploaded file</th><td><code>${esc(d.providedHash)}</code></td></tr>
      <tr><th>docHash on ledger</th><td>${d.storedHash ? `<code>${esc(d.storedHash)}</code>` : '<span class="hint">none recorded</span>'}</td></tr>
      <tr><th>IPFS CID</th><td>${r.license.docCID ? `<code>${esc(r.license.docCID)}</code>` : '<span class="hint">—</span>'}</td></tr>`
      : '<tr><td class="hint">No file uploaded; only status and ledger checks were run.</td></tr>';

    const lt = r.lastTransaction;
    document.getElementById('ledgerTable').innerHTML = `
      <tr><th>Last transaction</th><td>${lt ? `${esc(lt.event)} · ${fmtDate(lt.timestamp)} · by <strong>${esc(lt.org)}</strong>` : '—'}</td></tr>
      <tr><th>Last transaction ID</th><td>${lt ? `<code>${esc(lt.txId)}</code>` : '—'}</td></tr>
      <tr><th>Ledger versions</th><td>${r.historyLength} (see <a href="history.html?id=${encodeURIComponent(r.licenseId)}">full history</a>)</td></tr>
      ${r.txCheck ? `<tr><th>Checked transaction ID</th><td><code>${esc(r.txCheck.txId)}</code> → ${r.txCheck.onLedger ? 'found on ledger' : 'not found'}</td></tr>` : ''}`;

    document.getElementById('reportFooter').textContent = 'EXPIRED is never stored on the ledger: the chaincode derives it from the transaction timestamp so that every peer computes the same result.';
    document.getElementById('rawReport').textContent = JSON.stringify(r, null, 2);
    report.classList.remove('hidden');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearNotice(vNotice);
    report.classList.add('hidden');
    const fd = new FormData(form);
    const id = fd.get('licenseId').trim();
    const file = fd.get('file');
    const body = new FormData();
    if (file && file.size > 0) body.append('file', file);
    if (fd.get('txId').trim()) body.append('txId', fd.get('txId').trim());
    busy.classList.remove('hidden');
    try {
      render(await api('POST', `/api/licenses/${encodeURIComponent(id)}/verify`, { form: body }));
    } catch (err) {
      notice(vNotice, 'error', esc(err.message));
    } finally {
      busy.classList.add('hidden');
    }
  });

  const preset = new URLSearchParams(location.search).get('id');
  if (preset) form.licenseId.value = preset;
})();
