'use strict';

(function () {
  const { api, badge, esc, fmtDate, notice, clearNotice, renderHeader } = App;
  renderHeader('history');

  const form = document.getElementById('historyForm');
  const input = document.getElementById('historyId');
  const busy = document.getElementById('historyBusy');
  const hNotice = document.getElementById('historyNotice');
  const card = document.getElementById('historyCard');

  const LABEL = {
    LicenseIssued: 'License issued',
    LicenseRenewed: 'License renewed',
    LicenseSuspended: 'License suspended',
    LicenseReinstated: 'License reinstated',
    LicenseRevoked: 'License revoked',
    DocumentAttached: 'Document attached',
    LicenseUpdated: 'License updated',
    LicenseDeleted: 'License deleted',
  };

  function render(id, data) {
    document.getElementById('historyTitle').innerHTML = `${esc(id)} ${badge(data.timeline[data.timeline.length - 1].status)}`;
    document.getElementById('historySummary').textContent = `${data.timeline.length} transaction(s) on the ledger`;
    document.getElementById('timeline').innerHTML = data.timeline.map((t, i) => `
      <li class="${esc(t.event)}">
        <div class="ev">${i + 1}. ${esc(LABEL[t.event] || t.event)} ${t.status ? badge(t.status) : ''}</div>
        <div class="meta"><span>${fmtDate(t.timestamp)}</span><span>executed by <strong>${esc(t.org)}</strong>${t.orgByPolicy ? ' (write access restricted to SCFHSMSP by chaincode)' : ''}</span></div>
        ${t.details ? `<div>${esc(t.details)}</div>` : ''}
        <div class="txid">Tx ID: <code>${esc(t.txId)}</code></div>
      </li>`).join('');
    document.getElementById('rawHistory').textContent = JSON.stringify(data.raw, null, 2);
    card.classList.remove('hidden');
  }

  async function load(id) {
    clearNotice(hNotice);
    card.classList.add('hidden');
    busy.classList.remove('hidden');
    try {
      render(id, await api('GET', `/api/licenses/${encodeURIComponent(id)}/history`));
    } catch (err) {
      notice(hNotice, 'error', esc(err.message));
    } finally {
      busy.classList.add('hidden');
    }
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); load(input.value.trim()); });

  const preset = new URLSearchParams(location.search).get('id');
  if (preset) { input.value = preset; load(preset); }
})();
