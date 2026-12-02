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

* **Multi-Account Concurrent Sessions** — Sign in to multiple Student, Faculty, and Admin accounts simultaneously on the same device using 8-hour expiring bearer tokens (`X-Auth-Token`) and tab-pinned `sessionStorage`.
* **Opt-In Public Sharing & Email Privacy** — Student public portfolios (`/p/<username>` and `/api/public/...`) and public email display (`is_public`, `show_email`) are **off by default** and controlled in **Student Portal → Privacy & Data**.
* **Role-Specific Verification Pipelines** — Dedicated 5-stage progress trackers for Student portfolios and Faculty evaluation queues.
* **Competency Radar Profiling** — Live SVG radar visualization mapping verified proficiency across *Programming*, *Web & Design*, *Data & AI*, *Core CS*, and *Soft Skills*.
* **Certified Exports** — Server-generated verified PDF transcripts (ReportLab) and institutional CSV datasets (`students`, `skills`, `audit`).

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
No default passwords or seeded faculty accounts exist. On first startup, `init()` creates **only** the `admin` account using `SSPS_ADMIN_PASSWORD` (minimum 12 characters):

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

### 4. Optional Desktop Client & Packaging
```powershell
.\.venv\Scripts\python -m pip install -r requirements-desktop.txt
.\.venv\Scripts\python desktop.py
```
To build Windows executables (`SSPS.exe` and `SSPS-Server.exe` into `dist/`), install `requirements-desktop.txt` and run `build.bat`.

---

## Environment Variables

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `SSPS_ADMIN_PASSWORD` | First start | — | Initial `admin` password (12+ characters). Required when the `users` table is empty. |
| `SSPS_DATA_DIR` | No | `./instance` | Directory storing `ssps.db` and `secret.key`. |
| `SSPS_SECRET_KEY` | Yes when `SSPS_HTTPS=1` | Generated `instance/secret.key` (`0600`) | Flask session signing key. Startup raises `RuntimeError` if `SSPS_HTTPS=1` without `SSPS_SECRET_KEY`. |
| `SSPS_HTTPS` | Production (`1`) | `0` | When `1`, enables `SESSION_COOKIE_SECURE` and sends `Strict-Transport-Security` (`max-age=31536000; includeSubDomains`). |

---

## Project Structure

<details>
<summary><strong>View Full Directory Structure</strong></summary>

```text
ssps/
├── app.py                     # Flask REST API, RBAC, SQLite schema, PDF/CSV exports, /healthz
├── desktop.py                 # Optional PyWebView desktop application wrapper
├── export_monitor.py          # CLI utility to export SQLite state & active tokens to JSON
├── test_app.py                # Automated security, workflow, privacy & rate-limit tests
├── build.bat                  # PyInstaller build script for Windows executables
├── requirements.txt           # Pinned server dependencies (Flask, waitress, reportlab)
├── requirements-desktop.txt   # Pinned desktop/packaging dependencies (pywebview, pyinstaller)
├── instance/                  # Git-ignored runtime data (ssps.db, secret.key, JSON snapshots)
└── static/
    ├── index.html             # Portal Hub shell
    ├── student.html           # Student Portal shell
    ├── faculty.html           # Faculty Portal shell
    ├── admin.html             # Admin Console shell
    ├── public_portfolio.html  # Public Recruiter Portfolio shell
    ├── common.js              # API client, multi-account switcher, SVG icons, radar & pipelines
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

### Run Automated Tests
Runs isolated tests against temporary SQLite databases (covering auth workflows, token expiry/revocation, login/register rate limiting, privacy toggles, `/healthz`, HTTPS enforcement, and no seeded faculty account):

```powershell
python -m unittest -v test_app
```

### Health Check & JSON Snapshots
* **Liveness / DB probe**: `GET /healthz` returns `{"ok": true}`.
* **CLI JSON snapshot**: `python export_monitor.py` writes `instance/tokens_monitor.json` and `instance/database_monitor.json` (admin API equivalents: `/api/monitor/tokens` and `/api/monitor/all`).

---

## Storage & Security Architecture

> [!NOTE]
> **Data Isolation:** All persistent records reside in `instance/ssps.db` (or `SSPS_DATA_DIR`). Both `instance/` and `*.db` are excluded via `.gitignore` and never served statically.

* **Tokens & Sessions**: Bearer tokens (`auth_tokens`) expire after **8 hours** (matching `PERMANENT_SESSION_LIFETIME`), expired rows are purged automatically, and admin password resets or user deletions revoke all active tokens for that user.
* **Rate Limiting**: In-memory rate limiting protects `/api/login` (5 failed attempts per username + IP in 10 minutes → HTTP `429`) and `/api/register` (5 attempts per IP in 10 minutes → HTTP `429`).
* **Secrets & Permissions**: Auto-generated `instance/secret.key` is created atomically with `os.open(..., O_CREAT | O_EXCL, 0o600)`. Passwords are salted and hashed with Werkzeug (`generate_password_hash`). SQLite at-rest encryption is not provided by the application.
* **Privacy Defaults**: New student accounts start with `is_public = 0` (public routes `/api/public/...` return `404`) and `show_email = 0` (email omitted from public JSON and public PDF exports).

---

## Deployment Checklist

> [!WARNING]
> **Prototype Status:** This release is a hardened prototype, not a certified production service. Do not expose the local HTTP server directly to the public internet.

### Production Infrastructure
- [ ] Run behind an **HTTPS reverse proxy** (Nginx/Caddy) with `SSPS_HTTPS=1` and proxy-level rate limiting.
- [ ] Set a strong, randomly generated **`SSPS_SECRET_KEY`** in the environment (mandatory when `SSPS_HTTPS=1`).
- [ ] Mount **`instance/`** (or `SSPS_DATA_DIR`) on a **persistent private data volume** with restrictive host permissions.
- [ ] Schedule automated, encrypted **backups of `instance/`** (`ssps.db`).
- [ ] Monitor `/healthz` and run regular dependency vulnerability checks.

### Roadmap Before Commercial Launch
- [ ] Multi-factor authentication (MFA), password recovery, and email verification.
- [ ] Multi-institution tenancy and department-scoped faculty assignments.
- [ ] Private file evidence uploads with malware scanning.
- [ ] Independent security penetration testing.

### Existing Data & Migration
> [!IMPORTANT]
> **Never commit or share `instance/`, `*.db`, or `secret.key`.** Keep any existing database archive private. Before migrating an existing database into `instance/ssps.db`, verify schema compatibility (including `is_public` and `show_email`, which `init()` migrates safely) and rotate all existing credentials and signing keys.
