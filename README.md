<div align="center">

# Skillfolio — Student Skill Portfolio System (SSPS)

**A single-institution competency portfolio, faculty evaluation, and academic governance platform.**

![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square&logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.1.3-000000?style=flat-square&logo=flask&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-WAL%20Mode-003B57?style=flat-square&logo=sqlite&logoColor=white)
![Waitress](https://img.shields.io/badge/WSGI-Waitress-2563EB?style=flat-square)
![Frontend](https://img.shields.io/badge/Frontend-Vanilla%20JS%20%2B%20SVG-0D9488?style=flat-square)
![Desktop](https://img.shields.io/badge/Desktop-PyWebView-7C3AED?style=flat-square)

[Workspaces](#workspaces) • [Workflow](#verification-workflow) • [Quick Start](#quick-start) • [Environment Variables](#environment-variables) • [Testing](#testing--monitoring) • [Security](#storage--security-architecture)

</div>

---

## Overview

**Skillfolio (SSPS)** connects **Students**, **Faculty Evaluators**, and **Institutional Administrators** in one unified verification workflow. Students catalog skills and project artifacts, faculty audit evidence and issue formative endorsements, and verified achievements power dynamic competency radar profiles, certified PDF transcripts, and opt-in public recruiter URLs.

### Platform Highlights

* **Hardened Multi-Account Sessions** — Sign in to multiple Student, Faculty, and Admin accounts concurrently on the same device using HttpOnly, SameSite=Lax cookies backed by SHA-256 hashed, 8-hour expiring tokens in SQLite (`auth_tokens`). Zero tokens are stored in `localStorage` or `sessionStorage`.
* **Opt-In Public Sharing & Email Privacy** — Student public portfolios (`/p/<username>` and `/api/public/...`) and public email display (`is_public`, `show_email`) are **off by default** and controlled in **Student Portal → Privacy & Data**.
* **Role-Specific Verification Pipelines** — Dedicated 5-stage progress trackers for Student portfolios and Faculty evaluation queues, with atomic transaction locking for concurrent reviews.
* **Competency Radar Profiling** — Live SVG radar visualization mapping verified proficiency across *Programming*, *Web & Design*, *Data & AI*, *Core CS*, and *Soft Skills*.
* **Certified Exports** — Server-generated verified PDF transcripts (ReportLab) and CSV formula-injection-sanitized institutional exports (`students`, `skills`, `audit`).

---

## Workspaces

| Portal | Route | Audience | Core Capabilities |
| :--- | :--- | :--- | :--- |
| **Portal Hub** | `/` | All Users | Unified workspace selector, login, and new student registration |
| **Student Portal** | `/student` | Students | Self-assess skills (1–5), submit projects & certs, manage privacy toggles, export verified PDFs |
| **Faculty Portal** | `/faculty` | Evaluators | Audit evidence links, single & batch verify/reject with remarks, search verified talent |
| **Admin Console** | `/admin` | Administrators | Provision users, reset passwords, manage skill taxonomy, export CSVs, inspect audit logs |
| **Public Portfolio** | `/p/<username>` | Recruiters | Opt-in read-only profile with verified achievements, competency radar, and PDF download |
| **Health Check** | `/healthz` | Monitoring | Public `GET` returning `{"ok": true}` after a lightweight SQLite check |

---

## Verification Workflow

```mermaid
flowchart LR
    A["Student Submission<br/>(Skills, Projects, Certs)"] --> B["Pending Review Queue<br/>(Status: Pending)"]
    B --> C{"Faculty Audit<br/>& Calibration"}
    C -- "Verified" --> D["Endorsed Record<br/>+ Audit Log Entry"]
    C -- "Rejected + Remarks" --> E["Student Revision<br/>& Resubmission"]
    D --> F["Opt-In Public Profile (/p/username)<br/>& Certified PDF Transcript"]
```

---

## Quick Start

### 1. Install Dependencies
Server dependencies are pinned in `requirements.txt` (`Flask`, `waitress`, `reportlab`). Desktop dependencies (`pywebview`, `pyinstaller`) live separately in `requirements-desktop.txt`.

```powershell
py -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
```

### 2. Set Required Admin Password
No default passwords or seeded faculty/student accounts exist. On first startup, `init()` creates **only** the `admin` account using `SSPS_ADMIN_PASSWORD` (minimum 12 characters):

```powershell
$env:SSPS_ADMIN_PASSWORD = Read-Host "Choose a unique admin password (12+ characters)"
```

### 3. Launch the Server
```powershell
.\.venv\Scripts\python app.py
```
Open **`http://localhost:5000`** and sign in as `admin` with your chosen password.
* Provision faculty accounts from **Admin Console → Users**.
* Students can register themselves from `/student` or `/`.
* Students who want a shareable `/p/<username>` link must enable **Enable Public Portfolio Link** (and optionally **Show Email on Public Portfolio & PDF**) under **Student Portal → Privacy & Data**.

### 4. Optional Demo Data (Development / Presentation Only)
```powershell
$env:SSPS_ALLOW_DEMO_SEED = "1"
python seed_demo.py
```

### 5. Optional Desktop Client & Packaging
```powershell
.\.venv\Scripts\python -m pip install -r requirements-desktop.txt
.\.venv\Scripts\python desktop.py
```
To build Windows executables (`SSPS.exe` and `SSPS-Server.exe` into `dist/`), install `requirements-desktop.txt` and run `build.bat`.

---

## Environment Variables

See [`.env.example`](.env.example) for a template and [`DEPLOYMENT.md`](DEPLOYMENT.md) for cloud deployment details.

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | Cloud | `5000` | Binds `0.0.0.0:$PORT` via Waitress when set (localhost `127.0.0.1` when unset). |
| `SSPS_ADMIN_PASSWORD` | First start | — | Initial `admin` password (12+ characters). Required when `users` is empty. |
| `SSPS_DATA_DIR` | Cloud / Custom | `./instance` | Persistent private directory storing `ssps.db` and `secret.key`. |
| `SSPS_SECRET_KEY` | Yes when `SSPS_HTTPS=1` or `PORT` set | Generated `instance/secret.key` (`0600`) | Flask session signing key. Startup raises `RuntimeError` if omitted in HTTPS/cloud mode. |
| `SSPS_HTTPS` | Production (`1`) | `0` | Enables `SESSION_COOKIE_SECURE` and `Strict-Transport-Security`. |
| `SSPS_TRUST_PROXY` | Behind proxy (`1`) | `0` | Enables `ProxyFix` for trusted reverse-proxy `X-Forwarded-*` headers. |

---

## Interface Previews

Redacted application screenshots are stored in [`docs/screenshots/`](docs/screenshots/):

| Portal / View | Preview | Description |
| :--- | :--- | :--- |
| **Portal Hub (Dark Mode)** | [![Portal Hub](docs/screenshots/portal-hub-dark.png)](docs/screenshots/portal-hub-dark.png) | Unified sign-in and concurrent multi-account entry point |
| **Student Overview** | [![Student Overview](docs/screenshots/student-overview.png)](docs/screenshots/student-overview.png) | Student metrics, competency tracking, and verification pipeline |
| **Student Verified Portfolio** | [![Student Verified Portfolio](docs/screenshots/student-verified-portfolio.png)](docs/screenshots/student-verified-portfolio.png) | Competency radar chart and opt-in public portfolio controls |
| **Faculty Overview** | [![Faculty Overview](docs/screenshots/faculty-overview.png)](docs/screenshots/faculty-overview.png) | Evaluator workload counters and endorsement workflow |
| **Faculty Review Queue** | [![Faculty Review Queue](docs/screenshots/faculty-review-queue.png)](docs/screenshots/faculty-review-queue.png) | Pending skill verification queue with evaluator remarks |
| **Admin Overview** | [![Admin Overview](docs/screenshots/admin-overview.png)](docs/screenshots/admin-overview.png) | Institutional analytics and account telemetry |
| **Admin User Management** | [![Admin User Management](docs/screenshots/admin-user-management.png)](docs/screenshots/admin-user-management.png) | Role provisioning, password resets, and user administration |

---

## Project Structure

<details>
<summary><strong>View Full Directory Structure</strong></summary>

```text
ssps/
├── app.py                     # Flask REST API, RBAC, SQLite schema, PDF/CSV exports, /healthz
├── desktop.py                 # Optional PyWebView desktop application wrapper
├── db_maintenance.py          # WAL-safe SQLite backup & restore utility
├── seed_demo.py               # Opt-in demo data seeder (disabled unless SSPS_ALLOW_DEMO_SEED=1)
├── test_app.py                # Automated security, concurrency, migration & privacy test suite
├── render.yaml                # Render Linux cloud deployment blueprint with persistent disk
├── .env.example               # Environment variable template (no real secrets)
├── DEPLOYMENT.md              # Cloud & VPS deployment, backup, and rollback guide
├── DEPLOYMENT_READINESS_REPORT.md # Security audit, E2E verification, and release readiness report
├── CHANGELOG.md               # Hardening and deployment changelog
├── build.bat                  # PyInstaller build script for Windows executables
├── requirements.txt           # Pinned server dependencies (Flask, waitress, reportlab)
├── requirements-desktop.txt   # Pinned desktop/packaging dependencies (pywebview, pyinstaller)
├── docs/
│   └── screenshots/           # Redacted public documentation screenshots
├── instance/                  # Git-ignored runtime data (ssps.db, secret.key)
└── static/
    ├── index.html             # Portal Hub shell
    ├── student.html           # Student Portal shell
    ├── faculty.html           # Faculty Portal shell
    ├── admin.html             # Admin Console shell
    ├── public_portfolio.html  # Public Recruiter Portfolio shell
    ├── common.js              # API client, HttpOnly account switcher, SVG icons, radar & pipelines
    ├── portal.js              # Landing hub UI
    ├── student.js             # Student workspace UI (includes Privacy & Data toggles)
    ├── faculty.js             # Faculty evaluation & student directory UI
    ├── admin.js               # Admin analytics, user management & taxonomy UI
    ├── public_portfolio.js    # Public recruiter profile UI
    └── style.css              # Responsive light/dark theme styling
```

</details>

---

## Testing & Monitoring

* **Automated Security & Regression Suite:** `python -B -m unittest -v test_app` (**13 / 13 tests passing** on isolated temporary SQLite databases).
* **Dependency Audit:** `pip-audit -r requirements.txt` verified **0 known vulnerabilities** (`Flask==3.1.3`, `waitress==3.0.2`, `reportlab==5.1.2`) alongside clean `pip check` and `node -c` static JS checks.
* **Browser & Persistence QA:** End-to-end Playwright Chromium verification, cloud `PORT`/HTTPS checks, and SQLite backup/restore across restarts documented in [`DEPLOYMENT_READINESS_REPORT.md`](DEPLOYMENT_READINESS_REPORT.md) and [`CHANGELOG.md`](CHANGELOG.md).
* **Historical Academic Test Plan:** An earlier 92-case manual/functional Software Engineering academic test plan (pre-hardening baseline across authentication, RBAC, CRUD, exports, and UI flows) is retained strictly as a separate historical academic testing activity outside the post-hardening automated verification results above.

### Health Check, Monitoring & Backups
* **Liveness / DB probe**: `GET /healthz` returns `{"ok": true}`.
* **Sanitised admin monitoring**: `GET /api/monitor/summary` (admin-only) returns aggregate active session counts by role without exposing tokens or PII.
* **WAL-safe backup & restore**: `python db_maintenance.py backup <path>` and `python db_maintenance.py restore <path>`.

---

## Storage & Security Architecture

> [!NOTE]
> **Data Isolation:** All persistent records reside in `instance/ssps.db` (or `SSPS_DATA_DIR`). `instance/`, `*.db*`, `secret.key`, and `.env` are excluded via `.gitignore` and never served statically.

* **Tokens & Sessions**: Client authentication uses `HttpOnly`, `SameSite=Lax`, `Secure` (when `SSPS_HTTPS=1`) cookies backed by `SHA-256` hashed 8-hour tokens (`auth_tokens.token_hash`). Password resets, user deletion, logout, and expiry immediately invalidate both token rows and cookie sessions.
* **CSRF & XSS**: All state-changing `/api/` calls validate `X-CSRF-Token`; all rendered user strings pass through HTML escaping and safe `data-*` event bindings with strict CSP headers.
* **Rate Limiting**: In-memory rate limiting protects `/api/login` (5 failed attempts per username + IP in 10 minutes → HTTP `429`) and `/api/register` (5 attempts per IP in 10 minutes → HTTP `429`).
* **Secrets & Permissions**: Auto-generated `instance/secret.key` is created atomically with `os.open(..., O_CREAT | O_EXCL, 0o600)`. Passwords are salted and hashed with Werkzeug (`generate_password_hash`). SQLite at-rest encryption is not provided by the application.
* **Privacy Defaults**: New student accounts start with `is_public = 0` (`404` on `/api/public/...`) and `show_email = 0` (email omitted from public JSON and public PDF exports).

---

## Deployment Checklist

> [!WARNING]
> **Prototype Scope:** This hardened release is prepared for a **limited single-instance academic cloud deployment**, not commercial enterprise scale without independent security testing and infrastructure validation. See [`DEPLOYMENT.md`](DEPLOYMENT.md) for full details.

- [ ] Run behind an **HTTPS reverse proxy** with `SSPS_HTTPS=1`, `SSPS_TRUST_PROXY=1`, and proxy-level rate limiting.
- [ ] Set a strong, randomly generated **`SSPS_SECRET_KEY`** and unique **`SSPS_ADMIN_PASSWORD`** in the environment.
- [ ] Mount **`SSPS_DATA_DIR`** on a **persistent private data volume** (do not run SQLite on ephemeral free-tier storage).
- [ ] Schedule regular WAL-safe **backups** via `db_maintenance.py`.
- [ ] Monitor `/healthz` and keep `seed_demo.py` unexecuted in production.
