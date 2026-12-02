'use strict';

(function () {
  const { api, badge, esc, fmtDate, notice, clearNotice, renderShell, t } = App;
  renderShell('history', t('historyTitle'), t('historySub'));

  const form = document.getElementById('historyForm');
  const input = document.getElementById('historyId');
  const busy = document.getElementById('historyBusy');
  const hNotice = document.getElementById('historyNotice');
  const card = document.getElementById('historyCard');

  function render(id, data) {
    const last = data.timeline[data.timeline.length - 1];
    document.getElementById('historyTitle').innerHTML = `${esc(id)} &nbsp; ${badge(last.status)}`;
    document.getElementById('historySummary').textContent = t('txCount', { n: data.timeline.length });
    document.getElementById('timeline').innerHTML = data.timeline.map((e, i) => `
      <li class="${esc(e.event)}">
        <span class="dot"></span>
        <div class="ev">${i + 1}. ${esc(t('ev' + e.event) === 'ev' + e.event ? e.event : t('ev' + e.event))} ${e.status ? badge(e.status) : ''}</div>
        <div class="meta"><span>${fmtDate(e.timestamp)}</span><span>${esc(t('executedBy'))} <strong>${esc(e.org)}</strong>${e.orgByPolicy ? ` <span class="muted">${esc(t('byPolicy'))}</span>` : ''}</span></div>
        ${e.details ? `<div class="details">${esc(e.details)}</div>` : ''}
        <div class="txid">Tx ID: <code>${esc(e.txId)}</code></div>
      </li>`).join('');
    document.getElementById('rawHistory').textContent = JSON.stringify(data.raw, null, 2);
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
