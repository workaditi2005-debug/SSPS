import base64
import hashlib
import os
import re
import sqlite3
import subprocess
import sys
import tempfile
import threading
import unittest
import zlib

os.environ["SSPS_DATA_DIR"] = tempfile.mkdtemp()
os.environ["SSPS_ADMIN_PASSWORD"] = "Test-only-password-123"
import app


def _post(client, path, data, account_id=None):
    csrf = client.get("/api/csrf").json["token"]
    headers = {"X-CSRF-Token": csrf}
    if account_id is not None:
        headers["X-Account-Id"] = str(account_id)
    return client.post("/api/" + path, json=data, headers=headers)


def _pdf_text(pdf_bytes):
    out = pdf_bytes
    for body in re.findall(b"\nstream\n(.*?)endstream", pdf_bytes, re.S):
        body = body.strip()
        if body.endswith(b"~>"):
            body = body[:-2]
        try:
            out += zlib.decompress(base64.a85decode(body))
        except Exception:
            pass
    return out


class SecurityTests(unittest.TestCase):
    def test_workflow(self):
        app.init()
        a = app.app.test_client()
        b = app.app.test_client()
        f = app.app.test_client()

        self.assertEqual(
            _post(a, "login", {"username": "admin", "password": os.environ["SSPS_ADMIN_PASSWORD"]}).status_code,
            200,
        )
        self.assertEqual(
            _post(
                a,
                "users",
                {"username": "mentor", "password": "Faculty-password-123", "full_name": "Mentor", "role": "faculty"},
            ).status_code,
            200,
        )
        self.assertEqual(
            _post(f, "login", {"username": "mentor", "password": "Faculty-password-123"}).status_code,
            200,
        )
        reg = _post(
            b,
            "register",
            {"username": "learner", "password": "Student-password-123", "full_name": "Learner"},
        )
        self.assertEqual(reg.status_code, 200)
        self.assertNotIn("token", reg.json)

        sid = b.get("/api/me").json["id"]
        self.assertEqual(b.get("/api/users").status_code, 403)
        self.assertEqual(b.get("/api/portfolio/1").status_code, 403)
        self.assertEqual(b.post("/api/items/projects", json={"title": "Demo"}).status_code, 403)
        self.assertEqual(_post(b, "items/projects", {"title": "Demo", "link": "javascript:alert(1)"}).status_code, 400)
        r = _post(b, "items/projects", {"title": "Demo", "link": "https://example.com"})
        self.assertEqual(r.status_code, 200)
        iid = r.json["id"]

        self.assertEqual(_post(b, f"verify/projects/{iid}", {"status": "Verified"}).status_code, 403)
        self.assertEqual(_post(f, f"verify/projects/{iid}", {"status": "Verified"}).status_code, 200)
        self.assertEqual(b.get(f"/api/portfolio/{sid}").json["projects"][0]["status"], "Verified")
        self.assertEqual(a.get("/api/audit").json[0]["action"], "Verified")
        self.assertEqual(b.get("/api/audit").status_code, 403)
        self.assertEqual(_post(b, "logout", {}).status_code, 200)
        self.assertEqual(b.get("/api/me").status_code, 401)

    def test_role_pages(self):
        app.init()
        c = app.app.test_client()
        for path, marker in (
            ("/", b"portal.js"),
            ("/student", b"student.js"),
            ("/faculty", b"faculty.js"),
            ("/admin", b"admin.js"),
            ("/p/learner", b"public_portfolio.js"),
        ):
            with c.get(path) as res:
                self.assertEqual(res.status_code, 200)
                self.assertIn(marker, res.data)
                if path.startswith("/p/"):
                    self.assertEqual(res.headers.get("Cache-Control"), "no-store")

    def test_public_portfolio_api(self):
        app.init()
        c = app.app.test_client()
        r_reg = _post(
            c,
            "register",
            {"username": "radar_student", "password": "Password-12345!", "full_name": "Radar Student"},
        )
        self.assertEqual(r_reg.status_code, 200)

        self.assertEqual(c.get("/api/public/portfolio/radar_student").status_code, 404)
        self.assertEqual(c.get("/api/public/portfolio/radar_student/pdf").status_code, 404)

        self.assertEqual(_post(c, "privacy", {"is_public": True}).status_code, 200)

        res = c.get("/api/public/portfolio/radar_student")
        self.assertEqual(res.status_code, 200)
        d = res.json
        self.assertEqual(d["user"]["username"], "radar_student")
        self.assertNotIn("id", d["user"])
        self.assertEqual(len(d["skills"]), 0)
        self.assertEqual(len(d["radar"]), 0)

        with c.get("/api/public/portfolio/radar_student/pdf") as pdf_res:
            self.assertEqual(pdf_res.status_code, 200)
            self.assertEqual(pdf_res.content_type, "application/pdf")

        self.assertEqual(c.get("/api/public/portfolio/non_existent_xyz").status_code, 404)

    def test_features_2_3_4(self):
        app.init()
        c = app.app.test_client()
        a = app.app.test_client()
        f = app.app.test_client()

        self.assertEqual(
            _post(a, "login", {"username": "admin", "password": os.environ["SSPS_ADMIN_PASSWORD"]}).status_code,
            200,
        )
        self.assertEqual(
            _post(
                a,
                "users",
                {"username": "faculty_batch", "password": "Faculty-Pass-123!", "full_name": "Prof Batch", "role": "faculty"},
            ).status_code,
            200,
        )
        self.assertEqual(
            _post(f, "login", {"username": "faculty_batch", "password": "Faculty-Pass-123!"}).status_code,
            200,
        )

        reg = _post(c, "register", {"username": "student_notif", "password": "Student-Pass-123!", "full_name": "Notif Student"})
        self.assertEqual(reg.status_code, 200)
        st_uid = c.get("/api/me").json["id"]

        cat_data = c.get("/api/catalog").json
        s1 = cat_data["skills"][0]["id"]
        s2 = cat_data["skills"][1]["id"]
        r1 = _post(c, "items/skills", {"skill_id": s1, "level": 3, "evidence": "Project A"})
        r2 = _post(c, "items/skills", {"skill_id": s2, "level": 4, "evidence": "Project B"})
        # Duplicate skill prevented
        self.assertEqual(_post(c, "items/skills", {"skill_id": s1, "level": 5, "evidence": "Dup"}).status_code, 409)

        batch_res = _post(
            f,
            "verify/batch",
            {
                "items": [{"kind": "skills", "id": r1.json["id"]}, {"kind": "skills", "id": r2.json["id"]}],
                "status": "Verified",
                "remarks": "Approved in batch",
            },
        )
        self.assertEqual(batch_res.status_code, 200)
        self.assertEqual(batch_res.json["count"], 2)

        notifs_res = c.get("/api/notifications")
        self.assertEqual(notifs_res.status_code, 200)
        self.assertEqual(notifs_res.json["unread"], 2)

        self.assertEqual(_post(c, "notifications/read", {}).status_code, 200)
        self.assertEqual(c.get("/api/notifications").json["unread"], 0)

        reset_res = _post(a, f"users/{st_uid}/reset-password", {"password": "New-Strong-Password-123!"})
        self.assertEqual(reset_res.status_code, 200)
        # Old cookie session was invalidated by password reset
        self.assertEqual(c.get("/api/me").status_code, 401)

        new_login = _post(c, "login", {"username": "student_notif", "password": "New-Strong-Password-123!"})
        self.assertEqual(new_login.status_code, 200)

        for ds in ("students", "skills", "audit"):
            r_csv = a.get(f"/api/export/{ds}")
            self.assertEqual(r_csv.status_code, 200)
            self.assertIn("text/csv", r_csv.content_type)
            self.assertTrue(len(r_csv.data) > 0)

    def test_concurrent_multi_role_sessions_and_pipelines(self):
        app.init()
        device = app.app.test_client()

        r_admin = _post(device, "login", {"username": "admin", "password": os.environ["SSPS_ADMIN_PASSWORD"]})
        self.assertEqual(r_admin.status_code, 200)
        self.assertNotIn("token", r_admin.json)
        uid_admin = r_admin.json["id"]

        self.assertEqual(
            _post(
                device,
                "users",
                {"username": "dr_concurrent", "password": "Faculty-Pass-456!", "full_name": "Dr Concurrent", "role": "faculty"},
                account_id=uid_admin,
            ).status_code,
            200,
        )
        r_fac = _post(device, "login", {"username": "dr_concurrent", "password": "Faculty-Pass-456!"})
        self.assertEqual(r_fac.status_code, 200)
        uid_faculty = r_fac.json["id"]

        r_stu = _post(device, "register", {"username": "stu_concurrent", "password": "Student-Pass-456!", "full_name": "Concurrent Student"})
        self.assertEqual(r_stu.status_code, 200)
        uid_student = r_stu.json["id"]

        r_stu2 = _post(device, "register", {"username": "stu_second", "password": "Student2-Pass-789!", "full_name": "Second Student"})
        self.assertEqual(r_stu2.status_code, 200)
        uid_student2 = r_stu2.json["id"]

        self.assertEqual(
            _post(
                device,
                "users",
                {"username": "dr_second_faculty", "password": "Faculty2-Pass-789!", "full_name": "Dr Second Faculty", "role": "faculty"},
                account_id=uid_admin,
            ).status_code,
            200,
        )
        r_fac2 = _post(device, "login", {"username": "dr_second_faculty", "password": "Faculty2-Pass-789!"})
        self.assertEqual(r_fac2.status_code, 200)
        uid_faculty2 = r_fac2.json["id"]

        # Device HttpOnly cookie lists all 5 active accounts without exposing secrets
        accs = device.get("/api/accounts").json["accounts"]
        self.assertEqual(len(accs), 5)
        for a_item in accs:
            self.assertNotIn("token", a_item)

        # Concurrent student 1 & 2 access on same device
        me_stu = device.get("/api/me", headers={"X-Account-Id": str(uid_student)})
        self.assertEqual(me_stu.status_code, 200)
        self.assertEqual(me_stu.json["username"], "stu_concurrent")

        me_stu2 = device.get("/api/me", headers={"X-Account-Id": str(uid_student2)})
        self.assertEqual(me_stu2.status_code, 200)
        self.assertEqual(me_stu2.json["username"], "stu_second")

        # Cross-account isolation
        self.assertEqual(device.get(f"/api/portfolio/{uid_student2}", headers={"X-Account-Id": str(uid_student)}).status_code, 403)
        self.assertEqual(device.get("/api/pipeline/student", headers={"X-Account-Id": str(uid_student)}).status_code, 200)
        self.assertEqual(device.get("/api/pipeline/faculty", headers={"X-Account-Id": str(uid_student)}).status_code, 403)
        self.assertEqual(device.get("/api/users", headers={"X-Account-Id": str(uid_student)}).status_code, 403)

        # Concurrent faculty 1 & 2 access
        me_fac = device.get("/api/me", headers={"X-Account-Id": str(uid_faculty)})
        self.assertEqual(me_fac.json["username"], "dr_concurrent")
        me_fac2 = device.get("/api/me", headers={"X-Account-Id": str(uid_faculty2)})
        self.assertEqual(me_fac2.json["username"], "dr_second_faculty")
        self.assertEqual(device.get("/api/pipeline/faculty", headers={"X-Account-Id": str(uid_faculty)}).status_code, 200)
        self.assertEqual(device.get("/api/users", headers={"X-Account-Id": str(uid_faculty)}).status_code, 403)

        # Concurrent admin access
        me_adm = device.get("/api/me", headers={"X-Account-Id": str(uid_admin)})
        self.assertEqual(me_adm.json["username"], "admin")
        self.assertEqual(device.get("/api/users", headers={"X-Account-Id": str(uid_admin)}).status_code, 200)

        # Independent logout of student 1 preserves faculty and admin sessions
        self.assertEqual(_post(device, "logout", {"account_id": uid_student}, account_id=uid_student).status_code, 200)
        self.assertEqual(device.get("/api/me", headers={"X-Account-Id": str(uid_student)}).status_code, 401)
        self.assertEqual(device.get("/api/me", headers={"X-Account-Id": str(uid_faculty)}).status_code, 200)
        self.assertEqual(device.get("/api/me", headers={"X-Account-Id": str(uid_admin)}).status_code, 200)

    def test_no_seeded_faculty_account(self):
        fresh_dir = tempfile.mkdtemp()
        old_db, old_data = app.DB, app.DATA
        try:
            app.DATA = fresh_dir
            app.DB = os.path.join(fresh_dir, "ssps.db")
            app.init()
            con = sqlite3.connect(app.DB)
            rows = con.execute("SELECT username, role FROM users").fetchall()
            con.close()
            self.assertEqual(rows, [("admin", "admin")])
        finally:
            app.DATA, app.DB = old_data, old_db

    def test_token_hashing_expiry_and_revocation(self):
        app.init()
        c = app.app.test_client()
        adm = app.app.test_client()
        _post(adm, "login", {"username": "admin", "password": os.environ["SSPS_ADMIN_PASSWORD"]})

        r_reg = _post(c, "register", {"username": "exp_student", "password": "Student-Pass-999!", "full_name": "Exp Student"})
        self.assertEqual(r_reg.status_code, 200)
        uid = r_reg.json["id"]

        # Verify auth_tokens stores only SHA-256 hex hashes (length 64) and not plaintext
        con = sqlite3.connect(app.DB)
        cols = [r[1] for r in con.execute("PRAGMA table_info(auth_tokens)").fetchall()]
        self.assertIn("token_hash", cols)
        self.assertNotIn("token", cols)
        tok_hash = con.execute("SELECT token_hash FROM auth_tokens WHERE user_id = ?", (uid,)).fetchone()[0]
        self.assertEqual(len(tok_hash), 64)

        # Backdate token by 9 hours -> expired
        con.execute("UPDATE auth_tokens SET created_at = datetime('now', '-9 hours') WHERE token_hash = ?", (tok_hash,))
        con.commit()
        con.close()

        self.assertEqual(c.get("/api/me").status_code, 401)
        self.assertEqual(_post(c, "items/projects", {"title": "X"}).status_code, 401)

        con = sqlite3.connect(app.DB)
        left = con.execute("SELECT COUNT(*) FROM auth_tokens WHERE token_hash = ?", (tok_hash,)).fetchone()[0]
        con.close()
        self.assertEqual(left, 0)

        # Password reset revokes cookie session
        _post(c, "login", {"username": "exp_student", "password": "Student-Pass-999!"})
        self.assertEqual(c.get("/api/me").status_code, 200)
        self.assertEqual(_post(adm, f"users/{uid}/reset-password", {"password": "Reset-Strong-Pass-123!"}).status_code, 200)
        self.assertEqual(c.get("/api/me").status_code, 401)

        # User deletion revokes cookie session & cannot self-delete admin
        _post(c, "login", {"username": "exp_student", "password": "Reset-Strong-Pass-123!"})
        adm_uid = adm.get("/api/me").json["id"]
        csrf_adm = adm.get("/api/csrf").json["token"]
        self.assertEqual(adm.delete(f"/api/users/{adm_uid}", headers={"X-CSRF-Token": csrf_adm}).status_code, 400)
        self.assertEqual(adm.delete(f"/api/users/{uid}", headers={"X-CSRF-Token": csrf_adm}).status_code, 200)
        self.assertEqual(c.get("/api/me").status_code, 401)

    def test_login_and_register_rate_limiting(self):
        app.init()
        c = app.app.test_client()
        for _ in range(5):
            r = _post(c, "login", {"username": "admin", "password": "Wrong-Password-123"})
            self.assertEqual(r.status_code, 401)
        r_limited = _post(c, "login", {"username": "admin", "password": "Wrong-Password-123"})
        self.assertEqual(r_limited.status_code, 429)
        self.assertIn("error", r_limited.json)

        for _ in range(5):
            r_reg = _post(c, "register", {"username": "ab", "password": "short", "full_name": ""})
            self.assertEqual(r_reg.status_code, 400)
        r_reg_limited = _post(
            c,
            "register",
            {"username": "valid_user", "password": "Strong-Password-123!", "full_name": "Valid"},
        )
        self.assertEqual(r_reg_limited.status_code, 429)

    def test_public_sharing_and_email_privacy(self):
        app.init()
        c = app.app.test_client()
        f = app.app.test_client()
        a = app.app.test_client()

        _post(a, "login", {"username": "admin", "password": os.environ["SSPS_ADMIN_PASSWORD"]})
        _post(a, "users", {"username": "rev_fac", "password": "Faculty-Pass-321!", "full_name": "Rev Fac", "role": "faculty"})
        _post(f, "login", {"username": "rev_fac", "password": "Faculty-Pass-321!"})

        reg = _post(
            c,
            "register",
            {
                "username": "priv_student",
                "password": "Privacy-Pass-123!",
                "full_name": "Privacy Student",
                "email": "secret.student@university.edu",
            },
        )
        self.assertEqual(reg.status_code, 200)
        self.assertFalse(reg.json["is_public"])
        self.assertFalse(reg.json["show_email"])

        # Add 1 Pending skill and 1 Verified skill + 1 Rejected project
        cat_data = c.get("/api/catalog").json
        s1, s2 = cat_data["skills"][0]["id"], cat_data["skills"][1]["id"]
        sk1 = _post(c, "items/skills", {"skill_id": s1, "level": 4, "evidence": "Private course notes"}).json["id"]
        _post(c, "items/skills", {"skill_id": s2, "level": 3, "evidence": "Pending work"})
        p_rej = _post(c, "items/projects", {"title": "Rejected Proj", "tech": "C"}).json["id"]
        _post(f, f"verify/skills/{sk1}", {"status": "Verified", "remarks": "Internal faculty note"})
        _post(f, f"verify/projects/{p_rej}", {"status": "Rejected", "remarks": "Incomplete"})

        # Hidden while is_public is off
        self.assertEqual(c.get("/api/public/portfolio/priv_student").status_code, 404)
        self.assertEqual(c.get("/api/public/portfolio/priv_student/pdf").status_code, 404)

        # Turn on public sharing, keep show_email off
        self.assertEqual(_post(c, "privacy", {"is_public": True, "show_email": False}).status_code, 200)
        pub = c.get("/api/public/portfolio/priv_student")
        self.assertEqual(pub.status_code, 200)
        self.assertEqual(pub.headers.get("Cache-Control"), "no-store")
        self.assertNotIn("email", pub.json["user"])
        self.assertNotIn("id", pub.json["user"])
        self.assertEqual(len(pub.json["skills"]), 1)
        self.assertEqual(len(pub.json["projects"]), 0)
        self.assertNotIn("evidence", pub.json["skills"][0])
        self.assertNotIn("remarks", pub.json["skills"][0])
        self.assertEqual(len(pub.json["radar"]), 1)

        with c.get("/api/public/portfolio/priv_student/pdf") as pdf_off:
            self.assertEqual(pdf_off.status_code, 200)
            self.assertNotIn(b"secret.student@university.edu", _pdf_text(pdf_off.data))

        # Opt in to show_email -> email appears in JSON and PDF
        self.assertEqual(_post(c, "privacy", {"show_email": True}).status_code, 200)
        pub2 = c.get("/api/public/portfolio/priv_student")
        self.assertEqual(pub2.json["user"].get("email"), "secret.student@university.edu")

        with c.get("/api/public/portfolio/priv_student/pdf") as pdf_on:
            self.assertEqual(pdf_on.status_code, 200)
            self.assertIn(b"secret.student@university.edu", _pdf_text(pdf_on.data))

        # Disabling public sharing immediately blocks JSON and PDF
        self.assertEqual(_post(c, "privacy", {"is_public": False}).status_code, 200)
        self.assertEqual(c.get("/api/public/portfolio/priv_student").status_code, 404)
        self.assertEqual(c.get("/api/public/portfolio/priv_student/pdf").status_code, 404)

    def test_healthz_https_and_sanitised_monitoring(self):
        app.init()
        c = app.app.test_client()
        adm = app.app.test_client()
        stu = app.app.test_client()

        hz = c.get("/healthz")
        self.assertEqual(hz.status_code, 200)
        self.assertEqual(hz.json, {"ok": True})
        self.assertNotIn("Strict-Transport-Security", hz.headers)

        _post(adm, "login", {"username": "admin", "password": os.environ["SSPS_ADMIN_PASSWORD"]})
        _post(stu, "register", {"username": "mon_stu", "password": "Student-Pass-123!", "full_name": "Mon Stu"})

        # Old raw token/DB dump endpoints removed
        self.assertEqual(adm.get("/api/monitor/tokens").status_code, 404)
        self.assertEqual(adm.get("/api/monitor/all").status_code, 404)

        # Sanitised monitoring available only to admin, zero secrets/PII
        self.assertEqual(stu.get("/api/monitor/summary").status_code, 403)
        mon = adm.get("/api/monitor/summary")
        self.assertEqual(mon.status_code, 200)
        self.assertTrue(mon.json["ok"])
        self.assertGreaterEqual(mon.json["active_sessions"], 2)
        self.assertNotIn("tokens", mon.json)
        self.assertNotIn("users", mon.json)

        old_https = os.environ.get("SSPS_HTTPS")
        os.environ["SSPS_HTTPS"] = "1"
        try:
            hz_https = c.get("/healthz")
            self.assertIn("Strict-Transport-Security", hz_https.headers)
        finally:
            if old_https is None:
                os.environ.pop("SSPS_HTTPS", None)
            else:
                os.environ["SSPS_HTTPS"] = old_https

        env = os.environ.copy()
        env["SSPS_HTTPS"] = "1"
        env.pop("SSPS_SECRET_KEY", None)
        res = subprocess.run([sys.executable, "-c", "import app"], env=env, capture_output=True, text=True)
        self.assertNotEqual(res.returncode, 0)
        self.assertIn("SSPS_SECRET_KEY", res.stderr)

    def test_csv_injection_xss_validation_and_concurrent_verify(self):
        app.init()
        adm = app.app.test_client()
        stu = app.app.test_client()
        f1 = app.app.test_client()
        f2 = app.app.test_client()

        _post(adm, "login", {"username": "admin", "password": os.environ["SSPS_ADMIN_PASSWORD"]})
        _post(adm, "users", {"username": "fac_one", "password": "Faculty-One-123!", "full_name": "Fac One", "role": "faculty"})
        _post(adm, "users", {"username": "fac_two", "password": "Faculty-Two-123!", "full_name": "Fac Two", "role": "faculty"})
        _post(f1, "login", {"username": "fac_one", "password": "Faculty-One-123!"})
        _post(f2, "login", {"username": "fac_two", "password": "Faculty-Two-123!"})

        # Invalid/XSS usernames rejected
        self.assertEqual(
            _post(stu, "register", {"username": "bad'user<script>", "password": "Strong-Password-123!", "full_name": "Bad"}).status_code,
            400,
        )
        self.assertEqual(
            _post(stu, "register", {"username": "csv_student", "password": "Strong-Password-123!", "full_name": "=CMD|'/C calc'!A0"}).status_code,
            200,
        )
        proj_id = _post(stu, "items/projects", {"title": "Concurrent Test", "tech": "Python"}).json["id"]

        # CSV export escapes formula-leading characters
        csv_data = adm.get("/api/export/students").data.decode("utf-8-sig")
        self.assertIn("'=CMD|", csv_data)

        # Concurrent verification: two evaluators race on the exact same Pending project
        results = []
        barrier = threading.Barrier(2)

        def worker(client):
            csrf = client.get("/api/csrf").json["token"]
            barrier.wait()
            r = client.post(
                f"/api/verify/projects/{proj_id}",
                json={"status": "Verified", "remarks": "Checked"},
                headers={"X-CSRF-Token": csrf},
            )
            results.append(r.status_code)

        t1 = threading.Thread(target=worker, args=(f1,))
        t2 = threading.Thread(target=worker, args=(f2,))
        t1.start(); t2.start()
        t1.join(); t2.join()

        self.assertEqual(sorted(results), [200, 409])
        con = sqlite3.connect(app.DB)
        audit_cnt = con.execute("SELECT COUNT(*) FROM audit WHERE subject = ?", (f"projects:{proj_id}",)).fetchone()[0]
        notif_cnt = con.execute("SELECT COUNT(*) FROM notifications WHERE item_id = ?", (proj_id,)).fetchone()[0]
        con.close()
        self.assertEqual(audit_cnt, 1)
        self.assertEqual(notif_cnt, 1)

    def test_legacy_migration_and_backup_restore(self):
        mig_dir = tempfile.mkdtemp()
        mig_db = os.path.join(mig_dir, "ssps.db")
        con = sqlite3.connect(mig_db)
        con.executescript("""
            CREATE TABLE users(id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, full_name TEXT NOT NULL, email TEXT DEFAULT '', role TEXT NOT NULL);
            CREATE TABLE auth_tokens(token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, role TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
            INSERT INTO users(id, username, password_hash, full_name, email, role) VALUES(1, 'legacy_stu', 'hash', 'Legacy Student', 'old@edu', 'student');
            INSERT INTO auth_tokens(token, user_id, role) VALUES('plaintext-raw-token', 1, 'student');
        """)
        con.commit()
        con.close()

        old_db, old_data = app.DB, app.DATA
        try:
            app.DATA, app.DB = mig_dir, mig_db
            app.init()
            con2 = sqlite3.connect(mig_db)
            u_cols = {r[1] for r in con2.execute("PRAGMA table_info(users)").fetchall()}
            t_cols = {r[1] for r in con2.execute("PRAGMA table_info(auth_tokens)").fetchall()}
            stu_row = con2.execute("SELECT username, is_public, show_email FROM users WHERE id=1").fetchone()
            tok_cnt = con2.execute("SELECT COUNT(*) FROM auth_tokens").fetchone()[0]
            con2.close()

            self.assertIn("is_public", u_cols)
            self.assertIn("show_email", u_cols)
            self.assertIn("token_hash", t_cols)
            self.assertNotIn("token", t_cols)
            self.assertEqual(stu_row, ("legacy_stu", 0, 0))
            self.assertEqual(tok_cnt, 0)

            # Backup & restore into isolated DB
            bak_path = os.path.join(mig_dir, "backup.db")
            restored_path = os.path.join(mig_dir, "restored.db")
            app.backup_db(bak_path, mig_db)
            app.restore_db(bak_path, restored_path)
            con3 = sqlite3.connect(restored_path)
            self.assertEqual(con3.execute("SELECT username FROM users WHERE id=1").fetchone()[0], "legacy_stu")
            con3.close()
        finally:
            app.DATA, app.DB = old_data, old_db

    def test_demo_seeder_opt_in_and_cloud_secret_check(self):
        demo_dir = tempfile.mkdtemp()
        env = os.environ.copy()
        env["SSPS_DATA_DIR"] = demo_dir
        env.pop("SSPS_ALLOW_DEMO_SEED", None)
        res_block = subprocess.run([sys.executable, "-B", "seed_demo.py"], env=env, capture_output=True, text=True)
        self.assertNotEqual(res_block.returncode, 0)

        env["SSPS_ALLOW_DEMO_SEED"] = "1"
        res_ok = subprocess.run([sys.executable, "-B", "seed_demo.py"], env=env, capture_output=True, text=True)
        self.assertEqual(res_ok.returncode, 0, res_ok.stderr)

        # Cloud PORT mode without SSPS_SECRET_KEY fails loudly
        env_cloud = os.environ.copy()
        env_cloud["PORT"] = "10000"
        env_cloud.pop("SSPS_SECRET_KEY", None)
        res_cloud = subprocess.run([sys.executable, "-B", "-c", "import app"], env=env_cloud, capture_output=True, text=True)
        self.assertNotEqual(res_cloud.returncode, 0)
        self.assertIn("SSPS_SECRET_KEY", res_cloud.stderr)


if __name__ == "__main__":
    unittest.main()
