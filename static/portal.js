// portal.js - Landing Hub & Role Portal Selector for Skillfolio
let currentUser = null;
let activeAuthTab = 'login'; // 'login' or 'register'

async function initPortalHub() {
  currentUser = await getSessionUser();
  $('#top-bar-container').innerHTML = renderTopBar('', currentUser);

  renderPortalHubView();
}

function renderPortalHubView() {
  const allAccounts = getStoredAccounts();
  const loggedInBanner = currentUser ? `
    <div class="panel" style="background:#f4f6fb; border:1px solid #c7d2fe; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px; margin-bottom:28px;">
      <div>
        <span class="role-badge ${currentUser.role}">${currentUser.role.toUpperCase()} ACTIVE SESSION</span>
        <h3 style="margin:6px 0 2px 0;">Signed in as ${esc(currentUser.full_name)} (@${esc(currentUser.username)})</h3>
        <span class="meta">${esc(currentUser.email || 'No email associated')} &bull; ${allAccounts.length} account${allAccounts.length > 1 ? 's' : ''} active on this device</span>
      </div>
      <div style="display:flex; gap:10px; flex-wrap:wrap;">
        <a href="/${currentUser.role}" class="btn btn-${currentUser.role}">Enter My ${currentUser.role.charAt(0).toUpperCase() + currentUser.role.slice(1)} Portal →</a>
        <button class="btn ghost" onclick="showAddAccountModal()" style="display:inline-flex; align-items:center; gap:6px;">${window.ICONS.plus} Add Another Account</button>
        <button class="btn ghost" onclick="doLogout('${currentUser.role}')">Sign Out</button>
      </div>
    </div>
  ` : '';

  const authBox = !currentUser ? `
    <div class="panel" style="margin-top:40px; max-width:540px; margin-left:auto; margin-right:auto; box-shadow:0 8px 30px rgba(24,36,59,0.08);">
      <div style="text-align:center; margin-bottom:16px;">
        <h3 style="margin:0 0 6px 0;">Institutional Sign In</h3>
        <p class="meta">Sign in to your account or register as a new student.</p>
      </div>

      <div class="portal-tabs" style="justify-content:center;">
        <button class="portal-tab-btn ${activeAuthTab === 'login' ? 'active' : ''}" onclick="toggleAuthTab('login')">Sign In</button>
        <button class="portal-tab-btn ${activeAuthTab === 'register' ? 'active' : ''}" onclick="toggleAuthTab('register')">New Student Registration</button>
      </div>

      <form onsubmit="event.preventDefault(); ${activeAuthTab === 'register' ? 'doHubRegister()' : 'doHubLogin()'}">
        ${activeAuthTab === 'register' ? `
          <label>Full Name</label>
          <input id="hub_fn" placeholder="e.g., Alex Johnson" required>
          <label>Student Email</label>
          <input id="hub_em" type="email" placeholder="alex@university.edu" required>
        ` : ''}
        <label>Username</label>
        <input id="hub_un" required autocomplete="username" placeholder="Enter your username">
        <label>Password</label>
        <input id="hub_pw" type="password" required autocomplete="current-password" placeholder="Enter your password">
        <p style="margin-top:16px;">
          <button class="btn btn-block" style="background:#5145cd;">${activeAuthTab === 'register' ? 'Create Student Account & Enter' : 'Sign In & Enter Workspace'}</button>
        </p>
      </form>
    </div>
  ` : '';

  $('#root').innerHTML = `
    <div class="portal-showcase-section">
      ${loggedInBanner}

      <div class="hero" style="text-align:center; padding:44px 24px; background:linear-gradient(130deg, #18243b, #2e1065 60%, #4338ca);">
        <small style="color:#a5b4fc; letter-spacing:0.12em;">STUDENT SKILL PORTFOLIO SYSTEM (SSPS)</small>
        <h1 style="font-size:clamp(1.9rem, 4vw, 2.8rem); margin:10px 0 14px 0;">Institutional Skill Portfolios, Assessment & Governance</h1>
        <p style="max-width:700px; margin:0 auto; font-size:1.05rem; color:#e0e7ff; line-height:1.6;">
          A unified, verified platform connecting students, academic faculty evaluators, and institutional administrators with role-specific workspaces.
        </p>
      </div>

      <div style="margin-top:36px; text-align:center;">
        <h2 style="font-size:1.6rem; margin-bottom:8px;">Select Your Portal Workspace</h2>
        <p class="meta">Choose your institutional role below to access your dedicated features and tools.</p>
      </div>

      <div class="portal-grid">
        <!-- Student Card -->
        <div class="portal-card card-student">
          <div class="portal-card-header">
            <div class="portal-card-icon" style="color:#2563eb;">${window.ICONS.student}</div>
            <div>
              <span class="role-badge student">STUDENT WORKSPACE</span>
              <h2>Student Portal</h2>
            </div>
          </div>
          <p class="portal-card-desc">
            Build your verified skill portfolio, track personal projects, showcase credentials, and generate official institution-endorsed PDF resumes.
          </p>
          <ul class="portal-card-features">
            <li><span class="feature-check">${window.ICONS.check}</span> Self-assess skills with 1-5 proficiency ratings</li>
            <li><span class="feature-check">${window.ICONS.check}</span> Submit GitHub repos, project demos & evidence</li>
            <li><span class="feature-check">${window.ICONS.check}</span> Track review statuses and faculty feedback</li>
            <li><span class="feature-check">${window.ICONS.check}</span> Export official certified PDF portfolios</li>
          </ul>
          <div style="display:flex; gap:8px; margin-top:auto;">
            <a href="/student" class="btn btn-student" style="flex:1; text-align:center;">Enter Student Portal →</a>
            <a href="/student" target="_blank" class="btn ghost btn-sm" title="Open Student Portal in new tab" style="padding:10px 14px; font-weight:700; display:inline-flex; align-items:center; gap:4px;">${window.ICONS.external}</a>
          </div>
        </div>

        <!-- Faculty Card -->
        <div class="portal-card card-faculty">
          <div class="portal-card-header">
            <div class="portal-card-icon" style="color:#0d9488;">${window.ICONS.faculty}</div>
            <div>
              <span class="role-badge faculty">ACADEMIC EVALUATION</span>
              <h2>Faculty Portal</h2>
            </div>
          </div>
          <p class="portal-card-desc">
            Evaluate student submissions, verify authentic proof and project code, provide constructive remarks, and search student talent across departments.
          </p>
          <ul class="portal-card-features">
            <li><span class="feature-check">${window.ICONS.check}</span> Review queue for pending skills, projects & certs</li>
            <li><span class="feature-check">${window.ICONS.check}</span> One-click verification and rejection with remarks</li>
            <li><span class="feature-check">${window.ICONS.check}</span> Search student directory by skill & proficiency level</li>
            <li><span class="feature-check">${window.ICONS.check}</span> Access and inspect full student portfolio records</li>
          </ul>
          <div style="display:flex; gap:8px; margin-top:auto;">
            <a href="/faculty" class="btn btn-faculty" style="flex:1; text-align:center;">Enter Faculty Portal →</a>
            <a href="/faculty" target="_blank" class="btn ghost btn-sm" title="Open Faculty Portal in new tab" style="padding:10px 14px; font-weight:700; display:inline-flex; align-items:center; gap:4px;">${window.ICONS.external}</a>
          </div>
        </div>

        <!-- Admin Card -->
        <div class="portal-card card-admin">
          <div class="portal-card-header">
            <div class="portal-card-icon" style="color:#7c3aed;">${window.ICONS.admin}</div>
            <div>
              <span class="role-badge admin">GOVERNANCE & AUDIT</span>
              <h2>Admin Console</h2>
            </div>
          </div>
          <p class="portal-card-desc">
            Complete institutional governance: provision faculty and student accounts, maintain the centralized skill catalogue, and inspect verification audit logs.
          </p>
          <ul class="portal-card-features">
            <li><span class="feature-check">${window.ICONS.check}</span> User management (create/delete faculty & students)</li>
            <li><span class="feature-check">${window.ICONS.check}</span> Manage skill categories and institution taxonomy</li>
            <li><span class="feature-check">${window.ICONS.check}</span> Review history and tamper-evident audit logs</li>
            <li><span class="feature-check">${window.ICONS.check}</span> System health, statistics & security oversight</li>
          </ul>
          <div style="display:flex; gap:8px; margin-top:auto;">
            <a href="/admin" class="btn btn-admin" style="flex:1; text-align:center;">Enter Admin Console →</a>
            <a href="/admin" target="_blank" class="btn ghost btn-sm" title="Open Admin Portal in new tab" style="padding:10px 14px; font-weight:700; display:inline-flex; align-items:center; gap:4px;">${window.ICONS.external}</a>
          </div>
        </div>
      </div>

      ${authBox}
    </div>
  `;
}

function toggleAuthTab(tab) {
  activeAuthTab = tab;
  renderPortalHubView();
}

window.doHubLogin = run(async () => {
  currentUser = await api('/login', 'POST', { username: val('hub_un'), password: val('hub_pw') });
  if (currentUser && currentUser.token) {
    addOrUpdateAccount(currentUser);
  }
  toast(`Welcome back, ${currentUser.full_name}! Redirecting to ${currentUser.role} portal...`);
  setTimeout(() => {
    window.location.href = `/${currentUser.role}`;
  }, 700);
});

window.doHubRegister = run(async () => {
  currentUser = await api('/register', 'POST', {
    full_name: val('hub_fn'),
    email: val('hub_em'),
    username: val('hub_un'),
    password: val('hub_pw')
  });
  if (currentUser && currentUser.token) {
    addOrUpdateAccount(currentUser);
  }
  toast('Student account created! Redirecting to student portal...');
  setTimeout(() => {
    window.location.href = '/student';
  }, 700);
});

// Initialize on load
initPortalHub();
