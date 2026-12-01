# Skillfolio — Student Skill Portfolio System

A single-institution portfolio and assessment platform. Flask, SQLite, vanilla JavaScript, optional PyWebView desktop client.

## Windows PowerShell setup

```powershell
py -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
$env:SSPS_ADMIN_PASSWORD = Read-Host 'Choose a unique admin password (12+ characters)'
.\.venv\Scripts\python app.py
```
Open http://localhost:5000. Sign in as `admin` with the chosen password. Create faculty accounts from Users; students can register themselves. No default passwords. For desktop mode use `python desktop.py` in the same environment.

## Storage and access
Data lives in `instance/ssps.db` (or SSPS_DATA_DIR). This directory is excluded from Git and is not served as static content. The session signing key is stored there unless SSPS_SECRET_KEY is set. Passwords are hashed; SQLite is not encrypted by this application. Students access only their own entries; faculty and administrators have institution-wide access to student records. Admins manage accounts/catalogue and can inspect review history. Evidence currently consists of text and external links, not uploaded files. Verified PDF exports are access controlled. Exported copies are outside application control.

## Testing
`python -m unittest -v test_app` uses a separate temporary database. Python and JS syntax checks passed in the editing environment; runtime tests could not run there because Flask was unavailable.

## Deployment checklist
Use HTTPS with SSPS_HTTPS=1, a strong SSPS_SECRET_KEY, a persistent private data volume, restrictive host permissions, backups, reverse-proxy login rate limits, monitoring and dependency scanning. Do not expose the local HTTP server directly to the internet. Before commercial launch add MFA, password recovery, email verification, institution-level tenancy, scoped faculty assignments, private evidence uploads with malware scanning, consent-based recruiter sharing, comprehensive audit logging and independent security testing. Current release is a hardened prototype, not a certified production service.

## Existing data
The original database and signing key are deliberately not bundled. Keep the original archive as a private backup. For migration, copy a trusted database into the instance directory before startup and rotate existing credentials; review schema and data first. Never publish the database or keys.
