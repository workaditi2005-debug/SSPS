# Skillfolio (SSPS) — Cloud Deployment & Operations Guide

This guide covers single-instance Linux cloud deployment (Render with persistent disk or an equivalent Linux VPS behind an HTTPS reverse proxy).

---

## 1. Hosting Requirements & Persistent Storage Warning

* **Runtime**: Python 3.10+ (tested on 3.11 / 3.14), Waitress WSGI (`requirements.txt`).
* **Database**: Embedded SQLite (`ssps.db` in WAL mode) stored in `SSPS_DATA_DIR`.
* **Persistent Disk Blocker**: **Do not deploy SQLite on an ephemeral filesystem** (for example, Render Free web services, which discard disk writes on every restart or deploy). On Render, use a **Starter** web service (`$7/month` estimate) with a **Persistent Disk** mounted at `/var/data` (`1 GB`, `$0.25/month` estimate), as configured in [`render.yaml`](render.yaml).
* **Single-Instance Constraint**: SQLite in WAL mode supports concurrent threads inside one Waitress process (`threads=8`), not multi-node horizontal scaling across separate containers.

---

## 2. Required Environment Variables

| Variable | Required | Example / Value | Notes |
| :--- | :--- | :--- | :--- |
| `PORT` | Cloud | `10000` | Assigned by Render/cloud platform. Causes `app.py` to bind `0.0.0.0:$PORT` via Waitress. |
| `SSPS_SECRET_KEY` | **Yes** | 64-char random hex | Mandatory when `SSPS_HTTPS=1` or `PORT` is set. Startup fails loudly if missing. |
| `SSPS_ADMIN_PASSWORD` | **First start** | 12+ character passphrase | Seeds the initial `admin` user when the `users` table is empty. Remove/rotate as policy requires after provisioning. |
| `SSPS_HTTPS` | **Yes (prod)** | `1` | Enables `SESSION_COOKIE_SECURE=True` and `Strict-Transport-Security`. |
| `SSPS_TRUST_PROXY` | **Yes (proxy)** | `1` | Enables Werkzeug `ProxyFix` so rate limiting and scheme detection read trusted proxy headers. |
| `SSPS_DATA_DIR` | **Yes (cloud)** | `/var/data` | Private persistent volume mount outside `static/`. |

---

## 3. Deploying on Render (Blueprint)

1. Push the release branch/repository (excluding `instance/`, `.env`, `.venv/`, `__pycache__/`, `*.db`).
2. In Render Dashboard, select **New → Blueprint** and connect the repository containing `ssps/render.yaml`.
3. Set `SSPS_ADMIN_PASSWORD` when prompted (`sync: false` in `render.yaml`); Render auto-generates `SSPS_SECRET_KEY`.
4. Render builds with `pip install -r requirements.txt` and starts `python app.py`, binding `0.0.0.0:$PORT` with Waitress (`DEBUG=False`).
5. Render monitors `/healthz` (`{"ok": true}` after `SELECT 1` SQLite check).

---

## 4. Deploying on a Linux VPS (Nginx + Systemd)

1. Provision a Python venv outside the web root and install server dependencies only:
   ```bash
   python3 -m venv /opt/ssps/venv
   /opt/ssps/venv/bin/pip install -r requirements.txt
   ```
2. Create a private data directory owned by the service user:
   ```bash
   sudo mkdir -p /var/lib/ssps
   sudo chown ssps:ssps /var/lib/ssps
   sudo chmod 700 /var/lib/ssps
   ```
3. Configure environment variables (`PORT=8000`, `SSPS_DATA_DIR=/var/lib/ssps`, `SSPS_HTTPS=1`, `SSPS_TRUST_PROXY=1`, `SSPS_SECRET_KEY=...`, `SSPS_ADMIN_PASSWORD=...`) and run `python app.py` under `systemd`.
4. Terminate TLS in **Nginx** or **Caddy**, configure reverse-proxy login rate limiting (`limit_req` on `/api/login` and `/api/register`), and forward `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Forwarded-Host` to `127.0.0.1:8000`.

---

## 5. Database Backup, Migration & Restoration

Always use [`db_maintenance.py`](db_maintenance.py) (`sqlite3.Connection.backup()`) rather than copying `ssps.db` blindly while WAL mode is active:

```bash
# Consistent online backup (safe while server is running)
SSPS_DATA_DIR=/var/data python db_maintenance.py backup /var/backups/ssps_$(date +%F).db

# Stop app before restoring into production SSPS_DATA_DIR
SSPS_DATA_DIR=/var/data python db_maintenance.py restore /var/backups/ssps_2026-12-02.db
```

Schema migrations run automatically and idempotently in `app.init()` on startup (adding `is_public`, `show_email`, and replacing legacy plaintext `auth_tokens` with hashed `token_hash` rows without altering portfolio records).

---

## 6. Rollback Procedure

1. Put the service in maintenance mode or stop incoming traffic.
2. Restore the previous release commit/deploy in Render (**Deploys → Rollback to previous deploy**) or `git checkout <previous-tag>`.
3. If a database backup was taken prior to deploy, restore via `python db_maintenance.py restore <backup.db>`.
4. Verify `GET /healthz` returns `200 {"ok": true}` before reopening traffic.

---

## 7. Pre-Deployment Verification Summary

* **Dependency Audit (`pip-audit -r requirements.txt`):** `No known vulnerabilities found` (verified via isolated temporary environment).
* **Production Startup Check (`PORT=15101`, `SSPS_HTTPS=1`, `SSPS_TRUST_PROXY=1`):** Verified `0.0.0.0:15101` Waitress binding, `Strict-Transport-Security`, `Secure; HttpOnly; SameSite=Lax` cookies, and `/healthz` (`200 {"ok": true}`).
* **Browser E2E & Persistence (`Playwright Chromium`):** Verified Portal Hub, Admin Console, Student Portal, Faculty Portal, Public Portfolio privacy, dark mode, `375x812` mobile responsiveness, restart persistence, and `db_maintenance.py backup`/`restore`.
