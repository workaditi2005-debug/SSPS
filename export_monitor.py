"""
export_monitor.py - Export and monitor active tokens and database records to JSON files.
Run this script anytime to generate fresh human-readable JSON files:
  - instance/tokens_monitor.json   (Active session tokens, users, and roles)
  - instance/database_monitor.json (Complete database snapshot: users, skills, items, audit)
"""
import os
import json
import sqlite3

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
INSTANCE_DIR = os.path.join(BASE_DIR, "instance")
DB_PATH = os.path.join(INSTANCE_DIR, "ssps.db")

def export_all():
    os.makedirs(INSTANCE_DIR, exist_ok=True)
    if not os.path.exists(DB_PATH):
        print(f"[Error] Database not found at {DB_PATH}")
        return

    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row

    # 1. Export Active Authentication Tokens
    tokens_sql = """
        SELECT t.token, t.user_id, u.username, u.full_name, u.email, t.role, t.created_at
        FROM auth_tokens t
        JOIN users u ON t.user_id = u.id
        ORDER BY t.created_at DESC
    """
    tokens = [dict(r) for r in con.execute(tokens_sql).fetchall()]
    tokens_file = os.path.join(INSTANCE_DIR, "tokens_monitor.json")
    with open(tokens_file, "w", encoding="utf-8") as f:
        json.dump({
            "total_active_tokens": len(tokens),
            "tokens": tokens
        }, f, indent=2)

    # 2. Export Users
    users_sql = "SELECT id, username, full_name, email, role, created_at FROM users ORDER BY id"
    users = [dict(r) for r in con.execute(users_sql).fetchall()]

    # 3. Export Skill Categories & Skills
    categories_sql = "SELECT id, name FROM skill_categories ORDER BY id"
    categories = [dict(r) for r in con.execute(categories_sql).fetchall()]
    skills_sql = "SELECT id, category_id, name FROM skills ORDER BY category_id, id"
    skills = [dict(r) for r in con.execute(skills_sql).fetchall()]

    # 4. Export Student Submissions
    student_skills_sql = """
        SELECT ss.id, ss.student_id, u.username AS student_username, u.full_name AS student_name,
               s.name AS skill_name, ss.level, ss.evidence, ss.status, ss.remarks, ss.created_at
        FROM student_skills ss
        JOIN users u ON ss.student_id = u.id
        JOIN skills s ON ss.skill_id = s.id
        ORDER BY ss.id DESC
    """
    student_skills = [dict(r) for r in con.execute(student_skills_sql).fetchall()]

    projects_sql = """
        SELECT p.id, p.student_id, u.username AS student_username, u.full_name AS student_name,
               p.title, p.tech, p.link, p.description, p.status, p.remarks, p.created_at
        FROM projects p
        JOIN users u ON p.student_id = u.id
        ORDER BY p.id DESC
    """
    projects = [dict(r) for r in con.execute(projects_sql).fetchall()]

    certs_sql = """
        SELECT c.id, c.student_id, u.username AS student_username, u.full_name AS student_name,
               c.title, c.issuer, c.issued_on, c.link, c.status, c.remarks, c.created_at
        FROM certifications c
        JOIN users u ON c.student_id = u.id
        ORDER BY c.id DESC
    """
    certs = [dict(r) for r in con.execute(certs_sql).fetchall()]

    # 5. Export Audit Logs
    audit_sql = """
        SELECT a.id, a.actor, u.username AS actor_username, u.role AS actor_role,
               a.action, a.subject, a.created_at
        FROM audit a
        LEFT JOIN users u ON a.actor = u.id
        ORDER BY a.id DESC
    """
    audit = [dict(r) for r in con.execute(audit_sql).fetchall()]

    # 6. Export Full Database Snapshot
    db_file = os.path.join(INSTANCE_DIR, "database_monitor.json")
    with open(db_file, "w", encoding="utf-8") as f:
        json.dump({
            "users": users,
            "active_tokens": tokens,
            "taxonomy": {
                "categories": categories,
                "skills": skills
            },
            "submissions": {
                "skills": student_skills,
                "projects": projects,
                "certifications": certs
            },
            "audit_trail": audit
        }, f, indent=2)

    con.close()
    print(f"[OK] Generated {tokens_file}")
    print(f"[OK] Generated {db_file}")

if __name__ == "__main__":
    export_all()
