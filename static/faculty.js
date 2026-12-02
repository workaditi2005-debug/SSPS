// faculty.js - Dedicated Faculty Portal Frontend
let me = null;
let cat = { categories: [], skills: [] };
let activeTab = 'overview';
let viewingStudentId = null;

const NAV_FACULTY = [
  ['overview', 'Overview', 'analytics'],
  ['pipeline', 'Evaluation Pipeline', 'pipeline'],
  ['review', 'Review Queue', 'review'],
  ['students', 'Student Directory', 'users'],
  ['audit', 'Audit Logs', 'audit'],
  ['privacy', 'Evaluation Policy', 'privacy']
];

const LABEL = { skills: 'Skills', projects: 'Projects', certs: 'Certifications' };

async function initFacultyPortal() {
  me = await getSessionUser('faculty');
  $('#top-bar-container').innerHTML = renderTopBar('faculty', me);

  if (!me) {
    renderFacultyAuthView();
    return;
  }

  // If user is a student trying to access faculty portal
  if (me.role === 'student') {
    renderFacultyAccessDenied();
    return;
  }

  try {
    cat = await api('/catalog');
  } catch (e) {
    cat = { categories: [], skills: [] };
  }

  renderFacultyShell();
  await switchFacultyTab('overview');
}

function renderFacultyAuthView() {
  const facAccounts = getStoredAccounts().filter(a => a.role === 'faculty');
  const existingAccountsBanner = facAccounts.length > 0 ? `
    <div class="panel" style="margin-bottom:16px; background:#f0fdfa; border-color:#99f6e4;">
      <strong style="font-size:0.88rem; color:#0f766e; display:block; margin-bottom:8px;">Signed-in Faculty Accounts on this device:</strong>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${facAccounts.map(a => `
          <div style="display:flex; justify-content:space-between; align-items:center; background:#ffffff; padding:6px 10px; border-radius:6px; border:1px solid #ccfbf1;">
            <div>
              <strong>${esc(a.full_name)}</strong> <small class="meta">(@${esc(a.username)})</small>
            </div>
            <button class="btn btn-sm btn-faculty" style="padding:3px 10px; font-size:0.75rem;" data-switch-id="${Number(a.id)}" data-switch-role="faculty">Switch to Account</button>
          </div>
        `).join('')}
      </div>
    </div>
  ` : '';

  $('#root').innerHTML = `
    <div class="login">
      <div class="logo" style="background:#0d9488">F</div>
      <h1>Faculty Portal</h1>
      <p class="eyebrow" style="color:#0d9488">EVALUATION & ASSESSMENT WORKSPACE</p>
      <p class="meta">Sign in with your faculty credentials to review evidence, verify student portfolios, and mentor student competencies.</p>

      ${existingAccountsBanner}

      <form class="panel" onsubmit="event.preventDefault(); doFacultyLogin()">
        <label>Faculty Username</label>
        <input id="fc_un" required autocomplete="username" placeholder="Enter username">
        <label>Password</label>
        <input id="fc_pw" type="password" required autocomplete="current-password" placeholder="Enter password">
        <p style="margin-top:1.2rem; display:flex; gap:10px; align-items:center;">
          <button class="btn btn-faculty">Sign In as Faculty</button>
          <a href="/" class="btn ghost">Portal Hub</a>
        </p>
      </form>

      <div class="panel" style="margin-top:16px; background:#f0fdfa; border-color:#99f6e4;">
        <h4 style="margin:0 0 6px 0; color:#0f766e;">Need Faculty Access?</h4>
        <p style="font-size:0.85rem; color:#134e4a; margin:0;">Faculty accounts are provisioned by institutional administrators. If you do not have an account, please contact your department system administrator.</p>
      </div>
    </div>
  `;
}

function renderFacultyAccessDenied() {
  const facAccounts = getStoredAccounts().filter(a => a.role === 'faculty');
  $('#root').innerHTML = `
    <div style="max-width: 620px; margin: 50px auto; padding: 20px;">
      <div class="access-denied-box">
        <div style="width:48px; height:48px; border-radius:12px; background:#f0fdfa; color:#0d9488; display:flex; align-items:center; justify-content:center; margin-bottom:12px;">${window.ICONS.faculty}</div>
        <h2>Faculty Portal Sign In</h2>
        <p>You are currently viewing with student account <strong>${esc(me.full_name)}</strong> (@${esc(me.username)}).</p>
        <p>To enter the Faculty Portal, sign in with your faculty evaluator credentials below. <em>Your student account will stay signed in on this device!</em></p>
        
        ${facAccounts.length > 0 ? `
          <div style="margin:16px 0; padding:12px; background:#f0fdfa; border-radius:8px; border:1px solid #ccfbf1;">
            <strong style="color:#0f766e; display:block; margin-bottom:6px;">Signed-in faculty accounts on this device:</strong>
            ${facAccounts.map(a => `
              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px;">
                <span>${esc(a.full_name)} (@${esc(a.username)})</span>
                <button class="btn btn-faculty btn-sm" data-switch-id="${Number(a.id)}" data-switch-role="faculty">Switch to this Faculty Account</button>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div style="display:flex; gap:10px; margin-top:20px; flex-wrap:wrap;">
          <button class="btn btn-faculty" onclick="renderFacultyAuthView()" style="display:inline-flex; align-items:center; gap:6px;">${window.ICONS.plus} Sign In with Faculty Account</button>
          <a href="/student" class="btn ghost">Return to Student Portal</a>
        </div>
      </div>
    </div>
  `;
}

function renderFacultyShell() {
  const adminBadge = me.role === 'admin' ? `
    <div class="portal-switch-banner" style="background:#ede9fe; border-color:#c4b5fd; color:#5b21b6;">
      <span><strong>Administrator Mode:</strong> You are evaluating in the Faculty Portal with super-admin privileges.</span>
      <a href="/admin" class="btn btn-admin btn-sm">Admin Console</a>
    </div>
  ` : '';

  $('#root').innerHTML = `
    <div class="app">
      <nav style="border-right-color: var(--border);">
        <div class="brand">
          <span class="logo" style="background:#0d9488">F</span>
          Skillfolio
          <small style="color:#2dd4bf">Faculty Evaluator</small>
        </div>
        ${NAV_FACULTY.map(([k, l, ic]) => `
          <button data-k="${k}" onclick="switchFacultyTab('${k}')" class="nav-btn" style="display:flex; align-items:center; gap:10px;">
            <span class="nav-icon" style="display:inline-flex; align-items:center;">${window.ICONS[ic] || ''}</span>
            <span>${l}</span>
          </button>
        `).join('')}
        <div class="who">
          <strong>${esc(me.full_name)}</strong><br>
          <span class="role-badge faculty">${esc(me.role.toUpperCase())}</span><br>
          <button class="btn ghost btn-sm" style="margin-top:.7rem; width:100%" onclick="doLogout()">Sign Out</button>
        </div>
      </nav>
      <div class="workspace">
        <header>
          <div>
            <strong>Faculty Assessment</strong> / <span id="faculty-section-title">Overview</span>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="role-badge faculty">Academic Evaluator</span>
            <span style="font-size:0.85rem; color:var(--muted);">${esc(me.full_name)}</span>
          </div>
        </header>
        <main id="main">
          ${adminBadge}
          <div id="faculty-view-content"></div>
        </main>
      </div>
    </div>
  `;
}

async function switchFacultyTab(k, arg) {
  activeTab = k;
  document.querySelectorAll('nav [data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === k));
  const navItem = NAV_FACULTY.find(item => item[0] === k);
  if (navItem && $('#faculty-section-title')) {
    $('#faculty-section-title').textContent = navItem[1];
  }
  const content = $('#faculty-view-content');
  if (!content) return;
  content.innerHTML = '<div class="empty">Loading section...</div>';
  content.innerHTML = await FACULTY_VIEWS[k](arg);
}

function facultyReviewCard(kind, r) {
  const meta = kind === 'skills'
    ? `${esc(r.category)} · ${levelBar(r.level)} ${esc(r.evidence)}`
    : kind === 'projects'
      ? esc(r.tech)
      : esc([r.issuer, r.issued_on].filter(Boolean).join(', '));

  const extra = kind === 'projects' && r.description ? `<div class="meta" style="margin-top:6px;">${esc(r.description)}</div>` : '';
  const link = /^https?:\/\//i.test(r.link || '') ? ` · <a href="${esc(r.link)}" target="_blank" rel="noopener">Submitted Link ↗</a>` : '';

  return `
    <div class="card ${r.status}" style="display:flex; flex-direction:column; gap:10px;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
        <div style="display:flex; align-items:flex-start; gap:12px;">
          <input type="checkbox" class="batch-chk" data-kind="${kind}" data-id="${r.id}" onchange="updateBatchBar()" style="width:20px; height:20px; margin-top:3px; cursor:pointer;" title="Select for batch action">
          <div>
            <div style="font-size:0.82rem; font-weight:700; color:#0d9488; text-transform:uppercase; margin-bottom:4px;">
              Student: ${esc(r.student || 'Unknown')}
            </div>
            <h3 style="margin:0 0 4px 0;">${esc(r.title)}</h3>
            <div class="meta">${meta}${link}</div>
            ${extra}
          </div>
        </div>
        <div>
          <span class="badge">${r.status}</span>
        </div>
      </div>
      <div class="actions" style="margin-top:4px; background:#f0fdfa; padding:10px; border-radius:8px; border:1px solid #ccfbf1;">
        <input id="rm_${kind}_${r.id}" placeholder="Evaluator feedback remarks (required if rejecting)" style="flex:1">
        <button class="btn btn-faculty ok" onclick="verifyItem('${kind}', ${r.id}, 'Verified')" style="display:inline-flex; align-items:center; gap:5px;">${window.ICONS.check} Verify</button>
        <button class="btn no" onclick="verifyItem('${kind}', ${r.id}, 'Rejected')" style="display:inline-flex; align-items:center; gap:5px;">${window.ICONS.cross} Reject</button>
      </div>
    </div>
  `;
}

const FACULTY_VIEWS = {
  async pipeline() {
    const pipe = await api('/pipeline/faculty');
    return `
      ${renderPipelineTracker(pipe)}
      <div class="panel" style="margin-top:24px;">
        <h3>Evaluation Workflow Shortcuts</h3>
        <p class="meta">Accelerate verification through each review stage:</p>
        <div style="display:flex; gap:12px; flex-wrap:wrap; margin-top:14px;">
          <button class="btn btn-faculty" onclick="switchFacultyTab('review')">Stage 1 & 2: Open Pending Review Queue</button>
          <button class="btn ghost" onclick="switchFacultyTab('students')">Stage 5: Search & Discover Verified Talent</button>
          <button class="btn ghost" onclick="switchFacultyTab('audit')">Stage 3 & 4: View Evaluator Decision Audit</button>
        </div>
      </div>
    `;
  },

  async overview() {
    const [allPending, studentsList, pipe] = await Promise.all([
      Promise.all(['skills', 'projects', 'certs'].map(k => api('/items/' + k + '?status=Pending'))),
      api('/students'),
      api('/pipeline/faculty').catch(() => null)
    ]);
    const pendingTotal = allPending.flat().length;

    const pipelineWidget = pipe ? `
      <div style="margin-top:24px;">
        ${renderPipelineTracker(pipe)}
      </div>
    ` : '';

    return `
      <div class="hero faculty-hero">
        <small>FACULTY EVALUATION WORKSPACE</small>
        <h1>Welcome, ${esc(me.full_name)}</h1>
        <p>Review student portfolios, assess authentic project evidence, and endorse student capabilities.</p>
        <div style="display:flex; gap:10px; margin-top:16px; flex-wrap:wrap;">
          <button class="btn" style="background:#ffffff; color:#134e4a; display:inline-flex; align-items:center; gap:6px;" onclick="switchFacultyTab('pipeline')">${window.ICONS.pipeline} Track Pipeline</button>
          <button class="btn" style="background:#ffffff; color:#134e4a; display:inline-flex; align-items:center; gap:6px;" onclick="switchFacultyTab('review')">${window.ICONS.review} Open Review Queue (${pendingTotal})</button>
          <button class="btn" style="background:#ffffff; color:#134e4a; display:inline-flex; align-items:center; gap:6px;" onclick="switchFacultyTab('students')">${window.ICONS.users} Search Students</button>
        </div>
      </div>

      <div class="stats">
        <div class="panel"><b style="color:#0d9488">${pendingTotal}</b>Awaiting Review</div>
        <div class="panel"><b>${studentsList.length}</b>Active Students</div>
        <div class="panel"><b style="color:#059669">${allPending[0].length}</b>Pending Skills</div>
        <div class="panel"><b style="color:#0284c7">${allPending[1].length + allPending[2].length}</b>Projects & Certs</div>
      </div>

      ${pipelineWidget}

      <div class="panel">
        <h2>Evaluation Guidelines</h2>
        <ul>
          <li><strong>Evidence Verification:</strong> Confirm that external repository links, demonstrations, or certificates are valid and match the student's claimed level.</li>
          <li><strong>Proficiency Calibration:</strong> Level 1-2 corresponds to introductory knowledge; Level 3 is independent capability; Level 4-5 indicates advanced mastery.</li>
          <li><strong>Formative Remarks:</strong> When rejecting a submission, specify constructive feedback so the student can revise and resubmit.</li>
        </ul>
      </div>
    `;
  },

  async review() {
    const all = await Promise.all(['skills', 'projects', 'certs'].map(k => api('/items/' + k + '?status=Pending')));
    const totalPending = all.reduce((a, b) => a + b.length, 0);

    return `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
        <h1 style="margin:0">Pending Review Queue</h1>
        <span class="role-badge faculty" style="font-size:0.85rem; padding:4px 12px;">${totalPending} Items Pending</span>
      </div>
      <p class="meta">Review student submissions across skills, projects, and certifications. Use checkboxes for quick batch actions or review each item individually.</p>

      ${totalPending > 0 ? `
        <div style="margin:16px 0; background:var(--ink); padding:10px 16px; border-radius:10px; border:1px solid var(--line); display:flex; justify-content:space-between; align-items:center;">
          <label style="cursor:pointer; font-weight:600; display:inline-flex; align-items:center; gap:8px;">
            <input type="checkbox" id="chk-select-all" onchange="toggleSelectAll(this)" style="width:18px; height:18px; cursor:pointer;">
            Select All Pending Items (${totalPending})
          </label>
          <span class="meta" style="font-size:0.82rem;">Select items to batch verify or reject below</span>
        </div>
      ` : ''}

      ${totalPending === 0 ? '<div class="empty">All caught up! No pending student submissions waiting for review.</div>' : ''}

      ${['skills', 'projects', 'certs'].map((k, i) => all[i].length ? `
        <h2 style="margin-top:24px; color:#0f766e;">${LABEL[k]} (${all[i].length})</h2>
        ${all[i].map(r => facultyReviewCard(k, r)).join('')}
      ` : '').join('')}

      <!-- Floating Batch Action Bar -->
      <div id="batch-action-bar" class="batch-action-bar" style="display:none;">
        <div style="display:flex; align-items:center; gap:14px; flex-wrap:wrap;">
          <strong id="batch-count">0 items selected</strong>
          <input id="batch-remarks" placeholder="Feedback remark (required for rejection, optional for verification)" style="font-size:0.85rem; padding:8px 12px; width:min(340px, 100%); max-width:100%;">
        </div>
        <div style="display:flex; gap:10px;">
          <button class="btn btn-faculty ok btn-sm" onclick="submitBatchVerification('Verified')" style="display:inline-flex; align-items:center; gap:5px;">${window.ICONS.check} Verify Selected</button>
          <button class="btn no btn-sm" onclick="submitBatchVerification('Rejected')" style="display:inline-flex; align-items:center; gap:5px;">${window.ICONS.cross} Reject Selected</button>
        </div>
      </div>
    `;
  },

  async students() {
    return `
      <h1>Student Directory & Search</h1>
      <p class="meta">Search students across the institution and filter by verified skills and proficiency levels.</p>

      <div class="panel">
        <div class="row">
          <div style="flex:2">
            <label>Student Name</label>
            <input id="fc_sq" placeholder="Filter by name...">
          </div>
          <div style="flex:2">
            <label>Has Verified Skill</label>
            <select id="fc_skill">
              <option value="">Any Skill</option>
              ${cat.skills.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label>Minimum Level</label>
            <select id="fc_min_level">
              <option value="1">Level 1+</option>
              <option value="2">Level 2+</option>
              <option value="3" selected>Level 3+</option>
              <option value="4">Level 4+</option>
              <option value="5">Level 5</option>
            </select>
          </div>
          <div>
            <button class="btn btn-faculty" onclick="searchFacultyStudents()">Search Talent</button>
          </div>
        </div>
      </div>

      <div id="fc_results">
        <div class="empty">Click "Search Talent" to list matching students.</div>
      </div>
    `;
  },

  async inspect(sid) {
    sid = sid || viewingStudentId;
    const d = await api('/portfolio/' + sid);
    viewingStudentId = sid;

    const verifiedSkills = d.skills.filter(s => s.status === 'Verified');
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

    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px;">
        <div>
          <button class="btn ghost btn-sm" onclick="switchFacultyTab('students')">← Back to Student Search</button>
          <h1 style="margin:12px 0 0 0;">${esc(d.user.full_name)}</h1>
          <p class="meta" style="margin:4px 0 0;">Portfolio Review · ${esc(d.user.email || 'No email')}</p>
        </div>
        <div style="display:flex; gap:10px;">
          <a class="btn btn-faculty" href="/api/portfolio/${Number(sid)}/pdf?account_id=${Number(me.id)}" target="_blank" style="display:inline-flex; align-items:center; gap:6px;">${window.ICONS.download} Download Verified PDF</a>
        </div>
      </div>

      <div class="stats" style="margin-top:20px;">
        <div class="panel"><b>${verifiedSkills.length}</b>Verified Skills</div>
        <div class="panel"><b>${d.projects.filter(p => p.status === 'Verified').length}</b>Verified Projects</div>
        <div class="panel"><b>${d.certs.filter(c => c.status === 'Verified').length}</b>Verified Certs</div>
      </div>

      <div style="margin:24px 0;">
        ${renderRadarChart(radar, `${d.user.full_name}'s Competency Radar Profile`)}
      </div>

      ${['skills', 'projects', 'certs'].map(k => `
        <h2>${LABEL[k]}</h2>
        ${d[k].length ? d[k].map(r => `
          <div class="card ${r.status}">
            <div>
              <h3>${esc(r.title)}</h3>
              <div class="meta">${k === 'skills' ? `${esc(r.category)} · Level ${r.level}/5 · ${esc(r.evidence)}` : esc(r.tech || r.issuer)}</div>
              ${r.remarks ? `<div class="remark"><strong>Remarks:</strong> ${esc(r.remarks)}</div>` : ''}
            </div>
            <span class="badge">${r.status}</span>
          </div>
        `).join('') : '<div class="empty">No entries in this section.</div>'}
      `).join('')}
    `;
  },

  async audit() {
    let rows = [];
    try {
      rows = await api('/audit');
    } catch (e) {
      rows = [];
    }
    return `
      <h1>Review History & Audit Trail</h1>
      <p class="meta">Recent verification decisions recorded on the system.</p>
      <div class="panel">
        ${rows.length ? `<div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Evaluator (User ID)</th>
                <th>Action</th>
                <th>Subject Item</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(r => `
                <tr>
                  <td>${esc(r.created_at)}</td>
                  <td>User #${Number(r.actor)}</td>
                  <td><span class="badge" style="color:${r.action === 'Verified' ? 'var(--ok)' : 'var(--bad)'}">${esc(r.action)}</span></td>
                  <td><code>${esc(r.subject)}</code></td>
                </tr>
              `).join('')}
            </tbody>
          </table></div>
        ` : '<div class="empty">No audit records found.</div>'}
      </div>
    `;
  },

  async privacy() {
    const d = await api('/privacy');
    return `
      <h1>Faculty Evaluation & Privacy Policy</h1>
      <p class="meta">Standards and institutional governance regarding student evaluation records.</p>
      ${Object.entries(d).map(([k, v]) => `
        <div class="panel">
          <h3 style="text-transform:capitalize; margin-bottom:6px;">${esc(k)}</h3>
          <p style="margin:0; line-height:1.6;">${esc(v)}</p>
        </div>
      `).join('')}
    `;
  }
};

window.doFacultyLogin = run(async () => {
  me = await api('/login', 'POST', { username: val('fc_un'), password: val('fc_pw') });
  if (me && me.id) {
    addOrUpdateAccount(me);
  }
  toast(`Signed in as ${me.full_name}.`);
  await initFacultyPortal();
});

window.verifyItem = run(async (kind, id, status) => {
  const remarks = val(`rm_${kind}_${id}`);
  if (status === 'Rejected' && !remarks.trim()) {
    toast('Please add an evaluator remark explaining the rejection.', true);
    return;
  }
  await api(`/verify/${kind}/${id}`, 'POST', { status, remarks });
  toast(status === 'Verified' ? 'Submission approved and verified!' : 'Submission rejected with feedback.');
  await switchFacultyTab('review');
});

window.searchFacultyStudents = run(async () => {
  const params = new URLSearchParams({
    q: val('fc_sq'),
    skill: val('fc_skill'),
    min_level: val('fc_min_level')
  });
  const results = await api('/students?' + params);
  const container = $('#fc_results');
  if (!container) return;

  container.innerHTML = results.length ? `
    <div class="panel" style="margin-top:20px;"><div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Student Name</th>
            <th>Verified Skills</th>
            <th>Projects</th>
            <th>Certifications</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${results.map(s => `
            <tr>
              <td><strong>${esc(s.full_name)}</strong><br><small style="color:var(--muted)">${esc(s.email || '')}</small></td>
              <td><span style="color:#0d9488; font-weight:700;">${s.verified_skills}</span></td>
              <td>${s.projects}</td>
              <td>${s.certs}</td>
              <td>
                <button class="btn btn-faculty btn-sm" onclick="switchFacultyTab('inspect', ${Number(s.id)})">Inspect Portfolio</button>
                <a class="btn ghost btn-sm" href="/api/portfolio/${Number(s.id)}/pdf?account_id=${Number(me.id)}" target="_blank">PDF</a>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table></div>
    </div>
  ` : '<div class="empty" style="margin-top:20px;">No students match the selected criteria.</div>';
});

window.updateBatchBar = function () {
  const chks = Array.from(document.querySelectorAll('.batch-chk:checked'));
  const bar = $('#batch-action-bar');
  const countLabel = $('#batch-count');
  if (!bar) return;
  if (chks.length > 0) {
    bar.style.display = 'flex';
    countLabel.textContent = `${chks.length} item${chks.length > 1 ? 's' : ''} selected`;
  } else {
    bar.style.display = 'none';
  }
};

window.toggleSelectAll = function (master) {
  document.querySelectorAll('.batch-chk').forEach(c => c.checked = master.checked);
  updateBatchBar();
};

window.submitBatchVerification = run(async (status) => {
  const chks = Array.from(document.querySelectorAll('.batch-chk:checked'));
  if (chks.length === 0) {
    toast('No items selected.', true);
    return;
  }
  const remarks = val('batch-remarks');
  if (status === 'Rejected' && !remarks.trim()) {
    toast('Please enter a feedback remark explaining the rejection.', true);
    return;
  }
  const items = chks.map(c => ({ kind: c.dataset.kind, id: Number(c.dataset.id) }));
  const res = await api('/verify/batch', 'POST', { items, status, remarks });
  toast(`Batch review applied: ${res.count} items ${status.toLowerCase()}!`);
  await switchFacultyTab('review');
});

// Auto-run student search if on students tab
initFacultyPortal();
