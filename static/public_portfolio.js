// public_portfolio.js - Public Recruiter Portfolio Showcase
async function initPublicPortfolio() {
  const parts = window.location.pathname.split('/').filter(Boolean);
  let username = '';
  if (parts.length >= 2 && parts[0] === 'p') {
    username = parts[1];
  } else {
    const params = new URLSearchParams(window.location.search);
    username = params.get('u') || '';
  }

  const currentUser = await getSessionUser();
  $('#top-bar-container').innerHTML = renderTopBar('', currentUser);

  if (!username) {
    $('#root').innerHTML = `
      <div class="empty" style="margin:60px auto; max-width:500px;">
        <h2>Candidate Not Specified</h2>
        <p>Please provide a candidate username to view their verified portfolio (e.g., <code>/p/username</code>).</p>
        <a href="/" class="btn" style="margin-top:12px; display:inline-block;">Go to Skillfolio Hub</a>
      </div>
    `;
    return;
  }

  try {
    const data = await api('/public/portfolio/' + encodeURIComponent(username));
    document.title = `${data.user.full_name} — Verified Skill Portfolio`;
    renderCandidateProfile(data, username);
  } catch (err) {
    $('#root').innerHTML = `
      <div class="access-denied-box" style="margin:60px auto; max-width:560px;">
        <h2>Candidate Portfolio Unavailable</h2>
        <p>${esc(err.message || 'The requested student profile does not exist or has not verified any public submissions.')}</p>
        <p style="margin-top:16px;">
          <a href="/" class="btn ghost">← Back to Skillfolio Hub</a>
        </p>
      </div>
    `;
  }
}

function renderCandidateProfile(data, username) {
  const u = data.user;
  const verifiedSkills = data.skills || [];
  const verifiedProjects = data.projects || [];
  const verifiedCerts = data.certs || [];
  const radar = data.radar || [];

  // Group skills by category
  const catGroups = {};
  verifiedSkills.forEach(s => {
    if (!catGroups[s.category]) catGroups[s.category] = [];
    catGroups[s.category].push(s);
  });

  $('#root').innerHTML = `
    <!-- Top Action Bar -->
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:24px;">
      <div>
        <a href="/" class="btn ghost btn-sm">← Skillfolio Directory</a>
      </div>
      <div style="display:flex; gap:10px;">
        <button class="btn ghost btn-sm" onclick="copyPortfolioLink()" style="display:inline-flex; align-items:center; gap:6px;">${window.ICONS.share} Share / Copy Link</button>
        <a class="btn btn-sm" style="background:#0d9488; text-decoration:none; display:inline-flex; align-items:center; gap:6px;" href="/api/public/portfolio/${encodeURIComponent(username)}/pdf" target="_blank">
          ${window.ICONS.download} Download Certified PDF
        </a>
      </div>
    </div>

    <!-- Candidate Profile Card -->
    <div class="panel" style="background:#ffffff; border-left:6px solid #2563eb; padding:32px; border-radius:16px; margin-bottom:28px;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:16px;">
        <div>
          <span class="role-badge" style="background:#ecfdf5; color:#047857; border:1px solid #a7f3d0; margin-bottom:10px; display:inline-flex; align-items:center; gap:5px;">
            <span>${window.ICONS.check}</span> INSTITUTIONALLY VERIFIED CANDIDATE
          </span>
          <h1 style="margin:4px 0 6px 0; font-size:2.2rem; color:#0f172a;">${esc(u.full_name)}</h1>
          <p class="meta" style="font-size:0.95rem; margin:0 0 10px 0; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span>Candidate Handle: <code>@${esc(u.username)}</code></span>
            ${u.email ? `<span>&bull;</span> <span style="display:inline-flex; align-items:center; gap:4px;">${window.ICONS.mail} <a href="mailto:${esc(u.email)}" style="color:var(--muted);">${esc(u.email)}</a></span>` : ''}
          </p>
          <p style="font-size:0.88rem; color:#475569; margin:0; max-width:680px; line-height:1.5;">
            Verified competency record backed by faculty assessment. All entries below have undergone academic review with authentic evidence, code repositories, or credential verification.
          </p>
        </div>
        <div style="text-align:right;">
          <div style="display:inline-block; text-align:center; padding:12px 18px; background:#f1f5f9; border-radius:12px;">
            <span style="font-size:0.75rem; text-transform:uppercase; letter-spacing:0.06em; color:#64748b; font-weight:700;">Record Status</span><br>
            <strong style="color:#059669; font-size:1.05rem;">Active & Endorsed</strong>
          </div>
        </div>
      </div>

      <!-- Quick Metrics -->
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(140px, 1fr)); gap:16px; margin-top:24px; padding-top:20px; border-top:1px solid var(--line);">
        <div>
          <strong style="font-size:1.8rem; color:#2563eb; display:block;">${verifiedSkills.length}</strong>
          <span class="meta">Verified Skills</span>
        </div>
        <div>
          <strong style="font-size:1.8rem; color:#0d9488; display:block;">${verifiedProjects.length}</strong>
          <span class="meta">Featured Projects</span>
        </div>
        <div>
          <strong style="font-size:1.8rem; color:#7c3aed; display:block;">${verifiedCerts.length}</strong>
          <span class="meta">Credentials</span>
        </div>
        <div>
          <strong style="font-size:1.8rem; color:#ea580c; display:block;">${Object.keys(catGroups).length}</strong>
          <span class="meta">Skill Domains</span>
        </div>
      </div>
    </div>

    <!-- Competency Radar Section -->
    <div style="margin-bottom:32px;">
      ${renderRadarChart(radar, `${u.full_name}'s Competency Radar`)}
    </div>

    <!-- Verified Skills Grid -->
    <div style="margin-bottom:36px;">
      <h2 style="font-size:1.4rem; color:#0f172a; margin-bottom:14px;">Verified Competencies & Evidence</h2>
      ${verifiedSkills.length ? `
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); gap:16px;">
          ${Object.entries(catGroups).map(([catTitle, items]) => `
            <div class="panel" style="margin:0; background:#ffffff;">
              <h3 style="margin:0 0 12px 0; font-size:1.05rem; color:#1e293b; border-bottom:1px solid var(--line); padding-bottom:8px;">
                ${esc(catTitle)} <small style="font-weight:normal; color:#64748b;">(${items.length})</small>
              </h3>
              <div style="display:flex; flex-direction:column; gap:10px;">
                ${items.map(s => `
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; padding:8px 0; border-bottom:1px dashed var(--line2);">
                    <div>
                      <strong>${esc(s.title)}</strong>
                      <div class="meta" style="font-size:0.8rem; margin-top:2px;">
                        ${levelBar(s.level)} ${esc(s.evidence || 'Verified by Faculty')}
                      </div>
                    </div>
                    <span class="badge Verified" style="font-size:0.75rem;">Verified</span>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      ` : '<div class="empty">No verified skills recorded yet for this candidate.</div>'}
    </div>

    <!-- Verified Projects -->
    <div style="margin-bottom:36px;">
      <h2 style="font-size:1.4rem; color:#0f172a; margin-bottom:14px;">Featured Verified Projects</h2>
      ${verifiedProjects.length ? `
        <div style="display:flex; flex-direction:column; gap:14px;">
          ${verifiedProjects.map(p => `
            <div class="card Verified" style="background:#ffffff;">
              <div>
                <h3 style="margin:0 0 6px 0;">${esc(p.title)}</h3>
                <div class="meta" style="margin-bottom:8px;">
                  <strong>Tech Stack:</strong> ${esc(p.tech || 'Not specified')}
                  ${p.link ? ` · <a href="${esc(p.link)}" target="_blank" rel="noopener" style="color:#2563eb; font-weight:600;">View Repository / Live Demo ↗</a>` : ''}
                </div>
                ${p.description ? `<p style="margin:0; font-size:0.92rem; color:#334155; line-height:1.5;">${esc(p.description)}</p>` : ''}
              </div>
              <span class="badge Verified">Verified</span>
            </div>
          `).join('')}
        </div>
      ` : '<div class="empty">No verified projects recorded yet.</div>'}
    </div>

    <!-- Verified Certifications -->
    <div style="margin-bottom:40px;">
      <h2 style="font-size:1.4rem; color:#0f172a; margin-bottom:14px;">Verified Industry Certifications</h2>
      ${verifiedCerts.length ? `
        <div style="display:flex; flex-direction:column; gap:12px;">
          ${verifiedCerts.map(c => `
            <div class="card Verified" style="background:#ffffff;">
              <div>
                <h3 style="margin:0 0 4px 0;">${esc(c.title)}</h3>
                <div class="meta">
                  Issued by <strong>${esc(c.issuer || 'Academic / Industry Partner')}</strong>
                  ${c.issued_on ? ` · Date: ${esc(c.issued_on)}` : ''}
                  ${c.link ? ` · <a href="${esc(c.link)}" target="_blank" rel="noopener" style="color:#2563eb;">Verify Credential ↗</a>` : ''}
                </div>
              </div>
              <span class="badge Verified">Verified</span>
            </div>
          `).join('')}
        </div>
      ` : '<div class="empty">No verified certifications recorded yet.</div>'}
    </div>

    <!-- Footer Seal -->
    <div style="text-align:center; padding:32px 20px; border-top:1px solid var(--line); color:var(--muted); font-size:0.85rem;">
      <span class="logo" style="width:28px; height:28px; font-size:14px; margin-bottom:8px;">S</span><br>
      <strong>Skillfolio — Student Skill Portfolio System</strong><br>
      Official institutional candidate verification. Built with tamper-resistant session controls and verified audit trails.
    </div>
  `;
}

function copyPortfolioLink() {
  const url = window.location.href;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(() => {
      toast('Portfolio link copied to clipboard!');
    }).catch(() => {
      prompt('Copy your portfolio link:', url);
    });
  } else {
    prompt('Copy your portfolio link:', url);
  }
}

// Initialize on page load
initPublicPortfolio();
