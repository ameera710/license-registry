'use strict';

(function () {
  const { api, badge, esc, notice, clearNotice, renderShell, session, t } = App;
  renderShell('dashboard', t('dashTitle'), t('dashSub'));

  const stats = document.getElementById('stats');
  const tbody = document.querySelector('#licTable tbody');
  const dNotice = document.getElementById('dashNotice');
  const search = document.getElementById('search');
  let all = [];

  function renderStats(list) {
    const count = s => list.filter(l => l.status === s).length;
    const items = [
      ['statTotal', list.length, 'var(--brand-500)'], ['statActive', count('ACTIVE'), 'var(--ok)'],
      ['statSuspended', count('SUSPENDED'), 'var(--warn)'], ['statExpired', count('EXPIRED'), 'var(--expired)'], ['statRevoked', count('REVOKED'), 'var(--neutral)'],
    ];
    stats.innerHTML = items.map(([k, v, c]) => `<div class="stat" style="--c:${c}"><div class="k">${esc(t(k))}</div><div class="v">${v}</div></div>`).join('');
  }

  function renderTable(list) {
    if (!list.length) { tbody.innerHTML = `<tr><td colspan="7" class="empty">${esc(t('noLicenses'))}</td></tr>`; return; }
    const writer = session.org === 'SCFHS';
    tbody.innerHTML = list.map(l => `
      <tr>
        <td><strong>${esc(l.licenseId)}</strong></td>
        <td>${l.private ? `${esc(l.private.practitionerName)}<div class="muted small">${esc(l.private.practitionerId)}</div>` : `<code title="${esc(t('kPractitionerHash'))}">${esc(String(l.practitionerHash || '').slice(0, 16))}…</code>`}</td>
        <td>${esc(l.specialty)}</td>
        <td>${esc(l.expiryDate)}</td>
        <td>${badge(l.status)}</td>
        <td>${l.docHash ? `<span class="pill">${esc(t('docYes'))}</span>` : `<span class="muted small">${esc(t('docNo'))}</span>`}</td>
        <td class="actions">
          <a class="btn btn-ghost btn-sm" href="verify.html?id=${encodeURIComponent(l.licenseId)}">${esc(t('navVerify'))}</a>
          <a class="btn btn-ghost btn-sm" href="history.html?id=${encodeURIComponent(l.licenseId)}">${esc(t('navHistory'))}</a>
          ${writer ? `<a class="btn btn-ghost btn-sm" href="admin.html?id=${encodeURIComponent(l.licenseId)}">${esc(t('navAdmin'))}</a>` : ''}
        </td>
      </tr>`).join('');
  }

  function filter() {
    const q = search.value.trim().toLowerCase();
    renderTable(!q ? all : all.filter(l => [l.licenseId, l.private && l.private.practitionerName, l.private && l.private.practitionerId, l.specialty, l.status].join(' ').toLowerCase().includes(q)));
  }

  async function load() {
    clearNotice(dNotice);
    if (!session.password) { notice(dNotice, 'info', esc(t('connectFirst'))); renderStats([]); renderTable([]); return; }
    try {
      all = await api('GET', '/api/licenses');
      renderStats(all);
      filter();
    } catch (err) {
      renderStats([]); renderTable([]);
      notice(dNotice, 'error', esc(err.message));
    }
  }

  search.addEventListener('input', filter);
  document.getElementById('refresh').addEventListener('click', load);
  document.addEventListener('org-changed', load);
  load();
})();
