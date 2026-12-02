"""SSPS backend: Flask REST API + SQLite. Run directly to start the multi-user server."""
import os, sys, io, csv, sqlite3, secrets, hmac, time
from urllib.parse import urlsplit
from datetime import timedelta
from functools import wraps
from xml.sax.saxutils import escape as xe
from flask import Flask, request, jsonify, session, g, send_file

FROZEN = getattr(sys, "frozen", False)
RES = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.dirname(sys.executable) if FROZEN else os.path.dirname(os.path.abspath(__file__))
DATA = os.environ.get("SSPS_DATA_DIR", os.path.join(DATA, "instance"))
os.makedirs(DATA, mode=0o700, exist_ok=True)
DB = os.path.join(DATA, "ssps.db")

app = Flask(__name__, static_folder=os.path.join(RES, "static"), static_url_path="")


def _secret():
    p = os.path.join(DATA, "secret.key")
    try:
        fd = os.open(p, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    except FileExistsError:
        pass
    else:
        with os.fdopen(fd, "w") as f:
            f.write(secrets.token_hex(32))
    with open(p, "r") as f:
        return f.read()


HTTPS = os.getenv("SSPS_HTTPS") == "1"
if HTTPS and not os.environ.get("SSPS_SECRET_KEY"):
    raise RuntimeError("Set SSPS_SECRET_KEY when SSPS_HTTPS=1.")

app.secret_key = os.environ.get("SSPS_SECRET_KEY") or _secret()
app.config.update(SESSION_COOKIE_SAMESITE="Lax", SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SECURE=HTTPS, PERMANENT_SESSION_LIFETIME=timedelta(hours=8), MAX_CONTENT_LENGTH=1024*1024)

SCHEMA = """
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, actor INTEGER, action TEXT, subject TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL, email TEXT DEFAULT '', role TEXT NOT NULL CHECK(role IN('student','faculty','admin')),
  is_public INTEGER NOT NULL DEFAULT 0, show_email INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS skill_categories(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS skills(
  id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, category_id INTEGER NOT NULL REFERENCES skill_categories(id));
CREATE TABLE IF NOT EXISTS student_skills(
  id INTEGER PRIMARY KEY, student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id INTEGER NOT NULL REFERENCES skills(id), level INTEGER NOT NULL CHECK(level BETWEEN 1 AND 5),
  evidence TEXT DEFAULT '', status TEXT DEFAULT 'Pending', remarks TEXT DEFAULT '', verified_by INTEGER,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(student_id, skill_id));
CREATE TABLE IF NOT EXISTS projects(
  id INTEGER PRIMARY KEY, student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL, tech TEXT DEFAULT '', link TEXT DEFAULT '', description TEXT DEFAULT '',
  status TEXT DEFAULT 'Pending', remarks TEXT DEFAULT '', verified_by INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS certifications(
  id INTEGER PRIMARY KEY, student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL, issuer TEXT DEFAULT '', issued_on TEXT DEFAULT '', link TEXT DEFAULT '',
  status TEXT DEFAULT 'Pending', remarks TEXT DEFAULT '', verified_by INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS notifications(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL, kind TEXT DEFAULT '', item_id INTEGER DEFAULT 0, is_read INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS auth_tokens(
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
"""

# kind -> (table, editable columns)
K = {
    "skills": ("student_skills", ["skill_id", "level", "evidence"]),
    "projects": ("projects", ["title", "tech", "link", "description"]),
    "certs": ("certifications", ["title", "issuer", "issued_on", "link"]),
}


def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB, timeout=15)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys=ON")
    return g.db


@app.teardown_appcontext
def _close(_):
    d = g.pop("db", None)
    if d:
        d.close()


def q(sql, a=(), one=False):
    r = db().execute(sql, a).fetchall()
    db().commit()
    return (dict(r[0]) if r else None) if one else [dict(x) for x in r]


def ex(sql, a=()):
    c = db().execute(sql, a)
    db().commit()
    return c.lastrowid


def bad(m, c=400):
    return jsonify(error=m), c


def user_row(uid):
    r = q("SELECT id,username,full_name,email,role,is_public,show_email FROM users WHERE id=?", (uid,), True)
    if r:
        r["is_public"] = bool(r["is_public"])
        r["show_email"] = bool(r["show_email"])
    return r


def _valid_token(token):
    if not token:
        return None
    ex("DELETE FROM auth_tokens WHERE datetime(created_at) <= datetime('now', '-8 hours')")
    return q("SELECT user_id, role FROM auth_tokens WHERE token=?", (token,), True)


def get_current_user():
    token = request.headers.get("X-Auth-Token") or request.headers.get("Authorization", "").replace("Bearer ", "").strip()
    tok = _valid_token(token)
    if tok:
        u = user_row(tok["user_id"])
        if u:
            g.uid = u["id"]
            g.role = u["role"]
            g.token = token
            return u
    if "uid" in session:
        u = user_row(session["uid"])
        if u:
            g.uid = u["id"]
            g.role = u["role"]
            return u
    return None


def current_uid():
    if "uid" in g:
        return g.uid
    u = get_current_user()
    return u["id"] if u else session.get("uid")


def current_role():
    if "role" in g:
        return g.role
    u = get_current_user()
    return u["role"] if u else session.get("role")


def need(*roles):
    def deco(f):
        @wraps(f)
        def w(*a, **k):
            u = get_current_user()
            if not u:
                return bad("Please sign in first.", 401)
            if roles and u["role"] not in roles:
                return bad("You do not have access to this action.", 403)
            return f(*a, **k)
        return w
    return deco


@app.get('/api/csrf')
def csrf():
    return jsonify(token=session.setdefault('csrf', secrets.token_urlsafe(32)))

@app.before_request
def protect():
    if request.path.startswith('/api/') and request.method not in ('GET','HEAD','OPTIONS'):
        token = request.headers.get("X-Auth-Token") or request.headers.get("Authorization", "").replace("Bearer ", "").strip()
        is_token_auth = False
        if token and _valid_token(token):
            is_token_auth = True
        if not is_token_auth:
            if not hmac.compare_digest(session.get('csrf','missing'), request.headers.get('X-CSRF-Token','')):
                return bad('Security token expired. Refresh and retry.',403)
        if request.method in ('POST','PATCH'):
            body = request.get_json(silent=True)
            if body is None and (request.content_length in (0, None) or request.data == b''):
                pass
            elif not isinstance(body, dict):
                return bad('Expected a JSON object.', 400)

@app.after_request
def headers(r):
    r.headers['X-Content-Type-Options']='nosniff'
    r.headers['X-Frame-Options']='SAMEORIGIN'
    r.headers['Referrer-Policy']='no-referrer'
    r.headers['Content-Security-Policy']="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'"
    if os.getenv("SSPS_HTTPS") == "1":
        r.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'
    if request.path.startswith('/api/'): r.headers['Cache-Control']='no-store'
    return r

@app.errorhandler(500)
def internal(e): return bad('Unexpected server error.',500)

# ---------- auth ----------
_RATE_WINDOW = 600
_RATE_MAX = 5
_auth_attempts = {}


def _rate_key(kind, identifier=""):
    ip = request.remote_addr or "unknown"
    return (kind, identifier.lower(), ip)


def _rate_limited(key):
    now = time.time()
    recent = [t for t in _auth_attempts.get(key, []) if now - t < _RATE_WINDOW]
    if recent:
        _auth_attempts[key] = recent
    else:
        _auth_attempts.pop(key, None)
    return len(recent) >= _RATE_MAX


def _record_attempt(key):
    now = time.time()
    recent = [t for t in _auth_attempts.get(key, []) if now - t < _RATE_WINDOW]
    recent.append(now)
    _auth_attempts[key] = recent


@app.post("/api/login")
def login():
    d = request.get_json(silent=True) or {}
    un = d.get("username", "").strip()
    key = _rate_key("login", un)
    if _rate_limited(key):
        return bad("Too many failed login attempts. Please wait 10 minutes and try again.", 429)
    from werkzeug.security import check_password_hash
    u = q("SELECT * FROM users WHERE username=?", (un,), True)
    if not u or not check_password_hash(u["password_hash"], d.get("password", "")):
        _record_attempt(key)
        return bad("Username or password is incorrect.", 401)
    _auth_attempts.pop(key, None)
    tok = secrets.token_hex(32)
    ex("INSERT INTO auth_tokens(token, user_id, role) VALUES(?,?,?)", (tok, u["id"], u["role"]))
    session.clear()
    session.update(uid=u["id"], role=u["role"])
    session.permanent = True
    res = user_row(u["id"])
    res["token"] = tok
    return jsonify(res)


@app.post("/api/register")
def register():
    key = _rate_key("register")
    if _rate_limited(key):
        return bad("Too many registration attempts. Please wait 10 minutes and try again.", 429)
    _record_attempt(key)
    from werkzeug.security import generate_password_hash
    d = request.get_json(silent=True) or {}
    un, pw, fn = d.get("username", "").strip(), d.get("password", ""), d.get("full_name", "").strip()
    if len(un) < 3 or len(pw) < 12 or not fn:
        return bad("Enter a name, a username of 3+ characters and a password of 12+ characters.")
    try:
        uid = ex("INSERT INTO users(username,password_hash,full_name,email,role) VALUES(?,?,?,?,'student')",
                 (un, generate_password_hash(pw), fn, d.get("email", "").strip()))
    except sqlite3.IntegrityError:
        return bad("That username is already taken.", 409)
    tok = secrets.token_hex(32)
    ex("INSERT INTO auth_tokens(token, user_id, role) VALUES(?,?,?)", (tok, uid, "student"))
    session.clear()
    session.update(uid=uid, role="student")
    session.permanent = True
    res = user_row(uid)
    res["token"] = tok
    return jsonify(res)


@app.post("/api/logout")
def logout():
    tok = request.headers.get("X-Auth-Token") or request.headers.get("Authorization", "").replace("Bearer ", "").strip()
    if tok:
        ex("DELETE FROM auth_tokens WHERE token=?", (tok,))
    session.clear()
    return jsonify(ok=True)


@app.get("/api/me")
@need()
def me():
    u = get_current_user()
    if g.get("token"):
        u["token"] = g.token
    return jsonify(u)


# ---------- catalogue ----------
@app.get("/api/catalog")
@need()
def catalog():
    return jsonify(categories=q("SELECT * FROM skill_categories ORDER BY name"),
                   skills=q("SELECT s.id,s.name,s.category_id,c.name AS category FROM skills s "
                            "JOIN skill_categories c ON c.id=s.category_id ORDER BY c.name,s.name"))


@app.post("/api/categories")
@need("admin")
def add_cat():
    n = (request.get_json(silent=True) or {}).get("name", "").strip()
    if not n:
        return bad("Enter a category name.")
    try:
        return jsonify(id=ex("INSERT INTO skill_categories(name) VALUES(?)", (n,)))
    except sqlite3.IntegrityError:
        return bad("That category already exists.", 409)


@app.post("/api/skills")
@need("admin")
def add_skill():
    d = request.get_json(silent=True) or {}
    if not d.get("name", "").strip() or not d.get("category_id"):
        return bad("Enter a skill name and choose a category.")
    try:
        return jsonify(id=ex("INSERT INTO skills(name,category_id) VALUES(?,?)", (d["name"].strip(), d["category_id"])))
    except sqlite3.IntegrityError:
        return bad("That skill already exists.", 409)


# ---------- items (skills / projects / certifications) ----------
def get_items(kind, sid=None, status=None):
    tbl = K[kind][0]
    w, a = [], []
    if sid:
        w.append("t.student_id=?"); a.append(sid)
    if status:
        w.append("t.status=?"); a.append(status)
    where = ("WHERE " + " AND ".join(w)) if w else ""
    if kind == "skills":
        sql = ("SELECT t.*,s.name AS title,c.name AS category,u.full_name AS student FROM student_skills t "
               "JOIN skills s ON s.id=t.skill_id JOIN skill_categories c ON c.id=s.category_id "
               f"JOIN users u ON u.id=t.student_id {where} ORDER BY t.id DESC")
    else:
        sql = f"SELECT t.*,u.full_name AS student FROM {tbl} t JOIN users u ON u.id=t.student_id {where} ORDER BY t.id DESC"
    return q(sql, a)


@app.get("/api/items/<kind>")
@need()
def items(kind):
    if kind not in K:
        return bad("Unknown section.", 404)
    if current_role() == "student":
        return jsonify(get_items(kind, current_uid(), request.args.get("status")))
    return jsonify(get_items(kind, request.args.get("student_id"), request.args.get("status")))


@app.post("/api/items/<kind>")
@need("student")
def add_item(kind):
    if kind not in K:
        return bad("Unknown section.", 404)
    tbl, cols = K[kind]
    d = request.get_json(silent=True) or {}
    vals = [str(d.get(c, "")).strip() for c in cols]
    if any(len(v)>4000 for v in vals):
        return bad("Field too long.")
    if "link" in cols and vals[cols.index("link")]:
        url = urlsplit(vals[cols.index("link")])
        if url.scheme not in ("http", "https") or not url.hostname:
            return bad("Use a valid HTTP or HTTPS link.")
    if not vals[0]:
        return bad("Fill in the required fields.")
    if kind == "skills":
        try:
            vals[0], vals[1] = int(vals[0]), int(vals[1])
        except ValueError:
            return bad("Choose a skill and a level.")
        if not 1 <= vals[1] <= 5:
            return bad("Level must be between 1 and 5.")
    try:
        iid = ex(f"INSERT INTO {tbl}(student_id,{','.join(cols)}) VALUES(?{',?' * len(cols)})", [current_uid(), *vals])
    except sqlite3.IntegrityError:
        return bad("You have already added this skill. Delete it first to change the level.", 409)
    return jsonify(id=iid)


@app.delete("/api/items/<kind>/<int:iid>")
@need("student", "admin")
def del_item(kind, iid):
    if kind not in K:
        return bad("Unknown section.", 404)
    tbl = K[kind][0]
    row = q(f"SELECT student_id FROM {tbl} WHERE id=?", (iid,), True)
    if not row or (current_role() == "student" and row["student_id"] != current_uid()):
        return bad("Item not found.", 404)
    ex(f"DELETE FROM {tbl} WHERE id=?", (iid,))
    return jsonify(ok=True)


def _apply_verify(kind, iid, st, rm, actor_uid):
    tbl = K[kind][0]
    if kind == "skills":
        item_row = q("SELECT t.student_id, s.name AS title FROM student_skills t JOIN skills s ON s.id=t.skill_id WHERE t.id=? AND t.status='Pending'", (iid,), True)
    else:
        item_row = q(f"SELECT student_id, title FROM {tbl} WHERE id=? AND status='Pending'", (iid,), True)
    if not item_row:
        return False
    c = db().execute(f"UPDATE {tbl} SET status=?,remarks=?,verified_by=? WHERE id=? AND status='Pending'", (st, rm, actor_uid, iid))
    if not c.rowcount:
        return False
    db().execute("INSERT INTO audit(actor,action,subject) VALUES(?,?,?)", (actor_uid, st, f"{kind}:{iid}"))
    msg = f"Your {kind[:-1] if kind.endswith('s') else kind} '{item_row['title']}' was {st.lower()}."
    if rm:
        msg += f" Remark: {rm}"
    db().execute("INSERT INTO notifications(user_id, message, kind, item_id) VALUES(?,?,?,?)",
                 (item_row['student_id'], msg, kind, iid))
    return True


@app.post("/api/verify/<kind>/<int:iid>")
@need("faculty", "admin")
def verify(kind, iid):
    if kind not in K:
        return bad("Unknown section.", 404)
    d = request.get_json(silent=True) or {}
    st, rm = d.get("status"), d.get("remarks", "").strip()
    if st not in ("Verified", "Rejected"):
        return bad("Choose Verified or Rejected.")
    if st == "Rejected" and not rm:
        return bad("Add a remark explaining the rejection.")
    ok = _apply_verify(kind, iid, st, rm, current_uid())
    if not ok:
        return bad("Submission not found or already reviewed.", 409)
    db().commit()
    return jsonify(ok=True)


@app.post("/api/verify/batch")
@need("faculty", "admin")
def verify_batch():
    d = request.get_json(silent=True) or {}
    items = d.get("items", [])
    st, rm = d.get("status"), d.get("remarks", "").strip()
    if not isinstance(items, list) or not items:
        return bad("No items selected.")
    if st not in ("Verified", "Rejected"):
        return bad("Choose Verified or Rejected.")
    if st == "Rejected" and not rm:
        return bad("Add a remark explaining the rejection.")
    count = 0
    for it in items:
        k, iid = it.get("kind"), it.get("id")
        if k in K and iid:
            try:
                if _apply_verify(k, int(iid), st, rm, current_uid()):
                    count += 1
            except (ValueError, TypeError):
                continue
    db().commit()
    return jsonify(ok=True, count=count)


@app.get("/api/notifications")
@need()
def get_notifications():
    unread = q("SELECT COUNT(*) AS n FROM notifications WHERE user_id=? AND is_read=0", (current_uid(),), True)["n"]
    rows = q("SELECT id, message, kind, item_id, is_read, created_at FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 25", (current_uid(),))
    return jsonify(unread=unread, notifications=rows)


@app.post("/api/notifications/read")
@need()
def read_notifications():
    db().execute("UPDATE notifications SET is_read=1 WHERE user_id=?", (current_uid(),))
    db().commit()
    return jsonify(ok=True)


@app.get("/api/pipeline/<role>")
@need()
def role_pipeline(role):
    c_uid = current_uid()
    c_role = current_role()
    if role == "student":
        sid = request.args.get("student_id")
        if not sid or c_role == "student":
            sid = c_uid
        else:
            try:
                sid = int(sid)
            except ValueError:
                sid = c_uid
        
        st_user = q("SELECT id, username, full_name FROM users WHERE id=? AND role='student'", (sid,), True)
        if not st_user:
            return bad("Student not found.", 404)
        
        skills = get_items("skills", sid)
        projects = get_items("projects", sid)
        certs = get_items("certs", sid)
        all_items = skills + projects + certs
        
        skills_cnt = len(skills)
        proj_cert_cnt = len(projects) + len(certs)
        pending_cnt = sum(1 for x in all_items if x["status"] == "Pending")
        verified_cnt = sum(1 for x in all_items if x["status"] == "Verified")
        rejected_cnt = sum(1 for x in all_items if x["status"] == "Rejected")
        
        stages = [
            {
                "id": 1,
                "title": "Skill Self-Assessment",
                "desc": "Select institutional skills and declare 1-5 proficiency with proof context",
                "status": "completed" if skills_cnt > 0 else "active",
                "metric": f"{skills_cnt} skill{'s' if skills_cnt != 1 else ''} submitted",
                "icon": "skills"
            },
            {
                "id": 2,
                "title": "Artifact & Project Proof",
                "desc": "Submit repository links, live demos, and credential validations",
                "status": "completed" if proj_cert_cnt > 0 else ("active" if skills_cnt > 0 else "pending"),
                "metric": f"{proj_cert_cnt} artifact{'s' if proj_cert_cnt != 1 else ''} provided",
                "icon": "projects"
            },
            {
                "id": 3,
                "title": "Faculty Evaluation",
                "desc": "Academic evaluators audit proof, calibrate level ratings, and formulate remarks",
                "status": "active" if pending_cnt > 0 else ("completed" if verified_cnt > 0 else "pending"),
                "metric": f"{pending_cnt} item{'s' if pending_cnt != 1 else ''} in queue" if pending_cnt > 0 else ("Reviewed" if verified_cnt > 0 else "Waiting for items"),
                "icon": "review"
            },
            {
                "id": 4,
                "title": "Endorsement & Calibration",
                "desc": "Submissions officially verified and recorded in the institutional audit log",
                "status": "completed" if verified_cnt > 0 else ("active" if pending_cnt > 0 else "pending"),
                "metric": f"{verified_cnt} verified endorsement{'s' if verified_cnt != 1 else ''}",
                "icon": "certs"
            },
            {
                "id": 5,
                "title": "Recruiter Publishing",
                "desc": "Live public recruiter profile at /p/username and verified PDF transcript export",
                "status": "completed" if verified_cnt > 0 else "pending",
                "metric": f"Profile live (/p/{st_user['username']})" if verified_cnt > 0 else "Requires 1+ verified skill",
                "icon": "portfolio"
            }
        ]
        completed = sum(1 for s in stages if s["status"] == "completed")
        pct = int((completed / len(stages)) * 100)
        
        next_step = "Add your first skill to begin your portfolio pipeline."
        if completed == 1:
            next_step = "Add a project repository or certification to provide rich proof."
        elif completed == 2:
            next_step = "Your submissions are queued for faculty review."
        elif completed >= 3 and verified_cnt > 0:
            next_step = f"Portfolio pipeline active! Share your recruiter link: /p/{st_user['username']}"
            
        return jsonify(
            role="student",
            stages=stages,
            completed_stages=completed,
            total_stages=len(stages),
            progress_pct=pct,
            next_step=next_step,
            metrics={"skills": skills_cnt, "projects_certs": proj_cert_cnt, "pending": pending_cnt, "verified": verified_cnt, "rejected": rejected_cnt}
        )

    elif role == "faculty":
        if c_role not in ("faculty", "admin"):
            return bad("Faculty access required.", 403)
        
        all_pending = [len(get_items(k, status="Pending")) for k in ("skills", "projects", "certs")]
        pending_total = sum(all_pending)
        
        reviews_done = q("SELECT COUNT(*) AS n FROM audit WHERE actor=? AND action IN ('Verified','Rejected')", (c_uid,), True)["n"]
        verified_done = q("SELECT COUNT(*) AS n FROM audit WHERE actor=? AND action='Verified'", (c_uid,), True)["n"]
        students_cnt = q("SELECT COUNT(*) AS n FROM users WHERE role='student'", one=True)["n"]
        active_talent = q("SELECT COUNT(DISTINCT student_id) AS n FROM student_skills WHERE status='Verified'", one=True)["n"]
        
        stages = [
            {
                "id": 1,
                "title": "Queue Intake & Routing",
                "desc": "Incoming student submissions routed to department evaluation queue",
                "status": "completed" if pending_total == 0 else "active",
                "metric": f"{pending_total} pending item{'s' if pending_total != 1 else ''} awaiting evaluation",
                "icon": "review"
            },
            {
                "id": 2,
                "title": "Evidence & Code Audit",
                "desc": "Inspect external code repositories, demo links, and credential validity",
                "status": "active" if pending_total > 0 else "completed",
                "metric": f"{all_pending[0]} skills, {all_pending[1] + all_pending[2]} projects/certs",
                "icon": "projects"
            },
            {
                "id": 3,
                "title": "Formative Feedback & Remarks",
                "desc": "Calibrate level 1-5 ratings and provide constructive guidance remarks",
                "status": "completed" if reviews_done > 0 else "active",
                "metric": f"{reviews_done} review evaluations recorded by you",
                "icon": "skills"
            },
            {
                "id": 4,
                "title": "Batch & Individual Endorsements",
                "desc": "Approve verified submissions and seal with evaluator credentials",
                "status": "completed" if verified_done > 0 else "active",
                "metric": f"{verified_done} verified endorsement decisions made",
                "icon": "certs"
            },
            {
                "id": 5,
                "title": "Talent Indexing & Discovery",
                "desc": "Search verified talent across disciplines by proficiency levels",
                "status": "completed" if active_talent > 0 else "active",
                "metric": f"{active_talent} of {students_cnt} students verified in talent directory",
                "icon": "users"
            }
        ]
        completed = sum(1 for s in stages if s["status"] == "completed")
        pct = int((completed / len(stages)) * 100)
        
        return jsonify(
            role="faculty",
            stages=stages,
            completed_stages=completed,
            total_stages=len(stages),
            progress_pct=pct,
            metrics={"pending": pending_total, "reviews_done": reviews_done, "verified_done": verified_done, "active_talent": active_talent, "total_students": students_cnt}
        )

    elif role == "admin":
        if c_role != "admin":
            return bad("Administrator access required.", 403)
        
        cats_cnt = q("SELECT COUNT(*) AS n FROM skill_categories", one=True)["n"]
        skills_cnt = q("SELECT COUNT(*) AS n FROM skills", one=True)["n"]
        students_cnt = q("SELECT COUNT(*) AS n FROM users WHERE role='student'", one=True)["n"]
        faculty_cnt = q("SELECT COUNT(*) AS n FROM users WHERE role='faculty'", one=True)["n"]
        pending_total = sum(len(get_items(k, status="Pending")) for k in ("skills", "projects", "certs"))
        audit_cnt = q("SELECT COUNT(*) AS n FROM audit", one=True)["n"]
        
        stages = [
            {
                "id": 1,
                "title": "Taxonomy & Catalogue Governance",
                "desc": "Centralized skill categories and competency framework taxonomy",
                "status": "completed" if cats_cnt > 0 and skills_cnt > 0 else "active",
                "metric": f"{cats_cnt} categories, {skills_cnt} curated skills",
                "icon": "catalog"
            },
            {
                "id": 2,
                "title": "Account Provisioning & RBAC",
                "desc": "Provision faculty evaluators and onboard student cohorts",
                "status": "completed" if students_cnt > 0 and faculty_cnt > 0 else "active",
                "metric": f"{students_cnt} students, {faculty_cnt} faculty evaluators",
                "icon": "users"
            },
            {
                "id": 3,
                "title": "Supervisory Queue Health",
                "desc": "Institutional quality control and evaluation queue health monitoring",
                "status": "completed" if pending_total == 0 else "active",
                "metric": f"{pending_total} system-wide pending items in queue",
                "icon": "review"
            },
            {
                "id": 4,
                "title": "Audit Trail & Integrity Compliance",
                "desc": "Tamper-evident verification decisions and security event logs",
                "status": "completed" if audit_cnt > 0 else "active",
                "metric": f"{audit_cnt} compliance audit events recorded",
                "icon": "audit"
            },
            {
                "id": 5,
                "title": "Accreditation & Data Reporting",
                "desc": "Generate official ABET/NAAC CSV dataset exports and certified archives",
                "status": "completed",
                "metric": "3 CSV exports available (Students, Skills, Audit)",
                "icon": "analytics"
            }
        ]
        completed = sum(1 for s in stages if s["status"] == "completed")
        pct = int((completed / len(stages)) * 100)
        
        return jsonify(
            role="admin",
            stages=stages,
            completed_stages=completed,
            total_stages=len(stages),
            progress_pct=pct,
            metrics={"cats": cats_cnt, "skills": skills_cnt, "students": students_cnt, "faculty": faculty_cnt, "pending": pending_total, "audit": audit_cnt}
        )
    else:
        return bad("Unknown pipeline role.", 404)


# ---------- students & portfolio ----------
@app.get("/api/students")
@need("faculty", "admin")
def students():
    a = request.args
    sql = ("SELECT u.id,u.full_name,u.email,"
           "(SELECT COUNT(*) FROM student_skills WHERE student_id=u.id AND status='Verified') AS verified_skills,"
           "(SELECT COUNT(*) FROM projects WHERE student_id=u.id) AS projects,"
           "(SELECT COUNT(*) FROM certifications WHERE student_id=u.id) AS certs "
           "FROM users u WHERE u.role='student' AND u.full_name LIKE ?")
    p = [f"%{a.get('q', '')}%"]
    if a.get("skill"):
        sql += (" AND EXISTS(SELECT 1 FROM student_skills ss WHERE ss.student_id=u.id AND ss.skill_id=? "
                "AND ss.level>=? AND ss.status='Verified')")
        p += [a["skill"], a.get("min_level") or 1]
    return jsonify(q(sql + " ORDER BY u.full_name", p))


def portfolio_data(sid):
    return dict(user=q("SELECT id,full_name,email FROM users WHERE id=? AND role='student'", (sid,), True),
                skills=get_items("skills", sid), projects=get_items("projects", sid), certs=get_items("certs", sid))


def can_see(sid):
    return current_role() != "student" or current_uid() == sid


@app.get("/api/portfolio/<int:sid>")
@need()
def portfolio(sid):
    if not can_see(sid):
        return bad("You can only view your own portfolio.", 403)
    d = portfolio_data(sid)
    return jsonify(d) if d["user"] else bad("Student not found.", 404)


def _generate_pdf(d):
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib import colors
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
    st = getSampleStyleSheet()
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, title=f"{d['user']['full_name']} - Skill Portfolio")
    el = [Paragraph(xe(d["user"]["full_name"]), st["Title"]), Paragraph(xe(d["user"]["email"] or ""), st["Normal"]),
          Spacer(1, 12), Paragraph("Verified Skills", st["Heading2"])]
    sk = [["Skill", "Category", "Level"]] + [[s["title"], s["category"], f"{s['level']}/5"]
                                              for s in d["skills"] if s["status"] == "Verified"]
    if len(sk) == 1:
        sk.append(["No verified skills yet", "—", "—"])
    t = Table(sk, colWidths=[200, 160, 60])
    t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0b1f3a")),
                           ("TEXTCOLOR", (0, 0), (-1, 0), colors.white), ("GRID", (0, 0), (-1, -1), .5, colors.grey)]))
    el.append(t)
    for title, key, meta in (("Projects", "projects", lambda x: x["tech"]), ("Certifications", "certs", lambda x: f"{x['issuer']} {x['issued_on']}")):
        el += [Spacer(1, 12), Paragraph(title, st["Heading2"])]
        verified_items = [i for i in d[key] if i["status"] == "Verified"]
        if not verified_items:
            el.append(Paragraph(f"No verified {key.lower()} yet.", st["BodyText"]))
        for x in verified_items:
            el.append(Paragraph(f"<b>{xe(x['title'])}</b> - {xe(meta(x))}", st["Normal"]))
            if x.get("description"):
                el.append(Paragraph(xe(x["description"]), st["BodyText"]))
    doc.build(el)
    buf.seek(0)
    return send_file(buf, mimetype="application/pdf", as_attachment=True,
                     download_name=f"portfolio_{d['user']['full_name'].replace(' ', '_')}.pdf")


@app.get("/api/portfolio/<int:sid>/pdf")
@need()
def portfolio_pdf(sid):
    if not can_see(sid):
        return bad("You can only view your own portfolio.", 403)
    d = portfolio_data(sid)
    if not d["user"]:
        return bad("Student not found.", 404)
    return _generate_pdf(d)


@app.get("/api/public/portfolio/<username>/pdf")
def public_portfolio_pdf(username):
    u = q("SELECT id, username, full_name, email, is_public, show_email FROM users WHERE username=? AND role='student'", (username.strip(),), True)
    if not u or not u["is_public"]:
        return bad("Student not found.", 404)
    d = portfolio_data(u["id"])
    if not u["show_email"]:
        d["user"]["email"] = ""
    return _generate_pdf(d)


@app.get("/api/public/portfolio/<username>")
def public_portfolio(username):
    u = q("SELECT id, username, full_name, email, is_public, show_email, created_at FROM users WHERE username=? AND role='student'", (username.strip(),), True)
    if not u or not u["is_public"]:
        return bad("Candidate portfolio not found.", 404)
    sid = u["id"]
    skills = q("SELECT t.id, t.skill_id, t.level, t.evidence, t.status, s.name AS title, c.name AS category FROM student_skills t "
               "JOIN skills s ON s.id=t.skill_id JOIN skill_categories c ON c.id=s.category_id "
               "WHERE t.student_id=? AND t.status='Verified' ORDER BY c.name, s.name", (sid,))
    projects = q("SELECT id, title, tech, link, description, status FROM projects WHERE student_id=? AND status='Verified' ORDER BY id DESC", (sid,))
    certs = q("SELECT id, title, issuer, issued_on, link, status FROM certifications WHERE student_id=? AND status='Verified' ORDER BY id DESC", (sid,))

    cat_map = {}
    for s in skills:
        c = s["category"]
        if c not in cat_map:
            cat_map[c] = []
        cat_map[c].append(s["level"])

    radar = [{"category": k, "avg_level": round(sum(v) / len(v), 1), "count": len(v)} for k, v in cat_map.items()]
    user_payload = {"id": u["id"], "username": u["username"], "full_name": u["full_name"], "member_since": u["created_at"]}
    if u["show_email"] and u["email"]:
        user_payload["email"] = u["email"]
    return jsonify(
        user=user_payload,
        skills=skills,
        projects=projects,
        certs=certs,
        radar=radar
    )


# ---------- admin ----------
@app.get('/api/audit')
@need('admin', 'faculty')
def audit():
    return jsonify(q('SELECT * FROM audit ORDER BY id DESC LIMIT 200'))

@app.get('/api/privacy')
@need()
def privacy():
    return jsonify(storage='Private server-side SQLite database', role=current_role(), access='Students: own records; faculty: institutional review; administrators: institutional oversight.', encryption='Passwords are hashed. Database files require host-level access protection and encryption.', sharing='Verified PDF exports are downloaded only by authorized users.')


@app.post('/api/privacy')
@need()
def update_privacy():
    d = request.get_json(silent=True) or {}
    u = q("SELECT is_public, show_email FROM users WHERE id=?", (current_uid(),), True)
    if not u:
        return bad("User not found.", 404)
    is_public = int(bool(d["is_public"])) if "is_public" in d else u["is_public"]
    show_email = int(bool(d["show_email"])) if "show_email" in d else u["show_email"]
    ex("UPDATE users SET is_public=?, show_email=? WHERE id=?", (is_public, show_email, current_uid()))
    return jsonify(ok=True, is_public=bool(is_public), show_email=bool(show_email))

@app.get("/api/stats")
@need("admin")
def stats():
    c = lambda s: q(s, one=True)["n"]
    return jsonify(students=c("SELECT COUNT(*) n FROM users WHERE role='student'"),
                   faculty=c("SELECT COUNT(*) n FROM users WHERE role='faculty'"),
                   skills_verified=c("SELECT COUNT(*) n FROM student_skills WHERE status='Verified'"),
                   pending=sum(c(f"SELECT COUNT(*) n FROM {t} WHERE status='Pending'") for t, _ in K.values()),
                   projects=c("SELECT COUNT(*) n FROM projects"), certs=c("SELECT COUNT(*) n FROM certifications"))


@app.get("/api/users")
@need("admin")
def users():
    return jsonify(q("SELECT id,username,full_name,email,role FROM users ORDER BY role,full_name"))


@app.post("/api/users")
@need("admin")
def add_user():
    from werkzeug.security import generate_password_hash
    d = request.get_json(silent=True) or {}
    if d.get("role") not in ("student", "faculty", "admin") or len(d.get("username", "")) < 3 \
            or len(d.get("password", "")) < 12 or not d.get("full_name", "").strip():
        return bad("Enter a name, role, username (3+) and password (12+).")
    try:
        return jsonify(id=ex("INSERT INTO users(username,password_hash,full_name,email,role) VALUES(?,?,?,?,?)",
                             (d["username"].strip(), generate_password_hash(d["password"]), d["full_name"].strip(),
                              d.get("email", ""), d["role"])))
    except sqlite3.IntegrityError:
        return bad("That username is already taken.", 409)


@app.delete("/api/users/<int:uid>")
@need("admin")
def del_user(uid):
    if uid == current_uid():
        return bad("You cannot delete your own account.")
    ex("DELETE FROM auth_tokens WHERE user_id=?", (uid,))
    ex("DELETE FROM users WHERE id=?", (uid,))
    return jsonify(ok=True)


@app.post("/api/users/<int:uid>/reset-password")
@need("admin")
def reset_password(uid):
    d = request.get_json(silent=True) or {}
    new_pw = d.get("password", "")
    if len(new_pw) < 12:
        return bad("New password must be at least 12 characters.")
    user = q("SELECT id, username FROM users WHERE id=?", (uid,), True)
    if not user:
        return bad("User not found.", 404)
    from werkzeug.security import generate_password_hash
    db().execute("UPDATE users SET password_hash=? WHERE id=?", (generate_password_hash(new_pw), uid))
    db().execute("DELETE FROM auth_tokens WHERE user_id=?", (uid,))
    db().execute("INSERT INTO audit(actor,action,subject) VALUES(?,?,?)", (current_uid(), "PasswordReset", f"user:{uid}"))
    db().commit()
    return jsonify(ok=True)


@app.get("/api/export/<dataset>")
@need("admin")
def export_csv(dataset):
    if dataset not in ("students", "skills", "audit"):
        return bad("Unknown export dataset.", 404)
    buf = io.StringIO()
    w = csv.writer(buf)
    if dataset == "students":
        w.writerow(["ID", "Username", "Full Name", "Email", "Verified Skills", "Projects", "Certifications", "Registered At"])
        rows = q("SELECT u.id, u.username, u.full_name, u.email, "
                 "(SELECT COUNT(*) FROM student_skills WHERE student_id=u.id AND status='Verified') AS verified_skills, "
                 "(SELECT COUNT(*) FROM projects WHERE student_id=u.id) AS projects, "
                 "(SELECT COUNT(*) FROM certifications WHERE student_id=u.id) AS certs, "
                 "u.created_at FROM users u WHERE u.role='student' ORDER BY u.full_name")
        for r in rows:
            w.writerow([r["id"], r["username"], r["full_name"], r["email"], r["verified_skills"], r["projects"], r["certs"], r["created_at"]])
    elif dataset == "skills":
        w.writerow(["Student ID", "Student Name", "Category", "Skill Name", "Level", "Status", "Evidence", "Remarks", "Created At"])
        rows = q("SELECT u.id AS sid, u.full_name, c.name AS category, s.name AS skill, ss.level, ss.status, ss.evidence, ss.remarks, ss.created_at "
                 "FROM student_skills ss JOIN users u ON u.id=ss.student_id JOIN skills s ON s.id=ss.skill_id JOIN skill_categories c ON c.id=s.category_id "
                 "ORDER BY c.name, s.name, u.full_name")
        for r in rows:
            w.writerow([r["sid"], r["full_name"], r["category"], r["skill"], r["level"], r["status"], r["evidence"], r["remarks"], r["created_at"]])
    elif dataset == "audit":
        w.writerow(["ID", "Timestamp", "Actor ID", "Actor Name", "Action", "Subject"])
        rows = q("SELECT a.id, a.created_at, a.actor, COALESCE(u.full_name, 'System') AS actor_name, a.action, a.subject "
                 "FROM audit a LEFT JOIN users u ON u.id=a.actor ORDER BY a.id DESC")
        for r in rows:
            w.writerow([r["id"], r["created_at"], r["actor"], r["actor_name"], r["action"], r["subject"]])
    
    mem = io.BytesIO()
    mem.write(buf.getvalue().encode("utf-8-sig"))
    mem.seek(0)
    return send_file(mem, mimetype="text/csv", as_attachment=True, download_name=f"ssps_export_{dataset}.csv")


@app.get("/api/monitor/<dataset>")
@need("admin")
def monitor_json(dataset):
    """Live JSON monitoring endpoint for administrators to inspect active tokens and system state."""
    if dataset == "tokens":
        rows = q("""
            SELECT t.token, t.user_id, u.username, u.full_name, u.email, t.role, t.created_at
            FROM auth_tokens t
            JOIN users u ON t.user_id = u.id
            ORDER BY t.created_at DESC
        """)
        return jsonify(total_active_tokens=len(rows), tokens=rows)
    elif dataset == "all":
        tokens = q("SELECT t.token, t.user_id, u.username, u.full_name, t.role, t.created_at FROM auth_tokens t JOIN users u ON t.user_id = u.id ORDER BY t.created_at DESC")
        users = q("SELECT id, username, full_name, email, role, created_at FROM users ORDER BY id")
        skills = q("SELECT ss.id, ss.student_id, u.username, s.name AS skill_name, ss.level, ss.status, ss.evidence, ss.remarks FROM student_skills ss JOIN users u ON ss.student_id=u.id JOIN skills s ON ss.skill_id=s.id ORDER BY ss.id DESC")
        projects = q("SELECT p.id, p.student_id, u.username, p.title, p.tech, p.link, p.status FROM projects p JOIN users u ON p.student_id=u.id ORDER BY p.id DESC")
        certs = q("SELECT c.id, c.student_id, u.username, c.title, c.issuer, c.status FROM certifications c JOIN users u ON c.student_id=u.id ORDER BY c.id DESC")
        audit = q("SELECT a.id, a.actor, u.username, a.action, a.subject, a.created_at FROM audit a LEFT JOIN users u ON a.actor=u.id ORDER BY a.id DESC LIMIT 50")
        return jsonify(active_tokens=tokens, users=users, skills=skills, projects=projects, certifications=certs, audit_trail=audit)
    return bad("Unknown dataset. Use 'tokens' or 'all'.", 404)


@app.get("/healthz")
def healthz():
    q("SELECT 1", one=True)
    return jsonify(ok=True)


@app.get("/")
def index():
    return app.send_static_file("index.html")


@app.get("/student")
def student_page():
    return app.send_static_file("student.html")


@app.get("/faculty")
def faculty_page():
    return app.send_static_file("faculty.html")


@app.get("/admin")
def admin_page():
    return app.send_static_file("admin.html")


@app.get("/login")
def login_page():
    return app.send_static_file("index.html")


@app.get("/p/<username>")
def public_portfolio_page(username):
    return app.send_static_file("public_portfolio.html")


# ---------- startup ----------
def init():
    from werkzeug.security import generate_password_hash
    _auth_attempts.clear()
    con = sqlite3.connect(DB)
    con.execute("PRAGMA journal_mode=WAL")
    con.executescript(SCHEMA)
    cols = {r[1] for r in con.execute("PRAGMA table_info(users)").fetchall()}
    if "is_public" not in cols:
        con.execute("ALTER TABLE users ADD COLUMN is_public INTEGER NOT NULL DEFAULT 0")
    if "show_email" not in cols:
        con.execute("ALTER TABLE users ADD COLUMN show_email INTEGER NOT NULL DEFAULT 0")
    if not con.execute("SELECT 1 FROM users").fetchone():
        password = os.environ.get('SSPS_ADMIN_PASSWORD')
        if not password or len(password)<12:
            raise RuntimeError('Set SSPS_ADMIN_PASSWORD to a unique password of at least 12 characters before first startup.')
        con.execute(
            "INSERT INTO users(username,password_hash,full_name,role) VALUES(?,?,?,?)",
            ("admin", generate_password_hash(password), "Administrator", "admin"),
        )
        cats = {"Programming": ["Python", "Java", "C/C++", "JavaScript", "SQL"],
                "Web & Design": ["HTML/CSS", "UI/UX Design", "Streamlit", "Flask"],
                "Data & AI": ["Data Analysis", "Machine Learning"],
                "Core CS": ["Operating Systems", "Data Structures", "Networking"],
                "Soft Skills": ["Communication", "Teamwork", "Leadership"]}
        for c, ss in cats.items():
            cid = con.execute("INSERT INTO skill_categories(name) VALUES(?)", (c,)).lastrowid
            con.executemany("INSERT INTO skills(name,category_id) VALUES(?,?)", [(s, cid) for s in ss])
    con.commit()
    con.close()


def serve(host="127.0.0.1", port=5000):
    init()
    from waitress import serve as s
    print(f"SSPS server running on http://{host}:{port}")
    s(app, host=host, port=port, threads=8)


if __name__ == "__main__":
    serve()
