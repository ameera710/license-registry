'use strict';

/**
 * Shared front-end: app shell (sidebar, organization card, language switch),
 * API client and formatting helpers.
 * The browser never talks to Fabric directly: every request goes through the
 * REST API, which signs the transaction with the Fabric identity of the selected organization.
 */
(function () {
  const { t, applyI18n, setLang, currentLang } = window.I18n;

  const ORGS = [
    { key: 'SCFHS', mspId: 'SCFHSMSP', roleKey: 'roleIssuer' },
    { key: 'HOSPITAL', mspId: 'HospitalMSP', roleKey: 'roleReader' },
    { key: 'MOH', mspId: 'MOHMSP', roleKey: 'roleReader' },
  ];

  const session = {
    get org() { return sessionStorage.getItem('org') || 'SCFHS'; },
    set org(v) { sessionStorage.setItem('org', v); },
    get password() { return sessionStorage.getItem('password') || ''; },
    set password(v) { sessionStorage.setItem('password', v); },
    get connected() { return sessionStorage.getItem('connected') === '1'; },
    set connected(v) { sessionStorage.setItem('connected', v ? '1' : '0'); },
  };

  const orgInfo = (key = session.org) => ORGS.find(o => o.key === key) || ORGS[0];

  async function api(method, path, { json, form } = {}) {
    const headers = { 'x-org': session.org, 'x-password': session.password };
    let body;
    if (form) body = form;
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

  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function badge(status) {
    const s = status || 'UNKNOWN';
    const known = ['ACTIVE', 'SUSPENDED', 'EXPIRED', 'REVOKED'].includes(s);
    return `<span class="badge ${known ? s : 'neutral'}">${known ? esc(t('s' + s)) : esc(s)}</span>`;
  }

  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const locale = currentLang() === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB';
    return isNaN(d) ? esc(iso) : d.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
  }

  function notice(el, type, html) { el.className = `notice ${type}`; el.innerHTML = html; el.classList.remove('hidden'); }
  function clearNotice(el) { el.classList.add('hidden'); el.innerHTML = ''; }

  const ICONS = {
    logo: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4v5c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V7l8-4z"/><path d="M9 12l2 2 4-4"/></svg>',
    dashboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/></svg>',
    admin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M9 14h6M9 18h6M9 10h1"/></svg>',
    verify: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/><path d="M8.5 11l2 2 3.5-3.5"/></svg>',
    history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 10.6a3 3 0 0 0 4.2 4.2"/><path d="M9.9 5.2A10.5 10.5 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2"/><path d="M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7c1.6 0 3-.3 4.3-.9"/></svg>',
  };

  function renderShell(active, title, subtitle) {
    const lang = currentLang();
    const me = orgInfo();
    const shell = document.getElementById('shell');
    shell.innerHTML = `
      <aside class="sidebar">
        <div class="brand">
          <div class="mark">${ICONS.logo}</div>
          <div><div class="name">${esc(t('appName'))}</div><div class="sub">${esc(t('appSub'))}</div></div>
        </div>
        <nav class="nav">
          <a href="index.html"   class="${active === 'dashboard' ? 'active' : ''}">${ICONS.dashboard}<span>${esc(t('navDashboard'))}</span></a>
          <a href="admin.html"   class="${active === 'admin' ? 'active' : ''}">${ICONS.admin}<span>${esc(t('navAdmin'))}</span></a>
          <a href="verify.html"  class="${active === 'verify' ? 'active' : ''}">${ICONS.verify}<span>${esc(t('navVerify'))}</span></a>
          <a href="history.html" class="${active === 'history' ? 'active' : ''}">${ICONS.history}<span>${esc(t('navHistory'))}</span></a>
        </nav>
        <form class="orgcard" id="orgForm" autocomplete="off">
          <div class="label">${esc(t('orgLabel'))}</div>
          <select id="orgSelect">
            ${ORGS.map(o => `<option value="${o.key}" ${o.key === session.org ? 'selected' : ''}>${esc(t('org' + o.key))}</option>`).join('')}
          </select>
          <div class="pw-wrap">
            <input id="orgPassword" type="password" placeholder="${esc(t('password'))}" value="${esc(session.password)}">
            <button type="button" id="pwToggle" class="pw-toggle" aria-label="show password" title="${esc(t('showPassword'))}">${ICONS.eye}</button>
          </div>
          <button type="submit" class="btn-ghost">${esc(t('connect'))}</button>
          <div id="connState" class="conn ${session.connected ? 'ok' : ''}">${session.connected ? esc(t('connectedAs', { msp: me.mspId })) : esc(t('notConnected'))}</div>
        </form>
        <div class="langbar">
          <button type="button" data-lang="en" class="${lang === 'en' ? 'active' : ''}">English</button>
          <button type="button" data-lang="ar" class="${lang === 'ar' ? 'active' : ''}">العربية</button>
        </div>
      </aside>
      <div class="main">
        <div class="topbar">
          <div class="title"><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div>
          <div class="who"><div class="avatar">${esc(me.key.slice(0, 2))}</div><div><strong>${esc(me.mspId)}</strong><div class="muted small">${esc(t(me.roleKey))}</div></div></div>
        </div>
        <div class="content">
          <div id="demoBanner" class="demo-banner hidden">${ICONS.warn}<span>${esc(t('demoBanner'))}</span></div>
          <div id="page"></div>
          <div class="foot">${esc(t('footer'))}</div>
        </div>
      </div>`;

    // move the page template into the shell
    const tpl = document.getElementById('pageTemplate');
    document.getElementById('page').appendChild(tpl.content.cloneNode(true));
    applyI18n(document);

    shell.querySelectorAll('.langbar button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));

    const pw = document.getElementById('orgPassword');
    const pwToggle = document.getElementById('pwToggle');
    pwToggle.addEventListener('click', () => {
      const show = pw.type === 'password';
      pw.type = show ? 'text' : 'password';
      pwToggle.innerHTML = show ? ICONS.eyeOff : ICONS.eye;
      pwToggle.title = t(show ? 'hidePassword' : 'showPassword');
    });

    const state = document.getElementById('connState');
    document.getElementById('orgForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      session.org = document.getElementById('orgSelect').value;
      session.password = document.getElementById('orgPassword').value;
      state.className = 'conn busy'; state.textContent = t('connecting');
      try {
        const info = await api('GET', '/api/me');
        session.connected = true;
        state.className = 'conn ok'; state.textContent = t('connectedAs', { msp: info.mspId });
        document.dispatchEvent(new CustomEvent('org-changed', { detail: info }));
        updateWho();
      } catch (err) {
        session.connected = false;
        state.className = 'conn bad'; state.textContent = err.status === 401 ? t('wrongPassword') : t('unreachable');
      }
    });
    document.getElementById('orgSelect').addEventListener('change', () => {
      session.connected = false; state.className = 'conn'; state.textContent = t('notConnected');
    });

    function updateWho() {
      const who = orgInfo();
      shell.querySelector('.who').innerHTML = `<div class="avatar">${esc(who.key.slice(0, 2))}</div><div><strong>${esc(who.mspId)}</strong><div class="muted small">${esc(t(who.roleKey))}</div></div>`;
    }

    fetch('/health').then(r => r.json()).then(h => { if (h.fabricMode === 'mock') document.getElementById('demoBanner').classList.remove('hidden'); }).catch(() => {});
  }

  window.App = { ORGS, session, orgInfo, api, badge, esc, fmtDate, notice, clearNotice, renderShell, t, ICONS };
})();
