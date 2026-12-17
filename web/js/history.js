'use strict';

(function () {
  const { api, badge, esc, fmtDate, notice, clearNotice, renderShell, t } = App;
  renderShell('history', t('historyTitle'), t('historySub'));

  const form = document.getElementById('historyForm');
  const input = document.getElementById('historyId');
  const busy = document.getElementById('historyBusy');
  const hNotice = document.getElementById('historyNotice');
  const card = document.getElementById('historyCard');

  function friendlyOrganization(code) {
    const names = { SCFHSMSP: 'orgSCFHS', HospitalMSP: 'orgHOSPITAL', MOHMSP: 'orgMOH' };
    return t(names[code] || 'orgSCFHS');
  }

  function friendlyDetails(event) {
    if (event.event === 'LicenseRenewed') {
      const match = String(event.details || '').match(/(\d{4}-\d{2}-\d{2})\s*->\s*(\d{4}-\d{2}-\d{2})/);
      return match ? t('renewalUntil', { date: match[2] }) : '';
    }
    return '';
  }

  function render(id, data) {
    const history = Array.isArray(data.timeline) ? data.timeline : [];
    const last = history[history.length - 1];
    document.getElementById('historyTitle').innerHTML = `${esc(id)} ${last && last.status ? badge(last.status) : ''}`;
    document.getElementById('historySummary').textContent = t('txCount', { n: history.length });
    document.getElementById('timeline').innerHTML = history.map((e, i) => {
      const key = 'ev' + e.event;
      const title = t(key) === key ? t('licenseAction') : t(key);
      const details = friendlyDetails(e);
      return `<li class="${esc(e.event)}">
        <span class="dot"></span>
        <div class="ev">${esc(title)}</div>
        <div class="meta"><span>${fmtDate(e.timestamp)}</span><span>${esc(friendlyOrganization(e.org))}</span></div>
        ${details ? `<div class="details">${esc(details)}</div>` : ''}
      </li>`;
    }).join('') || `<li class="empty">${esc(t('noHistory'))}</li>`;
    card.classList.remove('hidden');
    document.getElementById('historyEmpty').classList.add('hidden');
  }

  async function load(id) {
    clearNotice(hNotice);
    card.classList.add('hidden');
    document.getElementById('historyEmpty').classList.add('hidden');
    busy.classList.remove('hidden');
    try { render(id, await api('GET', `/api/licenses/${encodeURIComponent(id)}/history`)); }
    catch (err) { notice(hNotice, 'error', esc(err.message)); document.getElementById('historyEmpty').classList.remove('hidden'); }
    finally { busy.classList.add('hidden'); }
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); load(input.value.trim()); });
  const preset = new URLSearchParams(location.search).get('id');
  if (preset) { input.value = preset; load(preset); }
})();
