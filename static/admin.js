// admin.js - Dedicated Administrator Command Center Frontend
let me = null;
let cat = { categories: [], skills: [] };
let activeAdminTab = 'stats';
let inspectStudentId = null;

const NAV_ADMIN = [
  ['stats', 'Analytics', 'analytics'],
  ['users', 'User Accounts', 'users'],
  ['catalog', 'Skill Catalogue', 'catalog'],
  ['review', 'Review Queue', 'review'],
  ['students', 'Student Portfolios', 'student'],
  ['audit', 'Audit Logs', 'audit'],
  ['privacy', 'Security & System', 'privacy']
];

const LABEL = { skills: 'Skills', projects: 'Projects', certs: 'Certifications' };

async function initAdminPortal() {
  me = await getSessionUser('admin');
  $('#top-bar-container').innerHTML = renderTopBar('admin', me);

  if (!me) {
    renderAdminAuthView();
    return;
  }

  // If user is not an administrator
  if (me.role !== 'admin') {
    renderAdminAccessDenied();
    return;
  }

  try {
    cat = await api('/catalog');
  } catch (e) {
    cat = { categories: [], skills: [] };
  }

  renderAdminShell();
  await switchAdminTab('stats');
}

function renderAdminAuthView() {
  const adminAccounts = getStoredAccounts().filter(a => a.role === 'admin');
  const existingAccountsBanner = adminAccounts.length > 0 ? `
    <div class="panel" style="margin-bottom:16px; background:#f5f3ff; border-color:#ddd6fe;">
      <strong style="font-size:0.88rem; color:#6d28d9; display:block; margin-bottom:8px;">Signed-in Admin Accounts on this device:</strong>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${adminAccounts.map(a => `
          <div style="display:flex; justify-content:space-between; align-items:center; background:#ffffff; padding:6px 10px; border-radius:6px; border:1px solid #ede9fe;">
            <div>
              <strong>${esc(a.full_name)}</strong> <small class="meta">(@${esc(a.username)})</small>
            </div>
            <button class="btn btn-sm btn-admin" style="padding:3px 10px; font-size:0.75rem;" data-switch-id="${Number(a.id)}" data-switch-role="admin">Switch to Account</button>
          </div>
        `).join('')}
      </div>
    </div>
  ` : '';

  $('#root').innerHTML = `
    <div class="login">
      <div class="logo" style="background:#7c3aed">A</div>
      <h1>Admin Portal</h1>
      <p class="eyebrow" style="color:#7c3aed">INSTITUTIONAL COMMAND CENTER</p>
      <p class="meta">Sign in with system administrator credentials for user provisioning, skill catalogue governance, and audit oversight.</p>

      ${existingAccountsBanner}

      <form class="panel" onsubmit="event.preventDefault(); doAdminLogin()">
        <label>Admin Username</label>
        <input id="ad_un" required autocomplete="username" placeholder="Username (e.g. admin)">
        <label>Admin Password</label>
        <input id="ad_pw" type="password" required autocomplete="current-password" placeholder="Password (12+ characters)">
        <p style="margin-top:1.2rem; display:flex; gap:10px; align-items:center;">
          <button class="btn btn-admin">Sign In as Admin</button>
          <a href="/" class="btn ghost">Portal Hub</a>
        </p>
      </form>
    </div>
  `;
}

function renderAdminAccessDenied() {
  const adminAccounts = getStoredAccounts().filter(a => a.role === 'admin');
  $('#root').innerHTML = `
    <div style="max-width: 620px; margin: 50px auto; padding: 20px;">
      <div class="access-denied-box">
        <div style="width:48px; height:48px; border-radius:12px; background:#f5f3ff; color:#7c3aed; display:flex; align-items:center; justify-content:center; margin-bottom:12px;">${window.ICONS.admin}</div>
        <h2>Admin Command Center</h2>
        <p>You are currently active as <strong>${esc(me.full_name)}</strong> with role <strong>${esc(me.role.toUpperCase())}</strong>.</p>
        <p>To enter the Admin Portal, sign in with administrator credentials. <em>Your other active accounts will stay logged in on this device!</em></p>

        ${adminAccounts.length > 0 ? `
          <div style="margin:16px 0; padding:12px; background:#f5f3ff; border-radius:8px; border:1px solid #ddd6fe;">
            <strong style="color:#6d28d9; display:block; margin-bottom:6px;">Signed-in administrator accounts on this device:</strong>
            ${adminAccounts.map(a => `
              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px;">
                <span>${esc(a.full_name)} (@${esc(a.username)})</span>
                <button class="btn btn-admin btn-sm" data-switch-id="${Number(a.id)}" data-switch-role="admin">Switch to Admin Account</button>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div style="display:flex; gap:10px; margin-top:20px; flex-wrap:wrap;">
          <button class="btn btn-admin" onclick="renderAdminAuthView()" style="display:inline-flex; align-items:center; gap:6px;">${window.ICONS.plus} Sign In with Admin Account</button>
          <a href="/${me.role}" class="btn ghost">Return to ${me.role.toUpperCase()} Portal</a>
        </div>
      </div>
    </div>
  `;
}

function renderAdminShell() {
  $('#root').innerHTML = `
    <div class="app">
      <nav style="border-right-color: #c4b5fd;">
        <div class="brand">
          <span class="logo" style="background:#7c3aed">A</span>
          Skillfolio
          <small style="color:#a78bfa">Admin Center</small>
        </div>
        ${NAV_ADMIN.map(([k, l, iconKey]) => `
          <button data-k="${k}" onclick="switchAdminTab('${k}')" class="nav-btn">
            ${ICONS[iconKey] ? `<span class="nav-icon-svg">${ICONS[iconKey]}</span>` : ''}
            <span>${l}</span>
          </button>
        `).join('')}
        <div class="who">
          <strong>${esc(me.full_name)}</strong><br>
          <span class="role-badge admin">ADMINISTRATOR</span><br>
          <button class="btn ghost btn-sm" style="margin-top:.7rem; width:100%" onclick="doLogout()">Sign Out</button>
        </div>
      </nav>
      <div class="workspace">
        <header>
          <div>
            <strong>Administrator Command Center</strong> / <span id="admin-section-title">Analytics</span>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="role-badge admin">System Admin</span>
            <span style="font-size:0.85rem; color:var(--muted);">${esc(me.username)}</span>
          </div>
        </header>
        <main id="main">
          <div id="admin-view-content"></div>
        </main>
      </div>
    </div>
  `;
}

async function switchAdminTab(k, arg) {
  activeAdminTab = k;
  document.querySelectorAll('nav [data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === k));
  const navItem = NAV_ADMIN.find(item => item[0] === k);
  if (navItem && $('#admin-section-title')) {
    $('#admin-section-title').textContent = navItem[1];
  }
  const content = $('#admin-view-content');
  if (!content) return;
  content.innerHTML = '<div class="empty">Loading section...</div>';
  content.innerHTML = await ADMIN_VIEWS[k](arg);
}

const ADMIN_VIEWS = {
  async stats() {
    const [s, mon] = await Promise.all([api('/stats'), api('/monitor/summary').catch(() => null)]);

    return `
      <div class="hero admin-hero">
        <small>INSTITUTIONAL GOVERNANCE</small>
        <h1>Skillfolio Administrator Dashboard</h1>
        <p>Comprehensive operational metrics, user accounts, and platform health across the institution.</p>
        <div style="display:flex; gap:10px; margin-top:16px; flex-wrap:wrap;">
          <button class="btn" style="background:#ffffff; color:#2e1065;" onclick="switchAdminTab('users')">Manage Users</button>
          <button class="btn" style="background:#ffffff; color:#2e1065;" onclick="switchAdminTab('catalog')">Edit Catalogue</button>
          <button class="btn" style="background:#ffffff; color:#2e1065;" onclick="switchAdminTab('review')">Review Oversight</button>
          <button class="btn" style="background:#ffffff; color:#2e1065;" onclick="switchAdminTab('audit')">Audit Trail</button>
        </div>
      </div>

      <div class="stats">
        <div class="panel"><b style="color:#7c3aed">${s.students}</b>Registered Students</div>
        <div class="panel"><b style="color:#0d9488">${s.faculty}</b>Faculty Evaluators</div>
        <div class="panel"><b style="color:#059669">${s.skills_verified}</b>Verified Skills</div>
        <div class="panel"><b style="color:#d97706">${s.pending}</b>Submissions In Queue</div>
        <div class="panel"><b>${s.projects}</b>Total Projects</div>
        <div class="panel"><b>${s.certs}</b>Total Certifications</div>
      </div>

      <div class="panel">
        <h2>System Health &amp; Architecture</h2>
        <div class="row">
          <div><strong>Database Engine:</strong> SQLite 3 (WAL mode active, foreign keys enabled)</div>
          <div><strong>Storage Model:</strong> Private local server-side volume</div>
          <div><strong>Security:</strong> CSRF tokens, hashed 8-hour sessions, HttpOnly cookies, strict CSP</div>
          ${mon ? `<div><strong>Active Sessions:</strong> ${Number(mon.active_sessions)} (S:${Number(mon.sessions_by_role?.student || 0)} F:${Number(mon.sessions_by_role?.faculty || 0)} A:${Number(mon.sessions_by_role?.admin || 0)})</div>` : ''}
        </div>
      </div>

      <div class="panel" style="margin-top:20px;">
        <h2>Institutional Reports &amp; Accreditation Exports (CSV)</h2>
        <p class="meta">Export university-wide data for ABET, NAAC, departmental audits, or registrar reporting.</p>
        <div style="display:flex; gap:12px; margin-top:14px; flex-wrap:wrap;">
          <a class="btn btn-admin btn-sm" href="/api/export/students?account_id=${Number(me.id)}" target="_blank" style="text-decoration:none;">Export Students Roster (CSV)</a>
          <a class="btn btn-admin btn-sm" href="/api/export/skills?account_id=${Number(me.id)}" target="_blank" style="text-decoration:none;">Export Verified Skills Dataset (CSV)</a>
          <a class="btn btn-admin btn-sm" href="/api/export/audit?account_id=${Number(me.id)}" target="_blank" style="text-decoration:none;">Export Complete Audit Trail (CSV)</a>
        </div>
      </div>
    `;
  },

  async users() {
    const usersList = await api('/users');

    return `
      <h1>User Account Management</h1>
      <p class="meta">Provision and manage student, faculty, and administrator accounts.</p>

      <form class="panel" onsubmit="event.preventDefault(); addAdminUser()">
        <h3>Create New Institutional Account</h3>
        <div class="row">
          <div>
            <label>Full Name</label>
            <input id="u_fn" placeholder="e.g., Prof. Sarah Connor" required>
          </div>
          <div>
            <label>Username</label>
            <input id="u_un" placeholder="Username (3+ chars)" required>
          </div>
          <div>
            <label>Password</label>
            <input id="u_pw" type="password" placeholder="Password (12+ chars)" required>
          </div>
          <div>
            <label>Email (optional)</label>
            <input id="u_em" type="email" placeholder="user@university.edu">
          </div>
          <div>
            <label>Role</label>
            <select id="u_role">
              <option value="faculty" selected>Faculty Evaluator</option>
              <option value="student">Student</option>
              <option value="admin">Administrator</option>
            </select>
          </div>
          <div>
            <button class="btn btn-admin">Create User</button>
          </div>
        </div>
      </form>

      <div class="panel" style="margin-top:20px;">
        <h3>Registered Accounts (${usersList.length})</h3>
        <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Username</th>
              <th>Email</th>
              <th>Role</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${usersList.map(u => `
              <tr>
                <td><strong>${esc(u.full_name)}</strong></td>
                <td><code>${esc(u.username)}</code></td>
                <td>${esc(u.email || '—')}</td>
                <td><span class="role-badge ${esc(u.role)}">${esc(u.role.toUpperCase())}</span></td>
                <td>
                  <div style="display:flex; gap:6px;">
                    <button class="btn ghost btn-sm" data-reset-uid="${Number(u.id)}" data-reset-un="${esc(u.username)}" onclick="promptResetPassword(this.dataset.resetUid, this.dataset.resetUn)" style="display:inline-flex; align-items:center; gap:4px;">${window.ICONS.key} Reset PW</button>
                    ${u.id === me.id ? '<span class="meta" style="align-self:center;">(You)</span>' : `
                      <button class="btn ghost btn-sm no" data-del-uid="${Number(u.id)}" data-del-un="${esc(u.username)}" onclick="deleteAdminUser(this.dataset.delUid, this.dataset.delUn)">Delete</button>
                    `}
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table></div>
      </div>
    `;
  },

  async catalog() {
    cat = await api('/catalog');

    return `
      <h1>Skill Taxonomy & Catalogue</h1>
      <p class="meta">Configure institutional categories and define approved skills for student self-reporting and verification.</p>

      <div class="row">
        <form class="panel" onsubmit="event.preventDefault(); addAdminCategory()" style="flex:1">
          <h3>Create New Category</h3>
          <label>Category Name</label>
          <input id="c_name" placeholder="e.g., Cloud & DevOps" required>
          <p style="margin-top:12px;"><button class="btn btn-admin">Add Category</button></p>
        </form>

        <form class="panel" onsubmit="event.preventDefault(); addAdminSkill()" style="flex:2">
          <h3>Add Skill to Category</h3>
          <div class="row">
            <div style="flex:1">
              <label>Skill Name</label>
              <input id="k_name" placeholder="e.g., Kubernetes" required>
            </div>
            <div style="flex:1">
              <label>Category</label>
              <select id="k_cat">
                ${cat.categories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}
              </select>
            </div>
          </div>
          <p style="margin-top:12px;"><button class="btn btn-admin">Add Skill</button></p>
        </form>
      </div>

      <h2 style="margin-top:28px;">Current Taxonomy</h2>
      ${cat.categories.map(c => {
      const skillsInCat = cat.skills.filter(s => s.category_id === c.id);
      return `
          <div class="panel" style="margin-bottom:14px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <h3 style="margin:0; color:#6d28d9;">${esc(c.name)}</h3>
              <span class="meta">${skillsInCat.length} skills</span>
            </div>
            <div style="margin-top:10px; display:flex; flex-wrap:wrap; gap:8px;">
              ${skillsInCat.map(s => `<span class="badge" style="background:#ede9fe; color:#6d28d9; border:none; padding:4px 10px;">${esc(s.name)}</span>`).join('') || '<span class="meta">No skills defined yet in this category.</span>'}
            </div>
          </div>
        `;
    }).join('')}
    `;
  },

  async review() {
    const all = await Promise.all(['skills', 'projects', 'certs'].map(k => api('/items/' + k + '?status=Pending')));
    const total = all.reduce((a, b) => a + b.length, 0);

    return `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
        <h1 style="margin:0">Supervisory Review Queue</h1>
        <span class="role-badge admin" style="font-size:0.85rem; padding:4px 12px;">${total} Items Awaiting Review</span>
      </div>
      <p class="meta">Super-admin review queue for pending submissions across all student accounts.</p>

      ${total === 0 ? '<div class="empty">No submissions pending review.</div>' : ''}

      ${['skills', 'projects', 'certs'].map((k, i) => all[i].length ? `
        <h2 style="margin-top:24px; color:#6d28d9;">${LABEL[k]} (${all[i].length})</h2>
        ${all[i].map(r => `
          <div class="card ${r.status}">
            <div>
              <div style="font-size:0.82rem; font-weight:700; color:#7c3aed; text-transform:uppercase; margin-bottom:4px;">
                Student: ${esc(r.student || 'Unknown')}
              </div>
              <h3 style="margin:0 0 4px 0;">${esc(r.title)}</h3>
              <div class="meta">${k === 'skills' ? `${esc(r.category)} · Level ${r.level}/5 · ${esc(r.evidence)}` : esc(r.tech || r.issuer)}</div>
            </div>
            <div><span class="badge">${r.status}</span></div>
            <div class="actions" style="margin-top:10px;">
              <input id="ad_rm_${k}_${r.id}" placeholder="Admin review remarks (required for rejection)" style="flex:1">
              <button class="btn btn-admin ok" onclick="adminVerify('${k}', ${r.id}, 'Verified')">Verify</button>
              <button class="btn no" onclick="adminVerify('${k}', ${r.id}, 'Rejected')">Reject</button>
            </div>
          </div>
        `).join('')}
      ` : '').join('')}
    `;
  },

  async students() {
    const list = await api('/students');
    return `
      <h1>Student Portfolios Directory</h1>
      <p class="meta">Overview of all student portfolios and verified achievements.</p>

      <div class="panel">
        <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Student Name</th>
              <th>Email</th>
              <th>Verified Skills</th>
              <th>Projects</th>
              <th>Certifications</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${list.map(s => `
              <tr>
                <td><strong>${esc(s.full_name)}</strong></td>
                <td>${esc(s.email || '—')}</td>
                <td><strong style="color:var(--ok)">${s.verified_skills}</strong></td>
                <td>${s.projects}</td>
                <td>${s.certs}</td>
                <td>
                  <a class="btn btn-admin btn-sm" href="/api/portfolio/${Number(s.id)}/pdf?account_id=${Number(me.id)}" target="_blank">Download PDF</a>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table></div>
      </div>
    `;
  },

  async audit() {
    const rows = await api('/audit');
    return `
      <h1>Audit Trail & Institutional Review History</h1>
      <p class="meta">Tamper-evident log of verification actions, reviewer assignments, and timestamps.</p>
      <div class="panel">
        ${rows.length ? `<div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Log ID</th>
                <th>Timestamp</th>
                <th>Actor (User ID)</th>
                <th>Action</th>
                <th>Subject Item</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(r => `
                <tr>
                  <td>#${Number(r.id)}</td>
                  <td>${esc(r.created_at)}</td>
                  <td>User #${Number(r.actor)}</td>
                  <td><span class="badge" style="color:${r.action === 'Verified' ? 'var(--ok)' : 'var(--bad)'}">${esc(r.action)}</span></td>
                  <td><code>${esc(r.subject)}</code></td>
                </tr>
              `).join('')}
            </tbody>
          </table></div>
        ` : '<div class="empty">No audit records logged yet.</div>'}
      </div>
    `;
  },

  async privacy() {
    const d = await api('/privacy');
    return `
      <h1>System Security & Privacy Settings</h1>
      <p class="meta">Infrastructure, encryption, and institutional compliance standards.</p>
      ${Object.entries(d).map(([k, v]) => `
        <div class="panel">
          <h3 style="text-transform:capitalize; margin-bottom:6px;">${esc(k)}</h3>
          <p style="margin:0; line-height:1.6;">${esc(v)}</p>
        </div>
      `).join('')}
    `;
  }
};

window.doAdminLogin = run(async () => {
  me = await api('/login', 'POST', { username: val('ad_un'), password: val('ad_pw') });
  if (me && me.id) {
    addOrUpdateAccount(me);
  }
  toast(`Signed in as ${me.full_name}.`);
  await initAdminPortal();
});

window.addAdminUser = run(async () => {
  await api('/users', 'POST', {
    full_name: val('u_fn'),
    username: val('u_un'),
    password: val('u_pw'),
    email: val('u_em'),
    role: val('u_role')
  });
  toast('User account created successfully.');
  await switchAdminTab('users');
});

window.deleteAdminUser = run(async (id, username) => {
  if (confirm(`Permanently delete account for "${username}" and all related data?`)) {
    await api(`/users/${id}`, 'DELETE');
    toast('User deleted.');
    await switchAdminTab('users');
  }
});

window.promptResetPassword = run(async (uid, username) => {
  const newPw = prompt(`Enter new password for account "${username}" (minimum 12 characters):`);
  if (!newPw) return;
  if (newPw.length < 12) {
    toast('Password must be at least 12 characters.', true);
    return;
  }
  await api(`/users/${uid}/reset-password`, 'POST', { password: newPw });
  toast(`Password for user "${username}" has been reset successfully!`);
});

window.addAdminCategory = run(async () => {
  await api('/categories', 'POST', { name: val('c_name') });
  toast('Category added to taxonomy.');
  await switchAdminTab('catalog');
});

window.addAdminSkill = run(async () => {
  await api('/skills', 'POST', { name: val('k_name'), category_id: val('k_cat') });
  toast('Skill added to category.');
  await switchAdminTab('catalog');
});

window.adminVerify = run(async (kind, id, status) => {
  const remarks = val(`ad_rm_${kind}_${id}`);
  if (status === 'Rejected' && !remarks.trim()) {
    toast('Please enter a remark explaining the rejection.', true);
    return;
  }
  await api(`/verify/${kind}/${id}`, 'POST', { status, remarks });
  toast(status === 'Verified' ? 'Item verified by administrator.' : 'Item rejected.');
  await switchAdminTab('review');
});

// Initialize on load
initAdminPortal();
