"""
SQLite WAL-safe backup and restore utility for Skillfolio (SSPS).

Usage:
    python db_maintenance.py backup ./backups/ssps_backup.db
    python db_maintenance.py restore ./backups/ssps_backup.db
"""
import sys
import app


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ("backup", "restore"):
        print("Usage: python db_maintenance.py <backup|restore> <file_path>")
        sys.exit(1)
    cmd, path = sys.argv[1], sys.argv[2]
    if cmd == "backup":
        app.backup_db(path)
        print(f"[OK] Consistent SQLite backup written to {path}")
    else:
        app.restore_db(path)
        print(f"[OK] Verified backup restored into {app.DB}")


if __name__ == "__main__":
    main()
