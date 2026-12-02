"""
Optional isolated demonstration-data seeder for academic presentations.
NEVER imported or executed automatically by app.py in production.

Usage (requires explicit opt-in):
    $env:SSPS_ALLOW_DEMO_SEED="1"
    $env:SSPS_ADMIN_PASSWORD="Your-Admin-Pass-123!"
    python seed_demo.py
"""
import os
import sqlite3
from werkzeug.security import generate_password_hash
import app


def seed_demo():
    if os.environ.get("SSPS_ALLOW_DEMO_SEED") != "1":
        raise RuntimeError("Set SSPS_ALLOW_DEMO_SEED=1 explicitly to seed demonstration data.")

    app.init()
    con = sqlite3.connect(app.DB, timeout=15)
    con.execute("PRAGMA busy_timeout=15000")
    con.execute("PRAGMA foreign_keys=ON")

    demo_pw_fac = os.environ.get("SSPS_DEMO_FACULTY_PASSWORD", "Demo-Faculty-2026!")
    demo_pw_stu = os.environ.get("SSPS_DEMO_STUDENT_PASSWORD", "Demo-Student-2026!")

    def ensure_user(username, pw, full_name, email, role, is_public=0, show_email=0):
        row = con.execute("SELECT id FROM users WHERE username=?", (username,)).fetchone()
        if row:
            return row[0]
        return con.execute(
            "INSERT INTO users(username,password_hash,full_name,email,role,is_public,show_email) VALUES(?,?,?,?,?,?,?)",
            (username, generate_password_hash(pw), full_name, email, role, is_public, show_email),
        ).lastrowid

    fac_id = ensure_user("dr_sharma", demo_pw_fac, "Dr. Ananya Sharma", "a.sharma@tmsl.edu.example", "faculty")
    stu1_id = ensure_user("aarav_s", demo_pw_stu, "Aarav Sen", "aarav.sen@tmsl.edu.example", "student", is_public=1, show_email=0)
    stu2_id = ensure_user("riya_m", demo_pw_stu, "Riya Mukherjee", "riya.m@tmsl.edu.example", "student", is_public=0, show_email=0)

    skills = {r[1]: r[0] for r in con.execute("SELECT id, name FROM skills").fetchall()}

    if not con.execute("SELECT 1 FROM student_skills WHERE student_id=?", (stu1_id,)).fetchone():
        for sname, lvl, ev, st, rem in (
            ("Python", 4, "Built Flask REST APIs and automated test suite", "Verified", "Verified code quality and tests."),
            ("SQL", 4, "Designed normalized relational schema with WAL mode", "Verified", "Strong query optimization."),
            ("JavaScript", 3, "Implemented responsive SPA dashboards", "Verified", "Clean DOM handling."),
            ("Machine Learning", 3, "Credit risk classification notebook", "Pending", ""),
        ):
            sid = skills.get(sname)
            if sid:
                con.execute(
                    "INSERT INTO student_skills(student_id,skill_id,level,evidence,status,remarks,verified_by) VALUES(?,?,?,?,?,?,?)",
                    (stu1_id, sid, lvl, ev, st, rem, fac_id if st != "Pending" else None),
                )

    if not con.execute("SELECT 1 FROM projects WHERE student_id=?", (stu1_id,)).fetchone():
        con.execute(
            "INSERT INTO projects(student_id,title,tech,link,description,status,remarks,verified_by) VALUES(?,?,?,?,?,?,?,?)",
            (
                stu1_id,
                "Campus Attendance Analytics",
                "Python, Flask, SQLite",
                "https://github.com/example/campus-analytics",
                "Role-based attendance dashboard with CSV reporting.",
                "Verified",
                "Well-documented repository and architecture.",
                fac_id,
            ),
        )
        con.execute(
            "INSERT INTO projects(student_id,title,tech,link,description,status,remarks,verified_by) VALUES(?,?,?,?,?,?,?,?)",
            (
                stu2_id,
                "Smart Library Kiosk",
                "JavaScript, Node.js",
                "https://github.com/example/library-kiosk",
                "Prototype barcode book check-in tool.",
                "Rejected",
                "Please add unit tests and update repository README before resubmission.",
                fac_id,
            ),
        )

    if not con.execute("SELECT 1 FROM certifications WHERE student_id=?", (stu1_id,)).fetchone():
        con.execute(
            "INSERT INTO certifications(student_id,title,issuer,issued_on,link,status,remarks,verified_by) VALUES(?,?,?,?,?,?,?,?)",
            (
                stu1_id,
                "Python Backend Foundations",
                "NPTEL",
                "2026-08-15",
                "https://nptel.ac.in/example-cert",
                "Verified",
                "Certificate ID confirmed.",
                fac_id,
            ),
        )

    if not con.execute("SELECT 1 FROM notifications WHERE user_id=?", (stu1_id,)).fetchone():
        con.execute(
            "INSERT INTO notifications(user_id,message,kind,item_id,is_read) VALUES(?,?,?,?,0)",
            (stu1_id, "Your skill 'Python' was verified. Remark: Verified code quality and tests.", "skills", 1),
        )
        con.execute(
            "INSERT INTO notifications(user_id,message,kind,item_id,is_read) VALUES(?,?,?,?,0)",
            (stu2_id, "Your project 'Smart Library Kiosk' was rejected. Remark: Please add unit tests and update repository README before resubmission.", "projects", 2),
        )

    if not con.execute("SELECT 1 FROM audit WHERE actor=?", (fac_id,)).fetchone():
        con.execute("INSERT INTO audit(actor,action,subject) VALUES(?,'Verified','skills:1')", (fac_id,))
        con.execute("INSERT INTO audit(actor,action,subject) VALUES(?,'Verified','projects:1')", (fac_id,))
        con.execute("INSERT INTO audit(actor,action,subject) VALUES(?,'Rejected','projects:2')", (fac_id,))

    con.commit()
    con.close()
    print("[OK] Demo data seeded into", app.DB)
    print("     Demo accounts: dr_sharma (faculty), aarav_s (student, public=/p/aarav_s), riya_m (student, private)")


if __name__ == "__main__":
    seed_demo()
