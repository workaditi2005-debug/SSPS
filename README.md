<div align="center">

# Skillfolio — Student Skill Portfolio System (SSPS)

**A single-institution competency portfolio, faculty evaluation, and academic governance platform.**

![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square&logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.x-000000?style=flat-square&logo=flask&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-WAL%20Mode-003B57?style=flat-square&logo=sqlite&logoColor=white)
![Waitress](https://img.shields.io/badge/WSGI-Waitress-2563EB?style=flat-square)
![Frontend](https://img.shields.io/badge/Frontend-Vanilla%20JS%20%2B%20SVG-0D9488?style=flat-square)
![Desktop](https://img.shields.io/badge/Desktop-PyWebView-7C3AED?style=flat-square)

[Workspaces](#workspaces) • [Workflow](#verification-workflow) • [Quick Start](#quick-start-windows-powershell) • [Architecture](#project-structure) • [Testing](#testing--monitoring) • [Security](#storage--security-architecture)

</div>

---

## Overview

**Skillfolio (SSPS)** connects **Students**, **Faculty Evaluators**, and **Institutional Administrators** in one unified verification workflow. Students catalog skills and project artifacts, faculty audit evidence and issue formative endorsements, and verified achievements automatically power dynamic competency radar profiles, certified PDF transcripts, and shareable recruiter URLs.

### Platform Highlights

* **Multi-Account Concurrent Sessions** — Sign in to multiple Student, Faculty, and Admin accounts simultaneously on the same device using isolated bearer tokens (`X-Auth-Token`) and tab-pinned `sessionStorage`.
* **Role-Specific Verification Pipelines** — Dedicated 5-stage progress trackers for Student portfolios and Faculty evaluation queues.
* **Competency Radar Profiling** — Live SVG radar visualization mapping verified proficiency across *Programming*, *Web & Design*, *Data & AI*, *Core CS*, and *Soft Skills*.
* **Certified Exports** — Server-generated verified PDF transcripts (ReportLab) and institutional CSV datasets (`students`, `skills`, `audit`).
* **Modern SaaS Interface** — Crisp inline SVG iconography, responsive layout, glassmorphic navigation, and persistent Light/Dark themes.

---

## Workspaces

| Portal | Route | Audience | Core Capabilities |
| :--- | :--- | :--- | :--- |
| **Portal Hub** | `/` | All Users | Unified workspace selector, login, and new student registration |
| **Student Portal** | `/student` | Students | Self-assess skills (1–5), submit projects & certs, track pipeline status, export verified PDFs |
| **Faculty Portal** | `/faculty` | Evaluators | Audit evidence links, single & batch verify/reject with remarks, search verified talent |
| **Admin Console** | `/admin` | Administrators | Provision users, reset passwords, manage skill taxonomy, export CSVs, inspect audit logs |
| **Public Portfolio** | `/p/<username>` | Recruiters | Shareable read-only profile with verified achievements, competency radar, and PDF download |

---

## Verification Workflow

```mermaid
flowchart LR
    A["Student Submission<br/>(Skills, Projects, Certs)"] --> B["Pending Review Queue<br/>(Status: Pending)"]
    B --> C{"Faculty Audit<br/>& Calibration"}
    C -- "Verified" --> D["Endorsed Record<br/>+ Audit Log Entry"]
    C -- "Rejected + Remarks" --> E["Student Revision<br/>& Resubmission"]
    D --> F["Public Recruiter Profile (/p/username)<br/>& Certified PDF Transcript"]
```

---

## Quick Start (Windows PowerShell)

### 1. Set Up Environment
```powershell
py -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
```

### 2. Configure Initial Admin Password
Set an administrator password (minimum 12 characters) prior to first startup:
```powershell
$env:SSPS_ADMIN_PASSWORD = Read-Host "Choose a unique admin password (12+ characters)"
```

### 3. Launch the Server
```powershell
.\.venv\Scripts\python app.py
```
Open **`http://localhost:5000`** in your browser and sign in as `admin` with your chosen password.
* Create additional faculty accounts from **Admin Console → Users**.
* Students can self-register directly from `/student` or `/`.

### 4. Optional Desktop Mode & Packaging
* **Run Native Desktop Client** (`1280×820` PyWebView window; auto-starts local server if configured in `instance/config.json`):
  ```powershell
  .\.venv\Scripts\python desktop.py
  ```
* **Build Standalone Windows Executables** (outputs `SSPS.exe` and `SSPS-Server.exe` to `dist/`):
  ```bat
  build.bat
  ```

---

## Tech Stack & Project Structure

| Layer | Technology |
| :--- | :--- |
| **Backend & API** | Python 3.10+, Flask 3.x, Waitress (8 threads) |
| **Database** | Embedded SQLite (`instance/ssps.db`) with WAL mode & foreign keys |
| **Frontend** | Vanilla ES6 JavaScript, CSS custom properties, inline SVG vector icons |
| **Documents & Reports** | ReportLab (PDF), Python `csv` (institutional exports) |
| **Desktop Packaging** | PyWebView 5.x, PyInstaller 6.x |

<details>
<summary><strong>View Full Directory Structure</strong></summary>

```text
ssps/
├── app.py                     # Flask REST API, RBAC, SQLite schema, PDF/CSV exports
├── desktop.py                 # Optional PyWebView desktop application wrapper
├── export_monitor.py          # CLI utility to export SQLite state & active tokens to JSON
├── test_app.py                # Automated security, workflow, and multi-token test suite
├── build.bat                  # PyInstaller build script for Windows executables
├── requirements.txt           # Python package dependencies
├── instance/                  # Git-ignored runtime files (ssps.db, secret.key, JSON snapshots)
└── static/
    ├── index.html             # Portal Hub shell
    ├── student.html           # Student Portal shell
    ├── faculty.html           # Faculty Portal shell
    ├── admin.html             # Admin Console shell
    ├── public_portfolio.html  # Public Recruiter Portfolio shell
    ├── common.js              # API client, multi-account switcher, SVG icons, radar & pipelines
    ├── portal.js              # Landing hub UI
    ├── student.js             # Student workspace UI
    ├── faculty.js             # Faculty evaluation & student directory UI
    ├── admin.js               # Admin analytics, user management & taxonomy UI
    ├── public_portfolio.js    # Public recruiter profile UI
    └── style.css              # Responsive light/dark theme styling
```

</details>

---

## Testing & Monitoring

### Automated Test Suite
Executes end-to-end verification, role isolation, multi-token concurrency, and public portfolio tests against an isolated temporary SQLite database:
```powershell
.\.venv\Scripts\python -m unittest -v test_app
```

### Live JSON Data & Token Monitoring
Generate human-readable JSON snapshots (`instance/tokens_monitor.json` and `instance/database_monitor.json`) from `instance/ssps.db`:
```powershell
.\.venv\Scripts\python export_monitor.py
```
Administrators can also query live JSON endpoints over HTTP:
* `GET /api/monitor/tokens` — Active bearer tokens and associated users
* `GET /api/monitor/all` — Full snapshot of users, submissions, tokens, and recent audit logs

---

## Storage & Security Architecture

> [!NOTE]
> **Data Isolation:** All persistent records reside in `instance/ssps.db` (or `SSPS_DATA_DIR`). The `instance/` directory is excluded from Git via `.gitignore` and is never served as static content.

* **Authentication & Keys**: Passwords are salted and hashed with Werkzeug (`generate_password_hash`). Session signing keys are persisted in `instance/secret.key` unless `SSPS_SECRET_KEY` is provided. Note that the SQLite file itself is not encrypted at rest by this application.
* **Role-Based Access Control**:
  * **Students** can view and manage only their own submissions.
  * **Faculty** hold institution-wide permissions for evidence review and talent search.
  * **Administrators** govern user provisioning, password resets, skill taxonomy, and audit trails.
* **Evidence & Exports**: Evidence currently consists of structured text and external URLs (no arbitrary file uploads). Verified PDF exports are access-controlled on the server; downloaded files are outside application control.

---

## Deployment Checklist & Data Migration

> [!WARNING]
> **Prototype Status:** This release is a hardened prototype, not a certified production service. Do not expose the local HTTP server directly to the public internet.

### Production Hardening
- [ ] Serve strictly behind HTTPS (`SSPS_HTTPS=1`) with a strong `SSPS_SECRET_KEY`.
- [ ] Store `instance/` on a persistent private volume with restrictive host permissions and automated backups.
- [ ] Place Waitress behind a reverse proxy (Nginx/Caddy) configured with login rate limiting.
- [ ] Enable host-level monitoring and dependency vulnerability scanning.

### Roadmap Before Commercial Launch
- [ ] Multi-factor authentication (MFA), password recovery, and email verification.
- [ ] Institution-level multi-tenancy and department-scoped faculty assignments.
- [ ] Private evidence file uploads with malware scanning.
- [ ] Consent-based recruiter sharing controls and independent security penetration testing.

### Existing Data & Migration
> [!IMPORTANT]
> The original database and signing key are deliberately excluded from version control. Keep any original archive as a private backup, and **never publish `instance/`, `.db` files, or `secret.key`**.

To migrate existing data, inspect schema compatibility first, copy the trusted database into `instance/ssps.db` before startup, and **rotate all existing credentials** immediately afterward.
