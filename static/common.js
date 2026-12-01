// common.js - Shared utilities, session management, multi-role tokens, and navigation for SSPS Skillfolio
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Clean SVG Icon System (Market-Ready SaaS Vector Icons)
window.ICONS = {
  student: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`,
  faculty: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  admin: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><circle cx="12" cy="11" r="3"/></svg>`,
  analytics: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>`,
  pipeline: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="6" y1="9" x2="6" y2="15"/><circle cx="18" cy="12" r="3"/><path d="M9 6h4a5 5 0 0 1 5 5v1"/></svg>`,
  skills: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  projects: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  certs: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>`,
  portfolio: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`,
  privacy: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  review: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`,
  users: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  catalog: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  audit: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`,
  bell: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  sun: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`,
  moon: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
  check: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  cross: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  plus: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  external: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
  download: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  share: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`,
  mail: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
  key: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-1.5 1.5L16 7l-2 2"/><circle cx="7.5" cy="15.5" r="5.5"/><path d="m11.5 11.5 8.5-8.5"/></svg>`,
  user: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  search: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
  chevronDown: `<svg class="svg-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`
};

// Multi-role session and multi-account token management
function getActiveRole() {
  const p = window.location.pathname;
  if (p.startsWith('/student') || p.includes('student.html')) return 'student';
  if (p.startsWith('/faculty') || p.includes('faculty.html')) return 'faculty';
  if (p.startsWith('/admin') || p.includes('admin.html')) return 'admin';
  return '';
}

function getStoredAccounts() {
  try {
    return JSON.parse(localStorage.getItem('ssps_accounts') || '[]');
  } catch (e) {
    return [];
  }
}

function saveStoredAccounts(accounts) {
  localStorage.setItem('ssps_accounts', JSON.stringify(accounts));
}

function addOrUpdateAccount(user) {
  if (!user || !user.token) return;
  const accounts = getStoredAccounts();
  const idx = accounts.findIndex(a => a.id === user.id && a.role === user.role);
  const record = {
    token: user.token,
    id: user.id,
    username: user.username,
    full_name: user.full_name,
    role: user.role,
    email: user.email || ''
  };
  if (idx >= 0) {
    accounts[idx] = record;
  } else {
    accounts.push(record);
  }
  saveStoredAccounts(accounts);
  setActiveAccount(record);
}

function getActiveAccount(role) {
  const targetRole = role || getActiveRole();
  const accounts = getStoredAccounts();
  if (accounts.length === 0) return null;

  // 1. Check tab-scoped account in sessionStorage (enables concurrent separate accounts per tab)
  const tabAccountId = sessionStorage.getItem('ssps_tab_account_id');
  if (tabAccountId) {
    const tabAcc = accounts.find(a => String(a.id) === String(tabAccountId));
    if (tabAcc && (!targetRole || tabAcc.role === targetRole)) {
      return tabAcc;
    }
  }

  // 2. Check role-scoped account in localStorage
  if (targetRole) {
    const activeId = localStorage.getItem('ssps_active_account_' + targetRole);
    if (activeId) {
      const found = accounts.find(a => String(a.id) === String(activeId) && a.role === targetRole);
      if (found) return found;
    }
    const roleAccounts = accounts.filter(a => a.role === targetRole);
    if (roleAccounts.length > 0) return roleAccounts[roleAccounts.length - 1];
    return null;
  }

  // 3. Fallback to global active account
  const globalActiveId = localStorage.getItem('ssps_active_account_global');
  if (globalActiveId) {
    const found = accounts.find(a => String(a.id) === String(globalActiveId));
    if (found) return found;
  }
  return accounts[0] || null;
}

function setActiveAccount(account) {
  if (!account) return;
  // Pin to this specific tab
  sessionStorage.setItem('ssps_tab_account_id', account.id);
  sessionStorage.setItem('ssps_tab_role', account.role);
  sessionStorage.setItem('ssps_tab_token', account.token);

  // Set in localStorage for other tabs
  localStorage.setItem('ssps_active_account_' + account.role, account.id);
  localStorage.setItem('ssps_active_account_global', account.id);
  localStorage.setItem('ssps_token_' + account.role, account.token);
  localStorage.setItem('ssps_token', account.token);
}

function getTokenForRole(role) {
  const targetRole = role || getActiveRole();
  const acc = getActiveAccount(targetRole);
  if (acc && acc.token) return acc.token;

  // Check tab token
  const tabToken = sessionStorage.getItem('ssps_tab_token');
  const tabRole = sessionStorage.getItem('ssps_tab_role');
  if (tabToken && (!targetRole || tabRole === targetRole)) {
    return tabToken;
  }

  if (targetRole) {
    const t = localStorage.getItem('ssps_token_' + targetRole);
    if (t) return t;
    return '';
  }
  return localStorage.getItem('ssps_token') || '';
}

function setTokenForRole(role, token) {
  if (role) {
    localStorage.setItem('ssps_token_' + role, token);
  }
  localStorage.setItem('ssps_token', token);
}

function clearTokenForRole(role) {
  const targetRole = role || getActiveRole();
  sessionStorage.removeItem('ssps_tab_account_id');
  sessionStorage.removeItem('ssps_tab_role');
  sessionStorage.removeItem('ssps_tab_token');
  const acc = getActiveAccount(targetRole);
  if (acc) {
    removeAccount(acc.id, targetRole, false);
  } else {
    if (targetRole) {
      localStorage.removeItem('ssps_token_' + targetRole);
      localStorage.removeItem('ssps_active_account_' + targetRole);
    }
    localStorage.removeItem('ssps_token');
  }
}

function getActiveSessions() {
  const accounts = getStoredAccounts();
  const active = {};
  for (const a of accounts) {
    if (a.role && a.token) {
      active[a.role] = (active[a.role] || 0) + 1;
    }
  }
  for (const r of ['student', 'faculty', 'admin']) {
    if (!active[r] && localStorage.getItem('ssps_token_' + r)) {
      active[r] = 1;
    }
  }
  return active;
}

window.switchAccount = function (accountId, targetRole) {
  const accounts = getStoredAccounts();
  const target = accounts.find(a => String(a.id) === String(accountId) && (!targetRole || a.role === targetRole));
  if (target) {
    setActiveAccount(target);
    toast(`Switched to ${target.full_name} (${target.role.toUpperCase()})`);
    setTimeout(() => {
      window.location.href = `/${target.role}`;
    }, 200);
  }
};

window.removeAccount = async function (accountId, role, reload = true) {
  let accounts = getStoredAccounts();
  const target = accounts.find(a => String(a.id) === String(accountId) && (!role || a.role === role));
  if (target) {
    try {
      await fetch('/api/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Auth-Token': target.token },
        body: '{}'
      });
    } catch (e) { }
  }
  accounts = accounts.filter(a => !(String(a.id) === String(accountId) && (!role || a.role === role)));
  saveStoredAccounts(accounts);

  const activeId = localStorage.getItem('ssps_active_account_' + role);
  if (String(activeId) === String(accountId)) {
    localStorage.removeItem('ssps_active_account_' + role);
    localStorage.removeItem('ssps_token_' + role);
    const nextAcc = accounts.find(a => a.role === role);
    if (nextAcc) {
      setActiveAccount(nextAcc);
    }
  }
  toast('Account session removed.');
  if (reload) {
    setTimeout(() => { window.location.reload(); }, 200);
  }
};

window.logoutAllAccounts = async function () {
  const accounts = getStoredAccounts();
  for (const a of accounts) {
    try {
      await fetch('/api/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Auth-Token': a.token },
        body: '{}'
      });
    } catch (e) { }
  }
  localStorage.removeItem('ssps_accounts');
  localStorage.removeItem('ssps_token');
  localStorage.removeItem('ssps_token_student');
  localStorage.removeItem('ssps_token_faculty');
  localStorage.removeItem('ssps_token_admin');
  localStorage.removeItem('ssps_active_account_student');
  localStorage.removeItem('ssps_active_account_faculty');
  localStorage.removeItem('ssps_active_account_admin');
  localStorage.removeItem('ssps_active_account_global');
  sessionStorage.removeItem('ssps_tab_account_id');
  sessionStorage.removeItem('ssps_tab_role');
  sessionStorage.removeItem('ssps_tab_token');
  toast('Signed out of all accounts.');
  setTimeout(() => { window.location.href = '/'; }, 300);
};

async function api(path, method = 'GET', body, targetRole) {
  const roleToken = getTokenForRole(targetRole);
  let csrfToken = '';
  // Non-GET requests without token require CSRF
  if (method !== 'GET' && !roleToken) {
    try {
      const csrfRes = await fetch('/api/csrf');
      const csrfData = await csrfRes.json();
      csrfToken = csrfData.token || '';
    } catch (e) {
      console.warn('CSRF fetch error', e);
    }
  }
  const headers = {
    'Content-Type': 'application/json'
  };
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  if (roleToken) {
    headers['X-Auth-Token'] = roleToken;
  }
  const res = await fetch('/api' + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data;
}

function toast(msg, isError) {
  let t = $('#toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.className = isError ? 'err' : '';
  t.style.display = 'block';
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => { t.style.display = 'none'; }, 3400);
}

const run = fn => async (...args) => {
  try {
    return await fn(...args);
  } catch (err) {
    toast(err.message, true);
    console.error(err);
  }
};

const val = id => {
  const el = $('#' + id);
  return el ? el.value : '';
};

const levelBar = n => `<span class="bar" title="Proficiency Level ${n} of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'f' : ''}"></i>`).join('')}</span>`;

async function getSessionUser(targetRole) {
  const role = targetRole || getActiveRole();
  const token = getTokenForRole(role);
  if (role && !token) {
    return null;
  }
  try {
    return await api('/me', 'GET', null, role);
  } catch (e) {
    return null;
  }
}

async function doLogout(role) {
  const targetRole = role || getActiveRole();
  try {
    await api('/logout', 'POST', {}, targetRole);
  } catch (e) { }
  clearTokenForRole(targetRole);
  window.location.href = targetRole ? `/${targetRole}` : '/';
}

// Theme Management
const getSavedTheme = () => localStorage.getItem('ssps_theme') || 'light';
const applyTheme = (theme) => {
  document.documentElement.setAttribute('data-theme', theme);
  const btn = $('#theme-btn');
  if (btn) btn.innerHTML = theme === 'dark' ? window.ICONS.sun : window.ICONS.moon;
};
applyTheme(getSavedTheme());

window.toggleTheme = function () {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  localStorage.setItem('ssps_theme', next);
  applyTheme(next);
};

window.toggleNotifDropdown = function (e) {
  if (e) e.stopPropagation();
  const d = $('#notif-dropdown');
  if (!d) return;
  const isHidden = d.style.display === 'none' || !d.style.display;
  d.style.display = isHidden ? 'block' : 'none';
  if (isHidden) {
    loadNotifications();
  }
};

window.markAllNotificationsRead = async function (e) {
  if (e) e.stopPropagation();
  try {
    await api('/notifications/read', 'POST', {});
    const badge = $('#notif-badge');
    if (badge) badge.style.display = 'none';
    await loadNotifications();
    toast('Notifications marked as read.');
  } catch (err) {
    console.error(err);
  }
};

async function loadNotifications() {
  try {
    const res = await api('/notifications');
    const badge = $('#notif-badge');
    if (badge) {
      if (res.unread > 0) {
        badge.textContent = res.unread;
        badge.style.display = 'inline-block';
      } else {
        badge.style.display = 'none';
      }
    }
    const list = $('#notif-list');
    if (list) {
      if (!res.notifications || res.notifications.length === 0) {
        list.innerHTML = '<div class="empty" style="padding:16px; border:none;">No notifications yet.</div>';
      } else {
        list.innerHTML = res.notifications.map(n => `
          <div class="notif-item ${n.is_read ? '' : 'unread'}">
            <div>${esc(n.message)}</div>
            <div class="notif-time">${esc(n.created_at)}</div>
          </div>
        `).join('');
      }
    }
  } catch (e) {
    // Not signed in or error
  }
}

document.addEventListener('click', (e) => {
  const d = $('#notif-dropdown');
  if (d && !e.target.closest('.notif-wrapper')) {
    d.style.display = 'none';
  }
  const accDrop = $('#account-dropdown');
  if (accDrop && !e.target.closest('.user-account-wrapper')) {
    accDrop.style.display = 'none';
  }
});

window.toggleAccountDropdown = function (e) {
  if (e) e.stopPropagation();
  const d = $('#account-dropdown');
  if (!d) return;
  const isHidden = d.style.display === 'none' || !d.style.display;
  d.style.display = isHidden ? 'block' : 'none';
};

window.showAddAccountModal = function () {
  let modal = $('#add-account-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'add-account-modal';
    modal.className = 'modal-overlay';
    document.body.appendChild(modal);
  }
  modal.innerHTML = `
    <div class="modal-box" style="max-width:440px;" onclick="event.stopPropagation()">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h3 style="margin:0; font-size:1.25rem;">Sign In to Another Account</h3>
        <button class="btn ghost btn-sm" onclick="closeAddAccountModal()" style="font-size:1.1rem; padding:2px 8px; border-radius:50%; line-height:1;">&times;</button>
      </div>
      <p class="meta" style="margin:0 0 16px 0; font-size:0.85rem;">
        Add a student, faculty, or admin account. Your existing accounts remain active with individual tokens.
      </p>

      <div class="portal-tabs" style="justify-content:center; margin-bottom:16px;">
        <button id="modal-tab-login" class="portal-tab-btn active" onclick="setModalTab('login')">Sign In</button>
        <button id="modal-tab-register" class="portal-tab-btn" onclick="setModalTab('register')">New Student</button>
      </div>

      <form id="modal-account-form" onsubmit="event.preventDefault(); submitAddAccountForm()">
        <div id="modal-register-fields" style="display:none;">
          <label>Full Name</label>
          <input id="modal_fn" placeholder="e.g., Alex Mercer">
          <label>Student Email</label>
          <input id="modal_em" type="email" placeholder="alex@university.edu">
        </div>

        <label>Username</label>
        <input id="modal_un" required autocomplete="username" placeholder="Username (e.g. learner, mentor, admin)">

        <label>Password</label>
        <input id="modal_pw" type="password" required autocomplete="current-password" placeholder="Password">

        <div style="margin-top:20px; display:flex; justify-content:flex-end; gap:10px;">
          <button type="button" class="btn ghost" onclick="closeAddAccountModal()">Cancel</button>
          <button type="submit" class="btn" style="background:#5145cd;" id="modal-submit-btn">Sign In & Add</button>
        </div>
      </form>
    </div>
  `;
  modal.style.display = 'flex';
  modal.onclick = (e) => { if (e.target === modal) closeAddAccountModal(); };
  setTimeout(() => { const un = $('#modal_un'); if (un) un.focus(); }, 50);
};

window.closeAddAccountModal = function () {
  const modal = $('#add-account-modal');
  if (modal) modal.style.display = 'none';
};

window.setModalTab = function (tab) {
  const isReg = tab === 'register';
  $('#modal-tab-login').classList.toggle('active', !isReg);
  $('#modal-tab-register').classList.toggle('active', isReg);
  $('#modal-register-fields').style.display = isReg ? 'block' : 'none';
  $('#modal-submit-btn').textContent = isReg ? 'Register & Add Student' : 'Sign In & Add Account';
};

window.submitAddAccountForm = run(async () => {
  const isReg = $('#modal-register-fields').style.display !== 'none';
  let res;
  if (isReg) {
    res = await api('/register', 'POST', {
      full_name: val('modal_fn'),
      email: val('modal_em'),
      username: val('modal_un'),
      password: val('modal_pw')
    });
  } else {
    res = await api('/login', 'POST', {
      username: val('modal_un'),
      password: val('modal_pw')
    });
  }

  if (res && res.token) {
    addOrUpdateAccount(res);
    closeAddAccountModal();
    toast(`Signed in as ${res.full_name} (${res.role.toUpperCase()})!`);
    setTimeout(() => {
      window.location.href = `/${res.role}`;
    }, 400);
  }
});

function renderTopBar(activePortal, currentUser) {
  const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
  const themeIcon = currentTheme === 'dark' ? window.ICONS.sun : window.ICONS.moon;

  if (currentUser && currentUser.token) {
    addOrUpdateAccount(currentUser);
  }

  const notifHtml = currentUser ? `
    <div class="notif-wrapper" style="position:relative;">
      <button class="notif-bell-btn btn ghost btn-sm" onclick="toggleNotifDropdown(event)" title="Notifications" style="position:relative; display:flex; align-items:center; justify-content:center; padding:6px 8px;">
        ${window.ICONS.bell}<span id="notif-badge" class="notif-badge" style="display:none;">0</span>
      </button>
      <div id="notif-dropdown" class="notif-dropdown" style="display:none;">
        <div class="notif-header">
          <strong>Review & Status Alerts</strong>
          <button class="btn ghost btn-sm" onclick="markAllNotificationsRead(event)" style="font-size:0.75rem; padding:2px 8px;">Mark read</button>
        </div>
        <div id="notif-list" class="notif-list">
          <div class="empty" style="padding:16px; border:none;">Loading...</div>
        </div>
      </div>
    </div>
  ` : '';

  const allAccounts = getStoredAccounts();
  const otherAccounts = currentUser
    ? allAccounts.filter(a => !(String(a.id) === String(currentUser.id) && a.role === currentUser.role))
    : allAccounts;

  const roleIcons = {
    student: window.ICONS.student,
    faculty: window.ICONS.faculty,
    admin: window.ICONS.admin
  };

  const accountsListHtml = otherAccounts.length > 0 ? `
    <div class="account-dropdown-section">
      <div class="account-dropdown-title">Other Active Accounts (${otherAccounts.length})</div>
      <div class="account-dropdown-list">
        ${otherAccounts.map(a => `
          <div class="account-dropdown-item">
            <div class="account-item-info" onclick="switchAccount('${a.id}', '${a.role}')" style="cursor:pointer; flex:1; display:flex; align-items:center; gap:8px;">
              <span class="account-avatar-mini" style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:6px; background:var(--bg-card); color:var(--text);">${roleIcons[a.role] || window.ICONS.user}</span>
              <div>
                <strong style="display:block; font-size:0.86rem; color:var(--text);">${esc(a.full_name)}</strong>
                <span class="meta" style="font-size:0.74rem;">@${esc(a.username)} &bull; ${a.role.toUpperCase()}</span>
              </div>
            </div>
            <div class="account-item-buttons">
              <button class="btn btn-sm ghost" onclick="switchAccount('${a.id}', '${a.role}')" style="padding:3px 8px; font-size:0.75rem;">Switch</button>
              <button class="btn btn-sm ghost" onclick="removeAccount('${a.id}', '${a.role}')" title="Sign out this account" style="padding:3px 6px; font-size:0.85rem; color:var(--bad); line-height:1;">&times;</button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  ` : '';

  const userHtml = currentUser ? `
    <div class="user-account-wrapper" style="position:relative;">
      <button class="user-pill-btn btn ghost" onclick="toggleAccountDropdown(event)" title="Account menu & switcher" style="display:flex; align-items:center; gap:8px; padding:4px 10px; border-radius:24px;">
        <span class="user-avatar">${esc(currentUser.full_name.charAt(0).toUpperCase())}</span>
        <div class="user-info" style="text-align:left;">
          <span class="user-name" style="display:block; font-weight:700; font-size:0.85rem; line-height:1.2;">${esc(currentUser.full_name)}</span>
          <span class="user-role role-badge ${currentUser.role}" style="font-size:0.68rem; padding:1px 6px;">${currentUser.role.toUpperCase()}</span>
        </div>
        <span class="dropdown-arrow" style="display:inline-flex; align-items:center; color:var(--muted); margin-left:2px;">${window.ICONS.chevronDown}</span>
      </button>

      <div id="account-dropdown" class="account-dropdown-menu" style="display:none;">
        <div class="account-dropdown-header">
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="user-avatar" style="width:36px; height:36px; font-size:1.1rem;">${esc(currentUser.full_name.charAt(0).toUpperCase())}</span>
            <div>
              <strong style="display:block; font-size:0.95rem;">${esc(currentUser.full_name)}</strong>
              <span class="meta" style="font-size:0.78rem;">@${esc(currentUser.username)} &bull; <span class="role-badge ${currentUser.role}">${currentUser.role.toUpperCase()}</span></span>
            </div>
          </div>
          <span class="active-tag">Active Account</span>
        </div>

        ${accountsListHtml}

        <div class="account-dropdown-actions">
          <button class="btn btn-sm btn-block" style="background:#5145cd; margin-bottom:8px; display:flex; align-items:center; justify-content:center; gap:6px;" onclick="showAddAccountModal()">
            ${window.ICONS.plus} Add Another Account
          </button>
          <div style="display:flex; gap:6px;">
            <button class="btn ghost btn-sm" style="flex:1; font-size:0.78rem;" onclick="removeAccount('${currentUser.id}', '${currentUser.role}')">
              Sign out of @${esc(currentUser.username)}
            </button>
            <button class="btn ghost btn-sm" style="flex:1; font-size:0.78rem; color:var(--bad);" onclick="logoutAllAccounts()">
              Sign out all
            </button>
          </div>
        </div>
      </div>
    </div>
  ` : `
    <div class="auth-pill" style="display:flex; align-items:center; gap:8px;">
      <a href="/login" class="btn btn-sm">Sign In</a>
      ${allAccounts.length > 0 ? `
        <button class="btn ghost btn-sm" onclick="showAddAccountModal()" title="Switch account" style="display:inline-flex; align-items:center; gap:6px;">
          ${window.ICONS.users} ${allAccounts.length} Active
        </button>
      ` : ''}
    </div>
  `;

  setTimeout(() => {
    if (currentUser) loadNotifications();
  }, 100);

  const sessions = getActiveSessions();
  const studentActiveBadge = sessions['student'] ? `<span class="session-active-indicator" title="Student session token active on this device">●</span>` : '';
  const facultyActiveBadge = sessions['faculty'] ? `<span class="session-active-indicator" title="Faculty session token active on this device">●</span>` : '';
  const adminActiveBadge = sessions['admin'] ? `<span class="session-active-indicator" title="Admin session token active on this device">●</span>` : '';
  const totalAccountCount = allAccounts.length;

  return `
    <header class="top-nav-bar">
      <div class="top-nav-brand">
        <a href="/" class="brand-link">
          <span class="logo">S</span>
          <div>
            <strong>Skillfolio</strong>
            <small>Student Skill Portfolio System</small>
          </div>
        </a>
      </div>
      <div class="portal-nav-chips">
        <div class="portal-chip-wrapper ${activePortal === 'student' ? 'active-wrapper' : ''}">
          <a href="/student" class="portal-chip student ${activePortal === 'student' ? 'active' : ''}">
            <span class="chip-icon">${window.ICONS.student}</span> Student Portal ${studentActiveBadge}
          </a>
          <a href="/student" target="_blank" class="portal-chip-newtab" title="Open Student Portal in new tab">${window.ICONS.external}</a>
        </div>
        <div class="portal-chip-wrapper ${activePortal === 'faculty' ? 'active-wrapper' : ''}">
          <a href="/faculty" class="portal-chip faculty ${activePortal === 'faculty' ? 'active' : ''}">
            <span class="chip-icon">${window.ICONS.faculty}</span> Faculty Portal ${facultyActiveBadge}
          </a>
          <a href="/faculty" target="_blank" class="portal-chip-newtab" title="Open Faculty Portal in new tab">${window.ICONS.external}</a>
        </div>
        <div class="portal-chip-wrapper ${activePortal === 'admin' ? 'active-wrapper' : ''}">
          <a href="/admin" class="portal-chip admin ${activePortal === 'admin' ? 'active' : ''}">
            <span class="chip-icon">${window.ICONS.admin}</span> Admin Console ${adminActiveBadge}
          </a>
          <a href="/admin" target="_blank" class="portal-chip-newtab" title="Open Admin Portal in new tab">${window.ICONS.external}</a>
        </div>
      </div>
      <div class="top-nav-user" style="display:flex; align-items:center; gap:8px;">
        ${totalAccountCount > 1 ? `
          <button class="multi-session-pill btn ghost btn-sm" onclick="toggleAccountDropdown(event)" title="Multiple accounts active. Click to switch." style="display:inline-flex; align-items:center; gap:6px;">
            ${window.ICONS.users} ${totalAccountCount} Accounts
          </button>
        ` : ''}
        <button class="theme-toggle-btn btn ghost btn-sm" onclick="toggleTheme()" title="Toggle Dark/Light Mode" id="theme-btn" style="display:flex; align-items:center; justify-content:center; padding:6px 8px;">
          ${themeIcon}
        </button>
        ${notifHtml}
        ${userHtml}
      </div>
    </header>
  `;
}

function renderPipelineTracker(pipeline) {
  if (!pipeline || !pipeline.stages) return '';

  const roleTitles = {
    student: {
      title: 'Student Competency & Verification Pipeline',
      subtitle: 'Structured 5-stage progression from skill cataloging to verified public recruiter profile',
      badgeClass: 'student'
    },
    faculty: {
      title: 'Faculty Evaluation & Endorsement Pipeline',
      subtitle: 'Academic assessment pipeline from queue intake, code auditing to institutional talent indexing',
      badgeClass: 'faculty'
    },
    admin: {
      title: 'Institutional Governance & Accreditation Pipeline',
      subtitle: 'Supervisory pipeline ensuring taxonomy compliance, security logs, and ABET/NAAC data exports',
      badgeClass: 'admin'
    }
  };
  const meta = roleTitles[pipeline.role] || {
    title: 'Workflow Pipeline',
    subtitle: 'System process and stage tracking',
    badgeClass: 'student'
  };

  const stagesHtml = pipeline.stages.map((stage) => {
    const isCompleted = stage.status === 'completed';
    const isActive = stage.status === 'active';
    const statusClass = isCompleted ? 'stage-completed' : (isActive ? 'stage-active' : 'stage-pending');
    const statusLabel = isCompleted ? 'Completed' : (isActive ? 'In Progress' : 'Pending');

    return `
      <div class="pipeline-step-card ${statusClass}">
        <div class="step-num-badge">
          <span class="step-index">0${stage.id}</span>
        </div>
        <div class="step-content">
          <div class="step-header-row">
            <h4 class="step-title">${esc(stage.title)}</h4>
            <span class="step-status-pill ${stage.status}">
              ${isCompleted ? window.ICONS.check : ''} ${statusLabel}
            </span>
          </div>
          <p class="step-desc">${esc(stage.desc)}</p>
          <div class="step-metric-badge">
            <span class="metric-icon">${window.ICONS.analytics}</span>
            <span>${esc(stage.metric)}</span>
          </div>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="pipeline-container">
      <div class="pipeline-banner">
        <div class="pipeline-header">
          <div class="pipeline-title-group">
            <span class="role-badge ${meta.badgeClass}">${pipeline.role.toUpperCase()} PIPELINE</span>
            <h2 style="margin: 8px 0 4px 0;">${esc(meta.title)}</h2>
            <p class="meta" style="margin: 0;">${esc(meta.subtitle)}</p>
          </div>
          <div class="pipeline-gauge">
            <div class="gauge-value">${pipeline.progress_pct}%</div>
            <div class="gauge-label">${pipeline.completed_stages} of ${pipeline.total_stages} Stages Done</div>
          </div>
        </div>

        <div class="pipeline-progress-track">
          <div class="pipeline-progress-fill role-${pipeline.role}" style="width: ${Math.max(5, pipeline.progress_pct)}%;"></div>
        </div>

        ${pipeline.next_step ? `
          <div class="pipeline-next-step">
            <strong>Next Recommended Action:</strong>
            <span>${esc(pipeline.next_step)}</span>
          </div>
        ` : ''}
      </div>

      <div class="pipeline-stages-grid">
        ${stagesHtml}
      </div>
    </div>
  `;
}

function renderRadarChart(radarData = [], title = "Competency Radar Profile") {
  const standardCats = ['Programming', 'Web & Design', 'Data & AI', 'Core CS', 'Soft Skills'];
  const userCats = (radarData || []).map(d => d.category);
  const categories = Array.from(new Set([...standardCats, ...userCats]));
  const dataMap = Object.fromEntries((radarData || []).map(d => [d.category, d]));

  const cx = 250, cy = 205, R = 135;
  const N = categories.length;

  // Grid concentric rings (1 to 5)
  const rings = [1, 2, 3, 4, 5].map(level => {
    const r = (level / 5) * R;
    const pts = categories.map((_, i) => {
      const angle = (2 * Math.PI * i / N) - Math.PI / 2;
      return `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;
    }).join(' ');
    return `<polygon points="${pts}" fill="${level === 5 ? '#f8fafc' : 'none'}" stroke="#cbd5e1" stroke-width="${level === 5 ? '1.5' : '1'}" stroke-dasharray="${level < 5 ? '3 3' : 'none'}" />
            <text x="${cx + 4}" y="${(cy - r + 11).toFixed(1)}" font-size="9" fill="#94a3b8" font-family="system-ui" font-weight="600">${level}</text>`;
  }).join('');

  // Spokes & labels
  const spokes = categories.map((catName, i) => {
    const angle = (2 * Math.PI * i / N) - Math.PI / 2;
    const x2 = (cx + R * Math.cos(angle)).toFixed(1);
    const y2 = (cy + R * Math.sin(angle)).toFixed(1);

    const lx = (cx + (R + 26) * Math.cos(angle)).toFixed(1);
    const ly = (cy + (R + 18) * Math.sin(angle)).toFixed(1);
    const textAnchor = Math.abs(Math.cos(angle)) < 0.2 ? 'middle' : (Math.cos(angle) > 0 ? 'start' : 'end');

    const score = dataMap[catName] ? dataMap[catName].avg_level : 0;
    const scoreBadge = score > 0 ? ` (${score}/5)` : '';

    return `
      <line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" stroke="#cbd5e1" stroke-width="1.2" />
      <text x="${lx}" y="${ly}" font-size="11" font-weight="600" fill="${score > 0 ? '#1e293b' : '#64748b'}" text-anchor="${textAnchor}" font-family="system-ui">
        ${esc(catName)}${scoreBadge}
      </text>
    `;
  }).join('');

  // Data polygon points
  const hasData = (radarData || []).some(d => d.avg_level > 0);
  let dataPolygon = '';
  let dataDots = '';

  if (hasData) {
    const dataPoints = categories.map((catName, i) => {
      const angle = (2 * Math.PI * i / N) - Math.PI / 2;
      const score = dataMap[catName] ? Math.min(5, Math.max(0, dataMap[catName].avg_level)) : 0;
      const r = (score / 5) * R;
      const px = (cx + r * Math.cos(angle)).toFixed(1);
      const py = (cy + r * Math.sin(angle)).toFixed(1);
      return { px, py, score, catName, count: dataMap[catName]?.count || 0 };
    });

    const ptsStr = dataPoints.map(p => `${p.px},${p.py}`).join(' ');

    dataPolygon = `
      <polygon points="${ptsStr}" fill="url(#radarGradient)" fill-opacity="0.5" stroke="#4f46e5" stroke-width="2.5" />
    `;

    dataDots = dataPoints.map(p => {
      if (p.score === 0) return '';
      return `
        <circle cx="${p.px}" cy="${p.py}" r="5" fill="#4f46e5" stroke="#ffffff" stroke-width="2" />
        <title>${esc(p.catName)}: ${p.score}/5 (${p.count} verified skills)</title>
      `;
    }).join('');
  }

  const emptyNotice = !hasData ? `
    <text x="${cx}" y="${cy}" text-anchor="middle" font-size="12" fill="#94a3b8" font-family="system-ui">
      No verified competencies to chart yet
    </text>
  ` : '';

  return `
    <div class="radar-chart-container" style="background:#ffffff; border:1px solid var(--line); border-radius:16px; padding:22px; box-shadow:0 2px 12px rgba(24,36,59,0.04); text-align:center;">
      <h3 style="margin:0 0 6px 0; font-size:1.15rem; color:#1e293b;">${esc(title)}</h3>
      <p class="meta" style="margin:0 0 16px 0; font-size:0.84rem;">Average verified proficiency level across academic and industry domains (Scale 1–5)</p>
      <div style="max-width:500px; margin:0 auto; width:100%;">
        <svg viewBox="0 0 500 410" style="width:100%; height:auto; display:block; overflow:visible;">
          <defs>
            <linearGradient id="radarGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#4f46e5" stop-opacity="0.7" />
              <stop offset="100%" stop-color="#06b6d4" stop-opacity="0.4" />
            </linearGradient>
          </defs>
          ${rings}
          ${spokes}
          ${dataPolygon}
          ${dataDots}
          ${emptyNotice}
        </svg>
      </div>
    </div>
  `;
}
