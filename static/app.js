const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function api(p, m = 'GET', b) {
  const token = m === 'GET' ? '' : (await (await fetch('/api/csrf')).json()).token;
  const r = await fetch('/api' + p, { method: m, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token }, body: b ? JSON.stringify(b) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Something went wrong. Try again.');
  return d;
}
function toast(msg, err) {
  const t = $('#toast'); t.textContent = msg; t.className = err ? 'err' : ''; t.style.display = 'block';
  clearTimeout(toast.t); toast.t = setTimeout(() => t.style.display = 'none', 3200);
}
const run = fn => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, true); } };
const val = id => $('#' + id).value;

let me = null, cat = { categories: [], skills: [] }, cur = '';
const NAV = {
  student: [['home', 'Overview'], ['portfolio', 'My portfolio'], ['skills', 'Skills'], ['projects', 'Projects'], ['certs', 'Certifications']],
  faculty: [['home', 'Overview'], ['review', 'Review queue'], ['students', 'Students']],
  admin: [['stats', 'Dashboard'], ['review', 'Review queue'], ['students', 'Students'], ['users', 'Users'], ['catalog', 'Skill catalogue'], ['audit', 'Review history']]
};
const FIELDS = {
  projects: [['title', 'Project title'], ['tech', 'Tech stack'], ['link', 'Link (optional)'], ['description', 'What did you build?', 'area']],
  certs: [['title', 'Certificate title'], ['issuer', 'Issued by'], ['issued_on', 'Date', 'date'], ['link', 'Credential link (optional)']]
};
const LABEL = { skills: 'Skills', projects: 'Projects', certs: 'Certifications' };

async function boot() {
  try { me = await api('/me'); cat = await api('/catalog'); shell(); go(NAV[me.role][0][0]); }
  catch { loginView(); }
}

function loginView(reg) {
  $('#root').innerHTML = `<div class="login"><div class="logo">S</div><h1>Skillfolio</h1><p class="eyebrow">STUDENT SKILL PORTFOLIO SYSTEM</p>
  <p class="meta">${reg ? 'Create a student account.' : 'Sign in to build or review a verified skill portfolio.'}</p>
  <form class="panel" onsubmit="event.preventDefault();${reg ? 'doReg()' : 'doLogin()'}">
  ${reg ? `<label>Full name</label><input id="fn" required><label>Email</label><input id="em" type="email">` : ''}
  <label>Username</label><input id="un" required autocomplete="username">
  <label>Password</label><input id="pw" type="password" required autocomplete="current-password">
  <p><button class="btn">${reg ? 'Create account' : 'Sign in'}</button>
  <button type="button" class="btn ghost" onclick="loginView(${!reg})">${reg ? 'Back to sign in' : 'New student? Register'}</button></p></form></div>`;
}
window.doLogin = run(async () => {
  me = await api('/login', 'POST', { username: val('un'), password: val('pw') });
  if (me && me.token) setTokenForRole(me.role, me.token);
  await boot();
});
window.doReg = run(async () => {
  const r = await api('/register', 'POST', { full_name: val('fn'), email: val('em'), username: val('un'), password: val('pw') });
  if (r && r.token) setTokenForRole(r.role || 'student', r.token);
  await boot();
});
window.logout = run(async () => {
  const r = me ? me.role : '';
  await api('/logout', 'POST', {});
  clearTokenForRole(r);
  me = null;
  loginView();
});

function shell() {
  $('#root').innerHTML = `<div class="app"><nav><div class="brand"><span class="logo">S</span> Skillfolio<small>SSPS · ${esc(me.role)} workspace</small></div>
  ${[...NAV[me.role], ['privacy', 'Privacy & data']].map(([k, l]) => `<button data-k="${k}" onclick="go('${k}')">${l}</button>`).join('')}
  <div class="who">${esc(me.full_name)}<br>${me.role}<br><button class="btn ghost" style="margin-top:.5rem" onclick="logout()">Sign out</button></div></nav>
  <div class="workspace"><header>Workspace / ${esc(me.role)} <span>Secure session · ${esc(me.full_name)}</span></header><main id="main"></main></div></div>`;
}
window.go = run(async (k, arg) => {
  cur = k;
  document.querySelectorAll('nav [data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === k));
  $('#main').innerHTML = await VIEWS[k](arg);
});

const levelBar = n => `<span class="bar" title="Level ${n} of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'f' : ''}"></i>`).join('')}</span>`;
function card(kind, r, opt = {}) {
  const meta = kind === 'skills' ? `${esc(r.category)} · ${levelBar(r.level)}${esc(r.evidence)}`
    : kind === 'projects' ? esc(r.tech) : esc([r.issuer, r.issued_on].filter(Boolean).join(', '));
  const extra = kind === 'projects' && r.description ? `<div class="meta">${esc(r.description)}</div>` : '';
  const link = /^https?:\/\//i.test(r.link || '') ? ` <a href="${esc(r.link)}" target="_blank" rel="noopener">link</a>` : '';
  return `<div class="card ${r.status}"><div><h3>${esc(r.title)}</h3><div class="meta">${opt.who ? esc(r.student) + ' · ' : ''}${meta}${link}</div>${extra}</div>
  <span class="badge">${r.status}</span>${r.remarks ? `<div class="remark">Faculty remark: ${esc(r.remarks)}</div>` : ''}
  ${opt.del ? `<div class="actions"><button class="btn ghost" onclick="delItem('${kind}',${r.id})">Delete</button></div>` : ''}
  ${opt.review ? `<div class="actions"><input id="rm${kind}${r.id}" placeholder="Remark (required to reject)">
  <button class="btn ok" onclick="verify('${kind}',${r.id},'Verified')">Verify</button><button class="btn no" onclick="verify('${kind}',${r.id},'Rejected')">Reject</button></div>` : ''}</div>`;
}
const section = (t, html, n) => `<h2>${t}</h2>${n ? html : '<div class="empty">Nothing here yet.</div>'}`;

const VIEWS = {
  async home() {
    const all = await Promise.all(['skills', 'projects', 'certs'].map(k => api('/items/' + k)));
    const rows = all.flat();
    const metrics = [['Total entries', rows.length], ['Verified', rows.filter(x => x.status === 'Verified').length], ['Pending', rows.filter(x => x.status === 'Pending').length], ['Needs revision', rows.filter(x => x.status === 'Rejected').length]];
    return `<div class="hero"><small>YOUR WORKSPACE</small><h1>Welcome, ${esc(me.full_name)}</h1><p>${me.role === 'student' ? 'Build a credible record of your achievements.' : 'Review evidence and support student development.'}</p></div><div class="stats">${metrics.map(([l, n]) => `<div class="panel"><b>${n}</b>${l}</div>`).join('')}</div><div class="panel"><h2>Next steps</h2><p>${me.role === 'student' ? 'Add skills, projects and certifications to your portfolio.' : 'Open the review queue to assess pending submissions.'}</p><button class="btn" onclick="go('${me.role === 'student' ? 'skills' : 'review'}')">Get started</button></div>`;
  },
  async privacy() { const d = await api('/privacy'); return `<h1>Privacy & data</h1><p class="meta">Understand how your information is handled.</p>${Object.entries(d).map(([k, v]) => `<div class="panel"><h3>${esc(k)}</h3><p>${esc(v)}</p></div>`).join('')}`; },
  async audit() { const rows = await api('/audit'); return `<h1>Review history</h1><div class="panel">${rows.length ? rows.map(r => `<p>${esc(r.created_at)} · User ${r.actor} · ${esc(r.action)} · ${esc(r.subject)}</p>`).join('') : 'No reviews yet.'}</div>`; },
  async portfolio(sid) {
    sid = sid || me.id;
    const d = await api('/portfolio/' + sid);
    const back = me.role !== 'student' ? `<button class="btn ghost noprint" onclick="go('students')">Back to students</button> ` : '';
    return `<h1>${esc(d.user.full_name)}</h1><p class="meta">${esc(d.user.email)}</p>
    <p class="noprint">${back}<a class="btn" style="text-decoration:none;display:inline-block" href="/api/portfolio/${sid}/pdf">Download PDF (verified entries)</a></p>
    ${['skills', 'projects', 'certs'].map(k => section(LABEL[k], d[k].map(r => card(k, r)).join(''), d[k].length)).join('')}`;
  },
  async skills() {
    const rows = await api('/items/skills');
    const opts = cat.categories.map(c => `<optgroup label="${esc(c.name)}">${cat.skills.filter(s => s.category_id === c.id).map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</optgroup>`).join('');
    return `<h1>Skills</h1><form class="panel" onsubmit="event.preventDefault();addItem('skills')"><div class="row">
    <div><label>Skill</label><select id="f_skill_id">${opts}</select></div>
    <div><label>Level</label><select id="f_level">${[1, 2, 3, 4, 5].map(n => `<option>${n}</option>`).join('')}</select></div>
    <div style="flex-grow:3"><label>Evidence (what shows this skill?)</label><input id="f_evidence"></div>
    <div><button class="btn">Add skill</button></div></div></form>
    ${section('Your skills', rows.map(r => card('skills', r, { del: 1 })).join(''), rows.length)}`;
  },
  async projects() { return itemsView('projects'); },
  async certs() { return itemsView('certs'); },
  async review() {
    const all = await Promise.all(['skills', 'projects', 'certs'].map(k => api('/items/' + k + '?status=Pending')));
    const n = all.reduce((a, b) => a + b.length, 0);
    return `<h1>Review queue</h1>${n ? '' : '<div class="empty">All caught up. New submissions will appear here.</div>'}
    ${['skills', 'projects', 'certs'].map((k, i) => all[i].length ? `<h2>${LABEL[k]}</h2>${all[i].map(r => card(k, r, { who: 1, review: 1 })).join('')}` : '').join('')}`;
  },
  async students() {
    return `<h1>Students</h1><div class="panel"><div class="row">
    <div><label>Name</label><input id="s_q"></div>
    <div><label>Has verified skill</label><select id="s_skill"><option value="">Any</option>${cat.skills.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></div>
    <div><label>Minimum level</label><select id="s_lv">${[1, 2, 3, 4, 5].map(n => `<option>${n}</option>`).join('')}</select></div>
    <div><button class="btn" onclick="search()">Search</button></div></div></div><div id="results"></div>`;
  },
  async users() {
    const us = await api('/users');
    return `<h1>Users</h1><form class="panel" onsubmit="event.preventDefault();addUser()"><div class="row">
    <div><label>Full name</label><input id="u_fn" required></div><div><label>Username</label><input id="u_un" required></div>
    <div><label>Password</label><input id="u_pw" type="password" required></div>
    <div><label>Role</label><select id="u_role"><option>student</option><option>faculty</option><option>admin</option></select></div>
    <div><button class="btn">Create user</button></div></div></form>
    <div class="panel"><table><tr><th>Name</th><th>Username</th><th>Role</th><th></th></tr>
    ${us.map(u => `<tr><td>${esc(u.full_name)}</td><td>${esc(u.username)}</td><td>${u.role}</td><td>${u.id === me.id ? '' : `<button class="btn ghost" onclick="delUser(${u.id})">Delete</button>`}</td></tr>`).join('')}</table></div>`;
  },
  async catalog() {
    await refreshCat();
    return `<h1>Skill catalogue</h1><div class="row"><form class="panel" onsubmit="event.preventDefault();addCat()"><label>New category</label><input id="c_name" required><p><button class="btn">Add category</button></p></form>
    <form class="panel" onsubmit="event.preventDefault();addSkill()"><label>New skill</label><input id="k_name" required><label>Category</label>
    <select id="k_cat">${cat.categories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><p><button class="btn">Add skill</button></p></form></div>
    ${cat.categories.map(c => `<div class="panel"><h3>${esc(c.name)}</h3><span class="meta">${cat.skills.filter(s => s.category_id === c.id).map(s => esc(s.name)).join(', ') || 'No skills yet'}</span></div>`).join('')}`;
  },
  async stats() {
    const s = await api('/stats');
    const t = [['Students', s.students], ['Faculty', s.faculty], ['Verified skills', s.skills_verified], ['Awaiting review', s.pending], ['Projects', s.projects], ['Certifications', s.certs]];
    return `<h1>Dashboard</h1><div class="stats">${t.map(([l, n]) => `<div class="panel"><b>${n}</b>${l}</div>`).join('')}</div>`;
  }
};

async function itemsView(kind) {
  const rows = await api('/items/' + kind);
  return `<h1>${LABEL[kind]}</h1><form class="panel" onsubmit="event.preventDefault();addItem('${kind}')"><div class="row">
  ${FIELDS[kind].map(([id, l, t]) => `<div style="${t === 'area' ? 'flex-basis:100%' : ''}"><label>${l}</label>${t === 'area' ? `<textarea id="f_${id}"></textarea>` : `<input id="f_${id}" type="${t || 'text'}">`}</div>`).join('')}
  <div><button class="btn">Add ${kind === 'projects' ? 'project' : 'certification'}</button></div></div></form>
  ${section('Your ' + LABEL[kind].toLowerCase(), rows.map(r => card(kind, r, { del: 1 })).join(''), rows.length)}`;
}
const refreshCat = async () => { cat = await api('/catalog'); };
const reload = () => go(cur);

window.addItem = run(async kind => {
  const ids = kind === 'skills' ? ['skill_id', 'level', 'evidence'] : FIELDS[kind].map(f => f[0]);
  await api('/items/' + kind, 'POST', Object.fromEntries(ids.map(i => [i, val('f_' + i)])));
  toast('Added. It now waits for faculty review.'); reload();
});
window.delItem = run(async (kind, id) => { if (confirm('Delete this entry?')) { await api(`/items/${kind}/${id}`, 'DELETE'); toast('Deleted.'); reload(); } });
window.verify = run(async (kind, id, status) => {
  await api(`/verify/${kind}/${id}`, 'POST', { status, remarks: val('rm' + kind + id) }); toast(status === 'Verified' ? 'Verified.' : 'Rejected.'); reload();
});
window.search = run(async () => {
  const p = new URLSearchParams({ q: val('s_q'), skill: val('s_skill'), min_level: val('s_lv') });
  const r = await api('/students?' + p);
  $('#results').innerHTML = r.length ? `<div class="panel"><table><tr><th>Name</th><th>Verified skills</th><th>Projects</th><th>Certifications</th><th></th></tr>
  ${r.map(s => `<tr><td>${esc(s.full_name)}</td><td>${s.verified_skills}</td><td>${s.projects}</td><td>${s.certs}</td><td><button class="btn ghost" onclick="go('portfolio',${s.id})">View portfolio</button></td></tr>`).join('')}</table></div>`
    : '<div class="empty">No students match. Loosen the filters.</div>';
});
window.addUser = run(async () => { await api('/users', 'POST', { full_name: val('u_fn'), username: val('u_un'), password: val('u_pw'), role: val('u_role') }); toast('User created.'); reload(); });
window.delUser = run(async id => { if (confirm('Delete this user and all their entries?')) { await api('/users/' + id, 'DELETE'); toast('User deleted.'); reload(); } });
window.addCat = run(async () => { await api('/categories', 'POST', { name: val('c_name') }); toast('Category added.'); reload(); });
window.addSkill = run(async () => { await api('/skills', 'POST', { name: val('k_name'), category_id: val('k_cat') }); toast('Skill added.'); reload(); });

boot();
