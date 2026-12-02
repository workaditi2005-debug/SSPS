# Skillfolio (SSPS) — Final Pre-Deployment Audit & Readiness Report

**Project Owner:** Aditi Nandi (Roll No. `13000124146`)  
**Institution:** Techno Main Salt Lake  
**Audit Baseline:** `export_monitor.zip` (branch `release/pre-deployment-hardening`, baseline commit `1287e4c`)  
**Audit Date:** 2026-12-02

---

## 1. Executive Summary & Final Recommendation

* **Final Decision:** **CONDITIONAL GO (Limited Single-Instance Academic Cloud Deployment Only)**
* **Scope Warning:** This release is a hardened academic prototype prepared for controlled single-instance academic deployment. It is **not** certified for commercial multi-tenant production without independent penetration testing, MFA, and external object storage scanning.
* **Mandatory Conditions Before Go-Live:**
  1. Deploy with **persistent private disk storage** (`SSPS_DATA_DIR`, e.g., Render Starter + Disk). Do **not** deploy SQLite onto an ephemeral free-tier filesystem.
  2. Configure mandatory environment variables (`SSPS_SECRET_KEY`, `SSPS_ADMIN_PASSWORD`, `SSPS_HTTPS=1`, `SSPS_TRUST_PROXY=1`).
  3. Rotate any previously created `secret.key` or database credentials from prior archives (`ssps.zip` / `instance/`).

---

## 2. Security Audit Findings & Fixes Implemented

| Severity | Finding Identified | File(s) Modified | Fix Implemented | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Critical** | Raw bearer tokens stored in `auth_tokens.token`, returned in JSON (`/api/login`, `/api/register`, `/api/me`), and persisted in browser `localStorage` / `sessionStorage`. | `app.py`, `static/common.js`, `static/portal.js`, `static/student.js`, `static/faculty.js`, `static/admin.js` | Replaced with `SHA-256` hashed tokens (`auth_tokens.token_hash`), safe drop/recreate table migration in `init()`, `HttpOnly`/`SameSite=Lax`/`Secure` cookie multi-account session map (`session["tokens"]`), non-secret `X-Account-Id` selector, and removal of all tokens from JSON responses and browser storage. | **Fixed** |
| **Critical** | `/api/monitor/tokens`, `/api/monitor/all`, and `export_monitor.py` exposed raw session tokens, emails, and full database dumps. | `app.py`, deleted `export_monitor.py` and `instance/*_monitor.json` | Removed `/api/monitor/all`, `/api/monitor/tokens`, `export_monitor.py`, and monitor JSON snapshots. Added sanitised admin-only `/api/monitor/summary` returning aggregate session counts by role only. | **Fixed** |
| **High** | Cookie session (`session["uid"]`) bypassed `auth_tokens` expiry and admin password reset / user deletion revocation. | `app.py` | `get_current_user()` now strictly validates the token inside the `HttpOnly` cookie against non-expired `auth_tokens.token_hash` rows on every request; `current_uid()`/`current_role()` have no unverified session fallback. | **Fixed** |
| **High** | Inline `onclick="fn('${esc(...)}')"` attributes could break out of JS string quotes when usernames/URLs contained `'` (`esc()` encodes HTML entities before JS attribute parsing). | `static/common.js`, `static/student.js`, `static/faculty.js`, `static/admin.js`, `app.py` | Restricted usernames with `^[A-Za-z0-9_.-]{3,40}$` on backend and migrated frontend event handlers to `data-*` attributes and delegated listeners. | **Fixed** |
| **High** | CSV exports (`/api/export/<dataset>`) did not neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`). | `app.py` | Added `_csv_safe()` prefixing formula-leading strings with `'` across all CSV exports (`students`, `skills`, `audit`). | **Fixed** |
| **High** | Concurrent verification (`_apply_verify`) called `q()` (which auto-committed early) without `BEGIN IMMEDIATE` write locking. | `app.py` | Refactored `_apply_verify_tx()` inside explicit `BEGIN IMMEDIATE` transaction so verification update, audit record, and student notification commit atomically and reject concurrent duplicates with `409`. | **Fixed** |
| **Medium** | `public_portfolio` exposed internal database IDs (`user.id`, `skill_id`, `id`) and raw skill `evidence`; `public_portfolio.js` lacked client URL scheme check and dark-mode contrast; `/p/<username>` lacked `Cache-Control: no-store`. | `app.py`, `static/public_portfolio.js`, `static/public_portfolio.html`, `static/style.css` | Stripped internal IDs and raw skill `evidence` from `/api/public/portfolio/<username>`, added `Cache-Control: no-store` on `/p/*`, added `/^https?:\/\//i` check in `public_portfolio.js`, removed hardcoded light inline styles, and added dark-mode + `.table-wrap` mobile overflow rules. | **Fixed** |
| **Medium** | `serve()` bound `127.0.0.1:5000` ignoring cloud `PORT`, lacked `ProxyFix` for reverse proxies, and didn't require `SSPS_SECRET_KEY` when `PORT` was set. | `app.py`, `render.yaml`, `.env.example`, `DEPLOYMENT.md` | Updated `serve()` to read `PORT` and bind `0.0.0.0` in cloud mode while keeping `127.0.0.1` locally; added opt-in `ProxyFix` (`SSPS_TRUST_PROXY=1`); enforced `SSPS_SECRET_KEY` when `SSPS_HTTPS=1` or `PORT` is set; enforced `DEBUG=False` and `PRAGMA busy_timeout=15000`. | **Fixed** |
| **Low** | Legacy unused `static/app.js` present; double-clicks could submit forms twice; `/api/login` lacked dummy password hash timing equalization; PDF download filenames weren't sanitized; `413` lacked JSON handler. | `app.py`, `static/common.js`, deleted `static/app.js` | Removed `static/app.js`; added button busy-lock in `run()`; added `_DUMMY_HASH` check in `login()`; sanitized PDF filename; added `@app.errorhandler(413)`. | **Fixed** |
| **Low** | Mobile horizontal overflow (`scrollWidth > innerWidth`) on `/student` at `375x812` detected by Playwright Chromium E2E. | `static/style.css` | Added `min-width: 0; max-width: 100%` on grid/flex containers, `max-width: 100%; overflow-x: hidden` on `html, body`, `overflow-wrap: anywhere` on `.meta a`/`.card`, and mobile `.row`/`.card` stacking below `800px`. | **Fixed** |

---

## 3. Test Execution & Performance Results

### Automated Test Suite (`python -B -m unittest -v test_app`)
* **Executed After Final Edits:** Yes (`Ran 13 tests in 9.719s — OK`)
* **Passed:** 13 / 13
* **Failed:** 0
* **Tests Verified:**
  1. `test_workflow` — Full student/faculty/admin workflow, RBAC, XSS link rejection, CSRF enforcement, logout revocation.
  2. `test_role_pages` — All HTML shells (`/`, `/student`, `/faculty`, `/admin`, `/p/<username>`) + `Cache-Control: no-store`.
  3. `test_public_portfolio_api` — Default 404 when `is_public=0`, opt-in toggle, radar, public PDF, unknown user 404.
  4. `test_features_2_3_4` — Duplicate skill prevention (`409`), batch verify, notifications, password reset invalidating cookie sessions, CSV exports.
  5. `test_concurrent_multi_role_sessions_and_pipelines` — 5 concurrent accounts (Admin + 2 Faculty + 2 Students) on one browser cookie, cross-account isolation, independent logout.
  6. `test_no_seeded_faculty_account` — Only `admin` seeded on fresh `init()`.
  7. `test_token_hashing_expiry_and_revocation` — SHA-256 `token_hash` verification, 8-hour expiry purge, password reset/deletion revocation, admin self-delete block.
  8. `test_login_and_register_rate_limiting` — 429 enforcement on `/api/login` and `/api/register`.
  9. `test_public_sharing_and_email_privacy` — Pending/Rejected exclusion, `show_email` off/on in JSON and decompressed PDF streams, immediate 404 on disabling `is_public`.
  10. `test_healthz_https_and_sanitised_monitoring` — `/healthz`, HSTS header, startup failure without `SSPS_SECRET_KEY`, `/api/monitor/summary` RBAC, 404 on legacy monitor routes.
  11. `test_csv_injection_xss_validation_and_concurrent_verify` — Formula escaping, username regex validation, multi-threaded concurrent verify (`[200, 409]`, single audit/notification).
  12. `test_legacy_migration_and_backup_restore` — Legacy `auth_tokens(token)` & `users` migration preserving data, `backup_db()` and `restore_db()` verification.
  13. `test_demo_seeder_opt_in_and_cloud_secret_check` — `seed_demo.py` opt-in guard and `PORT` secret enforcement.

### Syntax, Dependency & Vulnerability Audit Checks
* `pip-audit -r requirements.txt` (via `pip-audit 2.10.1` in an isolated temporary venv) — **Passed (`No known vulnerabilities found`)**.
* `node -c static/common.js static/student.js static/faculty.js static/admin.js static/portal.js static/public_portfolio.js` — **Passed (exit code 0)**.
* `python -B -m pip check` — **Passed (`No broken requirements found`)**.

### Playwright Isolated Chromium E2E, Production Startup & Persistence Verification
* **Browser Engine:** Playwright `1.65.3` with isolated Chromium (`chromium-1255`, headless, no existing Chrome remote-debugging dependency).
* **Production Startup Check (`PORT=15101`, `SSPS_HTTPS=1`, `SSPS_TRUST_PROXY=1`):**
  * Confirmed Waitress bound `0.0.0.0:15101`, `GET /healthz` returned `200 {"ok": true}` with `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `/api/csrf` and `/api/login` emitted `Secure; HttpOnly; SameSite=Lax` cookies, and `/api/login` omitted raw `token` from JSON.
* **End-to-End Portal Walkthrough (`http://localhost:15102`):**
  * Verified Portal Hub (`/`), Admin Console (`/admin`: login, analytics + `/api/monitor/summary`, user creation/password reset/deletion, skill catalogue, audit log, CSV download), Student Portal (`/student`: registration via account switcher, zero tokens in `localStorage`/`sessionStorage`/`document.cookie`, default-off privacy toggles, skill/project/cert submissions, duplicate skill rejection `409`, dark mode toggle, notifications read, private PDF download), Faculty Portal (`/faculty`: concurrent login alongside admin + student, pending review verification & mandatory-remark rejection, skill/level talent search, portfolio inspection + radar, audit log), and Public Portfolio (`/p/stu_e2e` in separate incognito context: default `404` -> opt-in public visibility without email/pending/rejected -> email opt-in reflected in UI and decompressed public PDF -> immediate `404` when disabled).
  * Verified `375x812` mobile viewport (zero horizontal overflow on `/`, `/student`, and `/admin`) and zero unexpected console errors, zero uncaught page errors, and zero HTTP 5xx responses.
* **Restart Persistence & Backup/Restore Verification:**
  * Stopped and restarted Waitress against the same `SSPS_DATA_DIR`, confirming student credentials and verified items persisted cleanly.
  * Ran `python -B db_maintenance.py backup`, deleted live `ssps.db` + WAL/SHM files, ran `python -B db_maintenance.py restore`, restarted server, and verified student login and rejected/verified records were restored intact.

### Live Waitress Server Benchmarks & E2E HTTP Verification
* **Environment:** Windows 11 local loopback (`127.0.0.1`), Waitress WSGI (`threads=8`), SQLite WAL mode, 8 client worker threads (`ThreadPoolExecutor`). *Note: Local loopback latency excludes WAN/TLS/proxy latency expected in cloud hosting.*
  * `GET /healthz` (40 concurrent requests): **40/40 HTTP 200**, median **28.21 ms**, p95 **44.05 ms**, max **47.73 ms**.
  * `GET /api/public/portfolio/aarav_s` (40 concurrent requests): **40/40 HTTP 200**, median **27.40 ms**, p95 **37.69 ms**, max **44.83 ms**.
  * `GET /api/public/portfolio/aarav_s/pdf` (16 concurrent requests): **16/16 HTTP 200**, median **111.43 ms**, max **197.40 ms**.
  * Total wall time across all **96 concurrent requests**: **0.529 s**.

### Remaining Limitations & Unexecuted Items
* **Desktop Wrapper (`desktop.py` / `build.bat`) Interactive Window:** Desktop `requirements-desktop.txt` (`pywebview==6.2.1`, `pyinstaller==6.22.3`) was not audited via `pip-audit` (cloud audit scoped to server `requirements.txt`) and PyWebView native window launch was not executed in headless verification.
* **Remaining Architectural Limitations:** SQLite file is not encrypted at rest; single-instance only (no horizontal multi-container writes); rate limiter state is per-process in-memory (supplement with reverse-proxy `limit_req`); no MFA, email verification, or private file-upload malware scanning.

---

## 4. Changelog (File by File)

* **Modified:** `app.py`, `requirements.txt`, `static/common.js`, `static/portal.js`, `static/student.js`, `static/faculty.js`, `static/admin.js`, `static/public_portfolio.js`, `static/public_portfolio.html`, `static/style.css`, `test_app.py`, `.gitignore`, `README.md`.
* **Added:** `requirements-desktop.txt`, `.env.example`, `render.yaml`, `DEPLOYMENT.md`, `db_maintenance.py`, `seed_demo.py`, `CHANGELOG.md`, `DEPLOYMENT_READINESS_REPORT.md`.
* **Removed:** `export_monitor.py`, `static/app.js`, `instance/tokens_monitor.json`, `instance/database_monitor.json`.

---

## 5. Academic Documentation Update Summary (SRS / SPMP / Test Plan / Report / PPT)

Update the following statements across your academic submission documents so they match the final audited system:
1. **Authentication Architecture:** Replace references to raw bearer tokens and `localStorage`/`sessionStorage` token storage with **HttpOnly, SameSite=Lax, Secure session cookies** backed by **SHA-256 hashed 8-hour tokens** (`auth_tokens.token_hash`) and a non-secret `X-Account-Id` tab selector.
2. **Monitoring Endpoints:** Remove references to `/api/monitor/tokens`, `/api/monitor/all`, and `export_monitor.py`. Document `/healthz` and the sanitised admin-only `/api/monitor/summary` endpoint.
3. **Privacy Controls:** Update functional requirements to specify that `is_public` and `show_email` both default to **OFF (`0`)**, internal IDs and raw skill evidence are excluded from `/api/public/...`, and `Cache-Control: no-store` is applied.
4. **Database Integrity & Persistence:** Document `BEGIN IMMEDIATE` atomic locking for verification, `PRAGMA busy_timeout=15000`, CSV formula sanitization (`_csv_safe`), safe `init()` schema migrations, and WAL-safe backup/restore via `db_maintenance.py`.
5. **Cloud Deployment Architecture:** Document `PORT`-based `0.0.0.0` binding via Waitress, `SSPS_TRUST_PROXY=1` (`ProxyFix`), `SSPS_HTTPS=1` + `SSPS_SECRET_KEY` startup enforcement, `SSPS_DATA_DIR` persistent volume requirement (Render Starter + Disk), and split `requirements.txt` / `requirements-desktop.txt`.
6. **Test Counts & Performance Benchmarks:** Update automated test count from `5`/`10` to **`13` automated tests in `test_app.py`** (`13/13 passed`), add the **96-request local Waitress benchmark** (explicitly noting local loopback vs deployed WAN latency), record the **Playwright Chromium E2E** verification across all three portals and restart/backup persistence checks, and record `pip-audit -r requirements.txt` (`No known vulnerabilities found`).

---

## 6. Hosting Costs, Deployment Commands & Rollback

* **Estimated Hosting (Render Linux):** Starter Web Service (`~$7/month`) + 1 GB Persistent Disk (`~$0.25/month`) = **~$7.25/month**. *(Free-tier ephemeral web services cannot be used safely with SQLite).*
* **Deploy Commands:** See [`DEPLOYMENT.md`](DEPLOYMENT.md) (`pip install -r requirements.txt`, set `PORT`, `SSPS_DATA_DIR`, `SSPS_HTTPS=1`, `SSPS_TRUST_PROXY=1`, `SSPS_SECRET_KEY`, `SSPS_ADMIN_PASSWORD`, run `python app.py`, verify `/healthz`).
* **Rollback:** Revert to previous Render deploy / Git tag, restore pre-deploy SQLite snapshot via `python db_maintenance.py restore <backup.db>`, and confirm `GET /healthz` returns `{"ok": true}`.
