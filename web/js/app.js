'use strict';

/**
 * Shared front-end helpers: organization selection, API client, header.
 * The browser never talks to Fabric directly; every call goes through the REST API,
 * which signs the transaction with the Fabric identity of the selected organization.
 */

const ORGS = [
  { key: 'SCFHS', label: 'SCFHS (issuer)', mspId: 'SCFHSMSP', role: 'issuer (writes)' },
  { key: 'HOSPITAL', label: 'Hospital', mspId: 'HospitalMSP', role: 'reads & verifies' },
  { key: 'MOH', label: 'MOH (Ministry of Health)', mspId: 'MOHMSP', role: 'reads & audits' },
];

const session = {
  get org() { return sessionStorage.getItem('org') || 'SCFHS'; },
  set org(v) { sessionStorage.setItem('org', v); },
  get password() { return sessionStorage.getItem('password') || ''; },
  set password(v) { sessionStorage.setItem('password', v); },
  get connected() { return sessionStorage.getItem('connected') === '1'; },
  set connected(v) { sessionStorage.setItem('connected', v ? '1' : '0'); },
};

function orgInfo(key = session.org) {
  return ORGS.find(o => o.key === key) || ORGS[0];
}

async function api(method, path, { json, form } = {}) {
  const headers = { 'x-org': session.org, 'x-password': session.password };
  let body;
  if (form) { body = form; }
  else if (json) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  const res = await fetch(path, { method, headers, body });
  let data = null;
  try { data = await res.json(); } catch (_) { /* no body */ }
  if (!res.ok) {
    const err = new Error((data && data.error) || `${res.status} ${res.statusText}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function badge(status) {
  const s = status || 'UNKNOWN';
  const cls = ['ACTIVE', 'SUSPENDED', 'EXPIRED', 'REVOKED'].includes(s) ? s : 'neutral';
  return `<span class="badge ${cls}">${s}</span>`;
}

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d) ? esc(iso) : d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

function notice(el, type, html) {
  el.className = `notice ${type}`;
  el.innerHTML = html;
  el.classList.remove('hidden');
}

function clearNotice(el) {
  el.classList.add('hidden');
  el.innerHTML = '';
}

/* ---------- header / organization bar ---------- */

function renderHeader(active) {
  const header = document.getElementById('topbar');
  header.innerHTML = `
    <div class="inner">
      <div class="logo">License Registry <small>Hyperledger Fabric · IT670</small></div>
      <nav>
        <a href="admin.html"   class="${active === 'admin' ? 'active' : ''}">Admin</a>
        <a href="verify.html"  class="${active === 'verify' ? 'active' : ''}">Verify</a>
        <a href="history.html" class="${active === 'history' ? 'active' : ''}">History</a>
      </nav>
      <form class="orgbar" id="orgForm" autocomplete="off">
        <select id="orgSelect" title="Organization">
          ${ORGS.map(o => `<option value="${o.key}" ${o.key === session.org ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
        </select>
        <input id="orgPassword" type="password" placeholder="Organization password" value="${esc(session.password)}">
        <button type="submit" class="secondary">Connect</button>
        <span id="connState" class="conn ${session.connected ? 'ok' : ''}">${session.connected ? 'connected' : 'not connected'}</span>
      </form>
    </div>`;

  const form = document.getElementById('orgForm');
  const state = document.getElementById('connState');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    session.org = document.getElementById('orgSelect').value;
    session.password = document.getElementById('orgPassword').value;
    state.className = 'conn';
    state.textContent = 'connecting…';
    try {
      const me = await api('GET', '/api/me');
      session.connected = true;
      state.className = 'conn ok';
      state.textContent = `connected as ${me.mspId}`;
      document.dispatchEvent(new CustomEvent('org-changed', { detail: me }));
    } catch (err) {
      session.connected = false;
      state.className = 'conn bad';
      state.textContent = err.status === 401 ? 'wrong password' : 'API unreachable';
    }
  });
  document.getElementById('orgSelect').addEventListener('change', () => {
    session.connected = false;
    state.className = 'conn';
    state.textContent = 'not connected';
  });
}

window.App = { ORGS, session, orgInfo, api, badge, esc, fmtDate, notice, clearNotice, renderHeader };
