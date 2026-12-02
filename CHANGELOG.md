# Changelog — Skillfolio (SSPS)

All notable pre-deployment hardening, security, packaging, and QA changes on branch `release/pre-deployment-hardening` (relative to `export_monitor.zip` baseline).

## [Pre-Deployment Release] — 2026-12-02

### Security Fixes
* **Hashed Tokens & HttpOnly Multi-Account Cookies (`app.py`, `static/common.js`):** Replaced plaintext `auth_tokens.token` database storage with `SHA-256` hashes (`auth_tokens.token_hash`), added safe migration in `init()`, removed raw tokens from `/api/login`, `/api/register`, `/api/me` JSON payloads and browser `localStorage`/`sessionStorage`, and switched browser multi-account sessions to `HttpOnly`, `SameSite=Lax`, `Secure` (when `SSPS_HTTPS=1`) cookies with non-secret `X-Account-Id` tab selection (`GET /api/accounts`, `POST /api/accounts/switch`).
* **Strict Session Validation & Revocation (`app.py`):** Removed unverified Flask `session["uid"]` fallback in `get_current_user()`, `current_uid()`, and `current_role()`; 8-hour token expiry, logout, password reset, and user deletion now invalidate both DB token hashes and cookie sessions.
* **Sanitised Monitoring (`app.py`):** Removed `/api/monitor/tokens`, `/api/monitor/all`, `export_monitor.py`, and `instance/*_monitor.json`. Replaced with admin-only `GET /api/monitor/summary` returning aggregate session/user counts without tokens or PII.
* **XSS & Attribute Injection Prevention (`app.py`, `static/*.js`):** Restricted usernames to `^[A-Za-z0-9_.-]{3,40}$`, replaced inline `onclick` string interpolation with `data-*` attributes and delegated handlers, and enforced `http:`/`https:` scheme validation on public portfolio links in `static/public_portfolio.js`.
* **CSV Formula Sanitization (`app.py`):** Added `_csv_safe()` neutralizing leading `=`, `+`, `-`, `@`, `\t`, and `\r` characters across all CSV exports (`/api/export/students`, `/api/export/skills`, `/api/export/audit`).
* **Atomic Concurrent Verification (`app.py`):** Wrapped single and batch verification updates (`_apply_verify_tx`) in explicit `BEGIN IMMEDIATE` transactions to prevent duplicate verification, audit, and notification writes under concurrent review requests.
* **Privacy & Public Portfolio Hardening (`app.py`, `static/student.js`, `static/public_portfolio.js`):** Enforced default-off `is_public=0` and `show_email=0`, stripped internal database IDs and raw skill `evidence` from `/api/public/portfolio/<username>`, and applied `Cache-Control: no-store` to `/p/*`.
* **No Default Accounts & Timing Safety (`app.py`):** Removed seeded faculty account (`init()` creates only `admin` from `SSPS_ADMIN_PASSWORD`), added dummy password-hash verification on unknown usernames, sanitized PDF download filenames, and added JSON `413` error handling.

### Frontend & UX QA Fixes
* **Responsive Mobile Layout & Dark Mode (`static/style.css`, `static/public_portfolio.html`, `static/public_portfolio.js`):** Added `min-width: 0; max-width: 100%` rules on grid/flex containers, `.table-wrap` horizontal scroll wrappers for admin/faculty tables, mobile `.row`/`.card` stacking below `800px` (fixing mobile horizontal overflow at `375x812`), and dark-mode contrast styling for public portfolio pages and radar charts.
* **Duplicate Submission Guard & Hygiene (`static/common.js`):** Added busy-button lock in `run()` and removed obsolete `static/app.js`.

### Cloud Deployment, Packaging & Maintenance
* **Cloud Entry Point (`app.py`, `render.yaml`, `.env.example`, `DEPLOYMENT.md`):** Updated `serve()` to bind `0.0.0.0:$PORT` via Waitress when `PORT` is set while preserving `127.0.0.1` for desktop mode; added opt-in `ProxyFix` (`SSPS_TRUST_PROXY=1`), explicit `DEBUG=False`, `PRAGMA busy_timeout=15000`, and mandatory `SSPS_SECRET_KEY` check when `PORT` or `SSPS_HTTPS=1` is set.
* **Dependencies & Git Hygiene (`requirements.txt`, `requirements-desktop.txt`, `.gitignore`):** Verified pinned server packages (`Flask==3.1.3`, `waitress==3.0.2`, `reportlab==5.1.2`) via `pip-audit` (`No known vulnerabilities found`) and excluded `*.zip`, `*.db*`, `instance/`, `.venv/`, `__pycache__/`, and `.env` in `.gitignore`.
* **Utilities (`db_maintenance.py`, `seed_demo.py`):** Added consistent WAL-safe SQLite backup/restore CLI and opt-in demo data seeder (`SSPS_ALLOW_DEMO_SEED=1`).

### Testing & Verification
* Expanded [`test_app.py`](test_app.py) from 10 to **13 automated unittest tests** (all 13 passing).
* Executed isolated **Playwright Chromium** end-to-end verification across Landing Hub, Admin Console, Student Portal, Faculty Portal, Public Portfolio, dark mode, mobile `375x812`, restart persistence, and backup/restore.
