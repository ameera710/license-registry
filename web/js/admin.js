'use strict';

(function () {
  const { api, badge, esc, notice, clearNotice, renderHeader, session, orgInfo } = App;
  renderHeader('admin');

  const roleNotice = document.getElementById('roleNotice');
  const issueForm = document.getElementById('issueForm');
  const issueNotice = document.getElementById('issueNotice');
  const issueBusy = document.getElementById('issueBusy');
  const loadForm = document.getElementById('loadForm');
  const manageId = document.getElementById('manageId');
  const manageNotice = document.getElementById('manageNotice');
  const manageBox = document.getElementById('manageBox');
  const table = document.getElementById('licenseTable');
  const actionNotice = document.getElementById('actionNotice');
  const attachForm = document.getElementById('attachForm');
  const btn = {
    renew: document.getElementById('btnRenew'),
    suspend: document.getElementById('btnSuspend'),
    reinstate: document.getElementById('btnReinstate'),
    revoke: document.getElementById('btnRevoke'),
  };

  let current = null;

  function updateRole() {
    const writer = session.org === 'SCFHS';
    if (writer) {
      roleNotice.classList.add('hidden');
    } else {
      notice(roleNotice, 'info', `You are connected as <strong>${esc(orgInfo().mspId)}</strong>. Only <strong>SCFHSMSP</strong> can issue or modify licenses; write buttons are disabled. The chaincode enforces this on every peer, not just in this page.`);
    }
    issueForm.querySelector('button[type=submit]').disabled = !writer;
    attachForm.querySelector('button[type=submit]').disabled = !writer;
    refreshButtons();
  }

  function refreshButtons() {
    const writer = session.org === 'SCFHS';
    const s = current ? current.status : null;
    btn.renew.disabled = !writer || s !== 'ACTIVE';
    btn.suspend.disabled = !writer || s !== 'ACTIVE';
    btn.reinstate.disabled = !writer || s !== 'SUSPENDED';
    btn.revoke.disabled = !writer || !s || s === 'REVOKED';
  }

  function renderLicense(lic) {
    current = lic;
    table.innerHTML = `
      <tr><th>License ID</th><td><strong>${esc(lic.licenseId)}</strong></td></tr>
      <tr><th>Status</th><td>${badge(lic.status)}${lic.status === 'EXPIRED' ? ' <span class="hint">(computed from the transaction timestamp, not stored)</span>' : ''}</td></tr>
      <tr><th>Practitioner</th><td>${esc(lic.practitionerName)} <span class="hint">(ID ${esc(lic.practitionerId)})</span></td></tr>
      <tr><th>Specialty</th><td>${esc(lic.specialty)}</td></tr>
      <tr><th>Issue / expiry</th><td>${esc(lic.issueDate)} → ${esc(lic.expiryDate)}</td></tr>
      <tr><th>Document hash</th><td>${lic.docHash ? `<code>${esc(lic.docHash)}</code>` : '<span class="hint">no document attached</span>'}</td></tr>
      <tr><th>IPFS CID</th><td>${lic.docCID ? `<code>${esc(lic.docCID)}</code>` : '<span class="hint">—</span>'}</td></tr>`;
    manageBox.classList.remove('hidden');
    refreshButtons();
  }

  async function load(id) {
    clearNotice(manageNotice);
    clearNotice(actionNotice);
    try {
      renderLicense(await api('GET', `/api/licenses/${encodeURIComponent(id)}`));
    } catch (err) {
      manageBox.classList.add('hidden');
      current = null;
      notice(manageNotice, 'error', esc(err.message));
    }
  }

  issueForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearNotice(issueNotice);
    const fd = new FormData(issueForm);
    const body = {};
    for (const k of ['licenseId', 'practitionerId', 'practitionerName', 'specialty', 'issueDate', 'expiryDate']) body[k] = fd.get(k).trim();
    issueBusy.classList.remove('hidden');
    try {
      const lic = await api('POST', '/api/licenses', { json: body });
      let msg = `License <strong>${esc(lic.licenseId)}</strong> issued ${badge(lic.status)}.`;
      const file = fd.get('file');
      if (file && file.size > 0) {
        const form = new FormData();
        form.append('file', file);
        form.append('docCID', fd.get('docCID') || '');
        const withDoc = await api('POST', `/api/licenses/${encodeURIComponent(lic.licenseId)}/document`, { form });
        msg += ` Document attached, SHA-256 <code>${esc(withDoc.docHash)}</code>.`;
      }
      notice(issueNotice, 'success', msg);
      issueForm.reset();
      manageId.value = lic.licenseId;
      load(lic.licenseId);
    } catch (err) {
      notice(issueNotice, 'error', esc(err.message));
    } finally {
      issueBusy.classList.add('hidden');
    }
  });

  loadForm.addEventListener('submit', (e) => { e.preventDefault(); load(manageId.value.trim()); });

  async function action(name, path, opts) {
    if (!current) return;
    clearNotice(actionNotice);
    if ((name === 'Revoke') && !confirm(`Revoke ${current.licenseId}? This is final and cannot be undone.`)) return;
    try {
      const lic = await api('POST', `/api/licenses/${encodeURIComponent(current.licenseId)}${path}`, opts);
      notice(actionNotice, 'success', `${name} succeeded. New status: ${badge(lic.status)}${lic.expiryDate ? ` · expiry ${esc(lic.expiryDate)}` : ''}`);
      renderLicense(lic);
    } catch (err) {
      notice(actionNotice, 'error', `${name} failed: ${esc(err.message)}`);
    }
  }

  btn.renew.addEventListener('click', () => {
    const d = document.getElementById('renewDate').value;
    if (!d) { notice(actionNotice, 'error', 'Choose the new expiry date first.'); return; }
    action('Renew', '/renew', { json: { newExpiryDate: d } });
  });
  btn.suspend.addEventListener('click', () => action('Suspend', '/suspend'));
  btn.reinstate.addEventListener('click', () => action('Reinstate', '/reinstate'));
  btn.revoke.addEventListener('click', () => action('Revoke', '/revoke'));

  attachForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = new FormData(attachForm);
    action('Attach document', '/document', { form });
  });

  document.addEventListener('org-changed', updateRole);
  updateRole();

  const preset = new URLSearchParams(location.search).get('id');
  if (preset) { manageId.value = preset; load(preset); }
})();
