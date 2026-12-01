'use strict';

(function () {
  const { api, badge, esc, notice, clearNotice, renderShell, session, orgInfo, t } = App;
  renderShell('admin', t('adminTitle'), t('adminSub'));

  const $ = id => document.getElementById(id);
  const roleNotice = $('roleNotice'), issueForm = $('issueForm'), issueNotice = $('issueNotice'), issueBusy = $('issueBusy');
  const loadForm = $('loadForm'), manageId = $('manageId'), manageNotice = $('manageNotice'), manageBox = $('manageBox');
  const table = $('licenseTable'), actionNotice = $('actionNotice'), attachForm = $('attachForm');
  const btn = { renew: $('btnRenew'), suspend: $('btnSuspend'), reinstate: $('btnReinstate'), revoke: $('btnRevoke') };
  let current = null;

  function updateRole() {
    const writer = session.org === 'SCFHS';
    if (writer) roleNotice.classList.add('hidden');
    else notice(roleNotice, 'info', esc(t('roleNotice', { msp: orgInfo().mspId })));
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
      <tr><th>${esc(t('licenseId'))}</th><td><strong>${esc(lic.licenseId)}</strong></td></tr>
      <tr><th>${esc(t('kStatus'))}</th><td>${badge(lic.status)}${lic.status === 'EXPIRED' ? ` <span class="muted small">${esc(t('computedNote'))}</span>` : ''}</td></tr>
      <tr><th>${esc(t('kPractitioner'))}</th><td>${lic.private ? `${esc(lic.private.practitionerName)} <span class="muted small">(${esc(lic.private.practitionerId)})</span>` : `<span class="muted small">${esc(t('privateOnly'))}</span>`}</td></tr>
      <tr><th>${esc(t('kPractitionerHash'))}</th><td><code>${esc(lic.practitionerHash)}</code></td></tr>
      <tr><th>${esc(t('kSpecialty'))}</th><td>${esc(lic.specialty)}</td></tr>
      <tr><th>${esc(t('kDates'))}</th><td>${esc(lic.issueDate)} → ${esc(lic.expiryDate)}</td></tr>
      <tr><th>${esc(t('kHash'))}</th><td>${lic.docHash ? `<code>${esc(lic.docHash)}</code>` : `<span class="muted small">${esc(t('noDoc'))}</span>`}</td></tr>
      <tr><th>${esc(t('kCID'))}</th><td>${lic.docCID ? `<code>${esc(lic.docCID)}</code>` : '<span class="muted">—</span>'}</td></tr>`;
    manageBox.classList.remove('hidden');
    refreshButtons();
  }

  async function load(id) {
    clearNotice(manageNotice); clearNotice(actionNotice);
    try { renderLicense(await api('GET', `/api/licenses/${encodeURIComponent(id)}`)); }
    catch (err) { manageBox.classList.add('hidden'); current = null; notice(manageNotice, 'error', esc(err.message)); }
  }

  issueForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearNotice(issueNotice);
    const fd = new FormData(issueForm);
    const body = {};
    for (const k of ['licenseId', 'practitionerId', 'practitionerName', 'specialty', 'issueDate', 'expiryDate']) body[k] = String(fd.get(k) || '').trim();
    issueBusy.classList.remove('hidden');
    try {
      const lic = await api('POST', '/api/licenses', { json: body });
      let msg = `${esc(t('issued', { id: lic.licenseId }))} ${badge(lic.status)}`;
      const file = fd.get('file');
      if (file && file.size > 0) {
        const form = new FormData();
        form.append('file', file);
        form.append('docCID', fd.get('docCID') || '');
        const withDoc = await api('POST', `/api/licenses/${encodeURIComponent(lic.licenseId)}/document`, { form });
        msg += `<br>${esc(t('docAttached'))} <code>${esc(withDoc.docHash)}</code>`;
      }
      notice(issueNotice, 'success', `<div>${msg}</div>`);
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

  async function action(labelKey, path, opts) {
    if (!current) return;
    clearNotice(actionNotice);
    const label = t(labelKey);
    if (labelKey === 'revoke' && !confirm(t('confirmRevoke', { id: current.licenseId }))) return;
    try {
      const lic = await api('POST', `/api/licenses/${encodeURIComponent(current.licenseId)}${path}`, opts);
      notice(actionNotice, 'success', `<div>${esc(t('succeeded', { action: label }))} ${badge(lic.status)}${lic.expiryDate ? ` · ${esc(lic.expiryDate)}` : ''}</div>`);
      renderLicense(lic);
    } catch (err) {
      notice(actionNotice, 'error', esc(t('failed', { action: label, msg: err.message })));
    }
  }

  btn.renew.addEventListener('click', () => {
    const d = $('renewDate').value;
    if (!d) { notice(actionNotice, 'error', esc(t('chooseDate'))); return; }
    action('renew', '/renew', { json: { newExpiryDate: d } });
  });
  btn.suspend.addEventListener('click', () => action('suspend', '/suspend'));
  btn.reinstate.addEventListener('click', () => action('reinstate', '/reinstate'));
  btn.revoke.addEventListener('click', () => action('revoke', '/revoke'));
  attachForm.addEventListener('submit', (e) => { e.preventDefault(); action('attachBtn', '/document', { form: new FormData(attachForm) }); });

  document.addEventListener('org-changed', updateRole);
  updateRole();

  const preset = new URLSearchParams(location.search).get('id');
  if (preset) { manageId.value = preset; load(preset); }
})();
