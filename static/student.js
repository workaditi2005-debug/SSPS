// student.js - Dedicated Student Portal Frontend
let me = null;
let cat = { categories: [], skills: [] };
let activeTab = 'overview';

const NAV_STUDENT = [
  ['overview', 'Overview', 'analytics'],
  ['pipeline', 'Verification Pipeline', 'pipeline'],
  ['skills', 'Competencies', 'skills'],
  ['projects', 'Projects', 'projects'],
  ['certs', 'Certifications', 'certs'],
  ['portfolio', 'Verified Portfolio', 'portfolio'],
  ['privacy', 'Privacy & Data', 'privacy']
];

const FIELDS = {
  projects: [
    ['title', 'Project Title', 'text', 'e.g., Distributed Key-Value Store'],
    ['tech', 'Tech Stack / Tools', 'text', 'e.g., Python, SQLite, Docker'],
    ['link', 'Repository or Live Demo Link (optional)', 'url', 'https://github.com/...'],
    ['description', 'Project Description / Key Highlights', 'area', 'Explain your role and implementation details...']
  ],
  certs: [
    ['title', 'Certificate Title', 'text', 'e.g., AWS Certified Cloud Practitioner'],
    ['issuer', 'Issuing Organization', 'text', 'e.g., Amazon Web Services'],
    ['issued_on', 'Date Issued', 'date', ''],
    ['link', 'Credential Verification URL (optional)', 'url', 'https://...']
  ]
};

async function initStudentPortal() {
  me = await getSessionUser('student');
  $('#top-bar-container').innerHTML = renderTopBar('student', me);

  if (!me) {
    renderStudentAuthView(false);
    return;
  }

  // If user is not student or admin
  if (me.role !== 'student' && me.role !== 'admin') {
    renderAccessDenied();
    return;
  }

  try {
    cat = await api('/catalog');
  } catch (e) {
    cat = { categories: [], skills: [] };
  }

  renderStudentShell();
  await switchTab('overview');
}

function renderStudentAuthView(isRegister = false) {
  const studentAccounts = getStoredAccounts().filter(a => a.role === 'student');
  const existingAccountsBanner = studentAccounts.length > 0 ? `
    <div class="panel" style="margin-bottom:16px; background:#eff6ff; border-color:#bfdbfe;">
      <strong style="font-size:0.88rem; color:#1e40af; display:block; margin-bottom:8px;">Signed-in Student Accounts on this device:</strong>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${studentAccounts.map(a => `
          <div style="display:flex; justify-content:space-between; align-items:center; background:#ffffff; padding:6px 10px; border-radius:6px; border:1px solid #dbeafe;">
            <div>
              <strong>${esc(a.full_name)}</strong> <small class="meta">(@${esc(a.username)})</small>
            </div>
            <button class="btn btn-sm btn-student" style="padding:3px 10px; font-size:0.75rem;" data-switch-id="${Number(a.id)}" data-switch-role="student">Switch to Account</button>
          </div>
        `).join('')}
      </div>
    </div>
  ` : '';

  $('#root').innerHTML = `
    <div class="login">
      <div class="logo" style="background:#2563eb">S</div>
      <h1>Student Portal</h1>
      <p class="eyebrow" style="color:#2563eb">STUDENT SKILLFOLIO SYSTEM</p>
      <p class="meta">${isRegister ? 'Register your institutional student account to start building your verified portfolio.' : 'Sign in to access your skills, projects, and certifications.'}</p>

      ${existingAccountsBanner}

      <div class="portal-tabs">
        <button class="portal-tab-btn ${!isRegister ? 'active' : ''}" onclick="renderStudentAuthView(false)">Sign In</button>
        <button class="portal-tab-btn ${isRegister ? 'active' : ''}" onclick="renderStudentAuthView(true)">Register New Student</button>
      </div>

      <form class="panel" onsubmit="event.preventDefault(); ${isRegister ? 'doStudentRegister()' : 'doStudentLogin()'}">
        ${isRegister ? `
          <label>Full Name</label>
          <input id="st_fn" placeholder="e.g., Alex Johnson" required>
          <label>Student Institutional Email</label>
          <input id="st_em" type="email" placeholder="alex@university.edu" required>
        ` : ''}
        <label>Username</label>
        <input id="st_un" required autocomplete="username" placeholder="Username (3+ characters)">
        <label>Password</label>
        <input id="st_pw" type="password" required autocomplete="current-password" placeholder="Password (12+ characters)">
        <p style="margin-top:1.2rem; display:flex; gap:10px; align-items:center;">
          <button class="btn btn-student">${isRegister ? 'Create Student Account' : 'Sign In as Student'}</button>
          <a href="/" class="btn ghost">Portal Hub</a>
        </p>
      </form>
    </div>
  `;
}

function renderAccessDenied() {
  const studentAccounts = getStoredAccounts().filter(a => a.role === 'student');
  $('#root').innerHTML = `
    <div style="max-width: 620px; margin: 50px auto; padding: 20px;">
      <div class="access-denied-box">
        <div style="width:48px; height:48px; border-radius:12px; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; margin-bottom:12px;">${window.ICONS.student}</div>
        <h2>Student Workspace Sign In</h2>
        <p>You are currently active as <strong>${esc(me.full_name)}</strong> with role <strong>${esc(me.role.toUpperCase())}</strong>.</p>
        <p>To enter the Student Portal, sign in with your student credentials. <em>Your ${me.role} session will remain active in the background!</em></p>

        ${studentAccounts.length > 0 ? `
          <div style="margin:16px 0; padding:12px; background:#eff6ff; border-radius:8px; border:1px solid #bfdbfe;">
            <strong style="color:#1d4ed8; display:block; margin-bottom:6px;">Signed-in student accounts on this device:</strong>
            ${studentAccounts.map(a => `
              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px;">
                <span>${esc(a.full_name)} (@${esc(a.username)})</span>
                <button class="btn btn-student btn-sm" data-switch-id="${Number(a.id)}" data-switch-role="student">Switch to this Student Account</button>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div style="display:flex; gap:10px; margin-top:20px; flex-wrap:wrap;">
          <button class="btn btn-student" onclick="renderStudentAuthView(false)" style="display:inline-flex; align-items:center; gap:6px;">${window.ICONS.plus} Sign In with Student Account</button>
          <button class="btn ghost" onclick="renderStudentAuthView(true)">Register New Student</button>
          <a href="/${me.role}" class="btn ghost">Return to ${me.role.toUpperCase()} Portal</a>
        </div>
      </div>
    </div>
  `;
}

function renderStudentShell() {
  const adminNotice = me.role === 'admin' ? `
    <div class="portal-switch-banner" style="background:#ede9fe; border-color:#c4b5fd; color:#5b21b6;">
      <span><strong>Admin View:</strong> You are previewing the Student Portal as Administrator.</span>
      <a href="/admin" class="btn btn-admin btn-sm">Return to Admin Console</a>
    </div>
  ` : '';

  $('#root').innerHTML = `
    <div class="app">
      <nav style="border-right-color: var(--border);">
        <div class="brand">
          <span class="logo" style="background:#2563eb">S</span>
          Skillfolio
          <small style="color:#60a5fa">Student Workspace</small>
        </div>
        ${NAV_STUDENT.map(([k, l, ic]) => `
          <button data-k="${k}" onclick="switchTab('${k}')" class="nav-btn" style="display:flex; align-items:center; gap:10px;">
            <span class="nav-icon" style="display:inline-flex; align-items:center;">${window.ICONS[ic] || ''}</span>
            <span>${l}</span>
          </button>
        `).join('')}
        <div class="who">
          <strong>${esc(me.full_name)}</strong><br>
          <span class="role-badge student">STUDENT</span><br>
          <button class="btn ghost btn-sm" style="margin-top:.7rem; width:100%" onclick="doLogout()">Sign Out</button>
        </div>
      </nav>
      <div class="workspace">
        <header>
          <div>
            <strong>Student Workspace</strong> / <span id="current-section-title">Overview</span>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="role-badge student">Verified Student</span>
            <span style="font-size:0.85rem; color:var(--muted);">${esc(me.email || me.username)}</span>
          </div>
        </header>
        <main id="main">
          ${adminNotice}
          <div id="student-view-content"></div>
        </main>
      </div>
    </div>
  `;
}

async function switchTab(k) {
  activeTab = k;
  document.querySelectorAll('nav [data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === k));
  const navItem = NAV_STUDENT.find(item => item[0] === k);
  if (navItem && $('#current-section-title')) {
    $('#current-section-title').textContent = navItem[1];
  }
  const content = $('#student-view-content');
  if (!content) return;
  content.innerHTML = '<div class="empty">Loading section...</div>';
  content.innerHTML = await VIEWS[k]();
}

function studentCard(kind, r) {
  const meta = kind === 'skills'
    ? `${esc(r.category)} · ${levelBar(r.level)} ${esc(r.evidence)}`
    : kind === 'projects'
      ? esc(r.tech)
      : esc([r.issuer, r.issued_on].filter(Boolean).join(', '));

  const extra = kind === 'projects' && r.description ? `<div class="meta" style="margin-top:6px;">${esc(r.description)}</div>` : '';
  const link = /^https?:\/\//i.test(r.link || '') ? ` · <a href="${esc(r.link)}" target="_blank" rel="noopener">External Link ↗</a>` : '';

  return `
    <div class="card ${r.status}">
      <div>
        <h3>${esc(r.title)}</h3>
        <div class="meta">${meta}${link}</div>
        ${extra}
      </div>
      <div>
        <span class="badge">${esc(r.status)}</span>
      </div>
      ${r.remarks ? `<div class="remark"><strong>Faculty Remark:</strong> ${esc(r.remarks)}</div>` : ''}
      <div class="actions">
        <button class="btn ghost btn-sm" onclick="deleteStudentItem('${kind}', ${r.id})">Delete</button>
      </div>
    </div>
  `;
}

const section = (title, html, count) => `
  <h2>${title}</h2>
  ${count ? html : '<div class="empty">No entries found yet. Submit one below.</div>'}
`;

const VIEWS = {
  async pipeline() {
    const pipe = await api('/pipeline/student');
    return `
      ${renderPipelineTracker(pipe)}
      <div class="panel" style="margin-top:24px;">
        <h3>Pipeline Action Shortcuts</h3>
        <p class="meta">Advance your submissions through each verification stage:</p>
        <div style="display:flex; gap:12px; flex-wrap:wrap; margin-top:14px;">
          <button class="btn btn-student" onclick="switchTab('skills')">Stage 1: Add / Self-Assess Skills</button>
          <button class="btn ghost" onclick="switchTab('projects')">Stage 2: Submit Project Repositories</button>
          <button class="btn ghost" onclick="switchTab('certs')">Stage 2: Submit Certifications</button>
          <button class="btn ghost" onclick="switchTab('portfolio')">Stage 4 & 5: Public Portfolio & Recruiter Link</button>
        </div>
      </div>
    `;
  },

  async overview() {
    const [all, pipe] = await Promise.all([
      Promise.all(['skills', 'projects', 'certs'].map(k => api('/items/' + k))),
      api('/pipeline/student').catch(() => null)
    ]);
    const rows = all.flat();
    const verified = rows.filter(x => x.status === 'Verified').length;
    const pending = rows.filter(x => x.status === 'Pending').length;
    const rejected = rows.filter(x => x.status === 'Rejected').length;

    const pipelineWidget = pipe ? `
      <div style="margin-top: 24px;">
        ${renderPipelineTracker(pipe)}
      </div>
    ` : '';

    return `
      <div class="hero student-hero">
        <small>STUDENT PORTFOLIO DASHBOARD</small>
        <h1>Welcome, ${esc(me.full_name)}</h1>
        <p>Build, manage, and verify your institutional skills, projects, and credentials in one credible record.</p>
        <div style="display:flex; gap:10px; margin-top:16px; flex-wrap:wrap;">
          <button class="btn" style="background:#ffffff; color:#1e3a8a; display:inline-flex; align-items:center; gap:6px;" onclick="switchTab('pipeline')">${window.ICONS.pipeline} Track Pipeline</button>
          <button class="btn" style="background:#ffffff; color:#1e3a8a; display:inline-flex; align-items:center; gap:6px;" onclick="switchTab('skills')">${window.ICONS.plus} Add Skill</button>
          <button class="btn" style="background:#ffffff; color:#1e3a8a; display:inline-flex; align-items:center; gap:6px;" onclick="switchTab('projects')">${window.ICONS.plus} Add Project</button>
          <button class="btn" style="background:#ffffff; color:#1e3a8a; display:inline-flex; align-items:center; gap:6px;" onclick="switchTab('certs')">${window.ICONS.plus} Add Certification</button>
          <button class="btn" style="background:#ffffff; color:#1e3a8a; display:inline-flex; align-items:center; gap:6px;" onclick="switchTab('portfolio')">${window.ICONS.portfolio} View Portfolio</button>
        </div>
      </div>

      <div class="stats">
        <div class="panel"><b>${rows.length}</b>Total Submissions</div>
        <div class="panel"><b style="color:var(--ok)">${verified}</b>Verified & Endorsed</div>
        <div class="panel"><b style="color:var(--amber)">${pending}</b>In Faculty Review</div>
        <div class="panel"><b style="color:var(--bad)">${rejected}</b>Needs Revision</div>
      </div>

      ${pipelineWidget}

      <div class="panel" style="margin-top:20px;">
        <h2>Portfolio Status & Next Steps</h2>
        <p>Faculty members review submissions in their evaluation queue. Keep your links and evidence up to date.</p>
        <div style="display:flex; gap:12px; margin-top:14px; flex-wrap:wrap;">
          <a class="btn btn-student" href="/api/portfolio/${Number(me.id)}/pdf?account_id=${Number(me.id)}" target="_blank" style="display:inline-flex; align-items:center; gap:6px;">${window.ICONS.download} Download Verified PDF</a>
          <button class="btn ghost" onclick="switchTab('portfolio')">Preview Portfolio Page</button>
        </div>
      </div>
    `;
  },

  async skills() {
    const rows = await api('/items/skills');
    const opts = cat.categories.map(c => `
      <optgroup label="${esc(c.name)}">
        ${cat.skills.filter(s => s.category_id === c.id).map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}
      </optgroup>
    `).join('');

    return `
      <h1>My Skills</h1>
      <p class="meta">Select skills from the institutional taxonomy, rate your competency, and provide evidence for faculty review.</p>

      <form class="panel" onsubmit="event.preventDefault(); addStudentSkill()">
        <h3>Add a New Skill</h3>
        <div class="row">
          <div style="flex:2">
            <label>Select Skill</label>
            <select id="st_skill_id" required>
              ${opts || '<option value="">No skills available in catalogue</option>'}
            </select>
          </div>
          <div>
            <label>Self-Assessed Level (1-5)</label>
            <select id="st_level">
              <option value="1">Level 1 - Novice / Foundations</option>
              <option value="2">Level 2 - Beginner</option>
              <option value="3" selected>Level 3 - Competent / Working Knowledge</option>
              <option value="4">Level 4 - Proficient</option>
              <option value="5">Level 5 - Expert / Advanced</option>
            </select>
          </div>
          <div style="flex:3">
            <label>Evidence & Context (Project link, coursework, repository)</label>
            <input id="st_evidence" placeholder="e.g., Implemented in CS301 project; github.com/..." required>
          </div>
          <div>
            <button class="btn btn-student">Submit Skill</button>
          </div>
        </div>
      </form>

      ${section('Submitted Skills', rows.map(r => studentCard('skills', r)).join(''), rows.length)}
    `;
  },

  async projects() {
    return renderStudentItemsView('projects', 'Project');
  },

  async certs() {
    return renderStudentItemsView('certs', 'Certification');
  },

  async portfolio() {
    const d = await api('/portfolio/' + me.id);
    const verifiedSkills = d.skills.filter(s => s.status === 'Verified');
    const verifiedProjects = d.projects.filter(p => p.status === 'Verified');
    const verifiedCerts = d.certs.filter(c => c.status === 'Verified');

    // Calculate category competency breakdown for radar chart
    const catMap = {};
    verifiedSkills.forEach(s => {
      if (!catMap[s.category]) catMap[s.category] = [];
      catMap[s.category].push(s.level);
    });
    const radar = Object.entries(catMap).map(([category, levels]) => ({
      category,
      avg_level: Number((levels.reduce((a, b) => a + b, 0) / levels.length).toFixed(1)),
      count: levels.length
    }));

    const publicUrl = `${window.location.origin}/p/${encodeURIComponent(me.username)}`;

    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px;">
        <div>
          <h1 style="margin:0">${esc(d.user.full_name)}</h1>
          <p class="meta" style="margin:4px 0 0;">Official Institutional Skill Portfolio · ${esc(d.user.email || 'No email provided')}</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <a class="btn ghost" href="/p/${encodeURIComponent(me.username)}" target="_blank" style="text-decoration:none; display:inline-flex; align-items:center; gap:6px;">
            View Public Recruiter Page ${window.ICONS.external}
          </a>
          <a class="btn btn-student" href="/api/portfolio/${Number(me.id)}/pdf?account_id=${Number(me.id)}" target="_blank" style="text-decoration:none; display:inline-flex; align-items:center; gap:8px;">
            <span>${window.ICONS.download}</span> Download Official Verified PDF
          </a>
        </div>
      </div>

      <!-- Recruiter Shareable Link Banner -->
      <div class="panel" style="margin-top:20px; border:1px solid #c7d2fe; border-left:6px solid #2563eb; border-radius:14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div>
            <span class="role-badge" style="background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; margin-bottom:4px;">RECRUITER SHARE LINK</span>
            <h3 style="margin:4px 0 2px 0;">Shareable Public Portfolio URL ${me.is_public ? '<span class="badge Verified" style="margin-left:6px;">Public Enabled</span>' : '<span class="badge Pending" style="margin-left:6px;">Private (Off by Default)</span>'}</h3>
            <p class="meta" style="margin:0;">${me.is_public ? 'Recruiters can access your verified credentials and competency radar without logging in.' : 'Public sharing is currently disabled. Enable it in Privacy &amp; Data to make this link live.'}</p>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${!me.is_public ? `<button class="btn btn-sm ghost" onclick="switchTab('privacy')">Privacy Settings</button>` : ''}
            <button class="btn btn-student btn-sm" data-copy-url="${esc(publicUrl)}" onclick="copyMyPublicLink(this.dataset.copyUrl)" style="display:inline-flex; align-items:center; gap:6px;">${window.ICONS.share} Copy Recruiter Link</button>
            <a href="/p/${encodeURIComponent(me.username)}" target="_blank" class="btn ghost btn-sm" style="display:inline-flex; align-items:center; gap:4px;">Open Page ${window.ICONS.external}</a>
          </div>
        </div>
        <div style="margin-top:12px; background:var(--ink); padding:8px 12px; border-radius:8px; border:1px solid var(--line); font-family:monospace; font-size:0.88rem; color:var(--text); word-break:break-all;">
          ${esc(publicUrl)}
        </div>
      </div>

      <!-- Verified Record Summary KPIs -->
      <div class="panel" style="margin-top:20px; background:linear-gradient(135deg, #eff6ff, #ffffff); border-color:#bfdbfe;">
        <h3>Verified Record Summary</h3>
        <p>This view displays your verified achievements that appear on your official institutional PDF export and public recruiter profile.</p>
        <div style="display:flex; gap:24px; margin-top:12px; flex-wrap:wrap;">
          <div><strong style="font-size:1.6rem; color:#2563eb">${verifiedSkills.length}</strong> <span class="meta">Verified Skills</span></div>
          <div><strong style="font-size:1.6rem; color:#0d9488">${verifiedProjects.length}</strong> <span class="meta">Verified Projects</span></div>
          <div><strong style="font-size:1.6rem; color:#7c3aed">${verifiedCerts.length}</strong> <span class="meta">Verified Certifications</span></div>
          <div><strong style="font-size:1.6rem; color:#ea580c">${radar.length}</strong> <span class="meta">Competency Domains</span></div>
        </div>
      </div>

      <!-- Competency Radar Chart -->
      <div style="margin:24px 0;">
        ${renderRadarChart(radar, "My Competency Radar Profile")}
      </div>

      <h2>Verified Skills (${verifiedSkills.length})</h2>
      ${verifiedSkills.length ? verifiedSkills.map(r => studentCard('skills', r)).join('') : '<div class="empty">No verified skills yet. Faculty must approve submitted skills first.</div>'}

      <h2>Verified Projects (${verifiedProjects.length})</h2>
      ${verifiedProjects.length ? verifiedProjects.map(r => studentCard('projects', r)).join('') : '<div class="empty">No verified projects yet.</div>'}

      <h2>Verified Certifications (${verifiedCerts.length})</h2>
      ${verifiedCerts.length ? verifiedCerts.map(r => studentCard('certs', r)).join('') : '<div class="empty">No verified certifications yet.</div>'}
    `;
  },

  async privacy() {
    const [d, meNow] = await Promise.all([api('/privacy'), api('/me')]);
    if (meNow) me = meNow;
    return `
      <h1>Privacy & Data Rights</h1>
      <p class="meta">How your portfolio data and educational records are managed and protected.</p>
      <div class="panel">
        <h3 style="margin-bottom:8px;">Public Portfolio Sharing Controls</h3>
        <p class="meta" style="margin:0 0 14px 0;">Control whether your public portfolio URL (<code>/p/${esc(me.username)}</code>) and email address are visible to recruiters.</p>
        <div style="display:flex; gap:20px; flex-wrap:wrap; align-items:center;">
          <label style="display:inline-flex; align-items:center; gap:8px; cursor:pointer; font-weight:600;">
            <input type="checkbox" id="priv_is_public" ${me.is_public ? 'checked' : ''} onchange="savePrivacySettings()" style="width:18px; height:18px; cursor:pointer;">
            Enable Public Portfolio Link
          </label>
          <label style="display:inline-flex; align-items:center; gap:8px; cursor:pointer; font-weight:600;">
            <input type="checkbox" id="priv_show_email" ${me.show_email ? 'checked' : ''} onchange="savePrivacySettings()" style="width:18px; height:18px; cursor:pointer;">
            Show Email on Public Portfolio &amp; PDF
          </label>
        </div>
      </div>
      ${Object.entries(d).map(([k, v]) => `
        <div class="panel">
          <h3 style="text-transform:capitalize; margin-bottom:6px;">${esc(k)}</h3>
          <p style="margin:0; line-height:1.6;">${esc(v)}</p>
        </div>
      `).join('')}
    `;
  }
};

async function renderStudentItemsView(kind, singularLabel) {
  const rows = await api('/items/' + kind);
  const fields = FIELDS[kind];

  return `
    <h1>My ${singularLabel}s</h1>
    <p class="meta">Add ${singularLabel.toLowerCase()} entries with relevant links for faculty verification.</p>

    <form class="panel" onsubmit="event.preventDefault(); addStudentItem('${kind}')">
      <h3>Add New ${singularLabel}</h3>
      <div class="row">
        ${fields.map(([id, label, type, placeholder]) => `
          <div style="${type === 'area' ? 'flex-basis:100%' : 'flex:1 1 220px'}">
            <label>${label}</label>
            ${type === 'area'
      ? `<textarea id="st_${id}" placeholder="${placeholder || ''}" rows="3"></textarea>`
      : `<input id="st_${id}" type="${type || 'text'}" placeholder="${placeholder || ''}" ${id === 'title' ? 'required' : ''}>`
    }
          </div>
        `).join('')}
        <div style="flex-basis:100%; margin-top:10px;">
          <button class="btn btn-student">Add ${singularLabel}</button>
        </div>
      </div>
    </form>

    ${section('Your ' + singularLabel + 's', rows.map(r => studentCard(kind, r)).join(''), rows.length)}
  `;
}

window.doStudentLogin = run(async () => {
  me = await api('/login', 'POST', { username: val('st_un'), password: val('st_pw') });
  if (me && me.id) {
    addOrUpdateAccount(me);
  }
  toast(`Signed in as ${me.full_name}.`);
  await initStudentPortal();
});

window.doStudentRegister = run(async () => {
  const regUser = await api('/register', 'POST', {
    full_name: val('st_fn'),
    email: val('st_em'),
    username: val('st_un'),
    password: val('st_pw')
  });
  if (regUser && regUser.id) {
    addOrUpdateAccount(regUser);
  }
  toast('Student account registered successfully!');
  await initStudentPortal();
});

window.addStudentSkill = run(async () => {
  await api('/items/skills', 'POST', {
    skill_id: val('st_skill_id'),
    level: val('st_level'),
    evidence: val('st_evidence')
  });
  toast('Skill submitted for faculty review.');
  await switchTab('skills');
});

window.addStudentItem = run(async kind => {
  const fields = FIELDS[kind].map(f => f[0]);
  const payload = Object.fromEntries(fields.map(i => [i, val('st_' + i)]));
  await api('/items/' + kind, 'POST', payload);
  toast(kind === 'projects' ? 'Project submitted.' : 'Certification submitted.');
  await switchTab(kind);
});

window.deleteStudentItem = run(async (kind, id) => {
  if (confirm('Are you sure you want to delete this entry?')) {
    await api(`/items/${kind}/${id}`, 'DELETE');
    toast('Item deleted.');
    await switchTab(activeTab);
  }
});

window.savePrivacySettings = run(async () => {
  const is_public = !!$('#priv_is_public')?.checked;
  const show_email = !!$('#priv_show_email')?.checked;
  const res = await api('/privacy', 'POST', { is_public, show_email });
  if (me) {
    me.is_public = res.is_public;
    me.show_email = res.show_email;
  }
  toast('Privacy preferences updated.');
});

window.copyMyPublicLink = function (url) {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(() => {
      toast('Recruiter portfolio link copied to clipboard!');
    }).catch(() => {
      prompt('Copy your public portfolio link:', url);
    });
  } else {
    prompt('Copy your public portfolio link:', url);
  }
};

// Initialize on load
initStudentPortal();
