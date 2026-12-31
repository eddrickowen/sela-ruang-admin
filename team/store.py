"""One company per database. Keep session secrets and phone data off the static site."""

import argparse
import getpass
import hashlib
import os
import re
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path

BASE = Path(__file__).resolve().parent
DEFAULT_DB = Path.home() / ".local" / "share" / "sela" / "workspace.sqlite3"


LOGIN_PATTERN = r"^[a-zA-Z0-9_.@-]{2,100}$"


def uid():
    return secrets.token_hex(16)


def now():
    return int(time.time())


def password_hash(password, salt):
    return hashlib.scrypt(
        password.encode(), salt=salt, n=2**17, r=8, p=1, maxmem=256 * 1024**2
    )


@contextmanager
def connection(path, write=False):
    db = sqlite3.connect(path, timeout=10)
    db.row_factory = sqlite3.Row
    try:
        db.execute("PRAGMA foreign_keys=ON")
        db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
        yield db
        db.commit()
    finally:
        db.close()


def allow_group_chats(path):
    """Upgrade the 0.7 chats table without changing ids or dependent records."""
    db = sqlite3.connect(path, timeout=10)
    try:
        # SQLite cannot drop NOT NULL in place. Check every reference before commit.
        db.execute("PRAGMA foreign_keys=OFF")
        db.execute("BEGIN IMMEDIATE")
        if any(
            c[1] == "phone" and c[3] for c in db.execute("PRAGMA table_info(chats)")
        ):
            db.execute("""CREATE TABLE chats_new(
                id TEXT PRIMARY KEY, line TEXT NOT NULL REFERENCES lines, name TEXT NOT NULL,
                phone TEXT, owner TEXT NOT NULL REFERENCES employees, version INTEGER NOT NULL DEFAULT 1,
                UNIQUE(line,phone))""")
            db.execute(
                "INSERT INTO chats_new SELECT id,line,name,phone,owner,version FROM chats"
            )
            db.execute("DROP TABLE chats")
            db.execute("ALTER TABLE chats_new RENAME TO chats")
            if db.execute("PRAGMA foreign_key_check").fetchone():
                raise ValueError("Cannot migrate the workspace with broken references")
        db.commit()
    finally:
        db.close()


def initialize(path):
    path = Path(path).expanduser().resolve()
    if path.is_relative_to(BASE.parent):
        raise ValueError("Keep the workspace database outside the repository")
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    path.touch(mode=0o600, exist_ok=True)
    path.chmod(0o600)
    allow_group_chats(path)
    with connection(path) as db:
        db.executescript((BASE / "schema.sql").read_text())
    return path


def provision(path, login, name, password):
    login = login.lower()
    if not re.fullmatch(LOGIN_PATTERN, login) or not 1 <= len(name.strip()) <= 80:
        raise ValueError("Check login and display name")
    if not 12 <= len(password) <= 256:
        raise ValueError("Use a unique passphrase of 12 to 256 characters")
    salt = secrets.token_bytes(16)
    verifier = password_hash(password, salt)
    with connection(path, True) as db:
        employee = uid()
        db.execute(
            "INSERT INTO employees VALUES(?,?,?,?,?,1)",
            (employee, login, name.strip(), salt, verifier),
        )
        return employee


def return_work(db, line, owner, employee):
    """Close pending transfers and return open responsibilities in this account."""
    db.execute(
        """UPDATE employee_updates SET seen=1 WHERE kind='handover requested' AND target IN (
           SELECT t.id FROM transfers t JOIN chats c ON c.id=t.chat
           WHERE c.line=? AND t.status='pending' AND (t.sender=? OR t.recipient=?))""",
        (line, employee, employee),
    )
    db.execute(
        """UPDATE transfers SET status='cancelled' WHERE status='pending'
        AND (sender=? OR recipient=?) AND chat IN (SELECT id FROM chats WHERE line=?)""",
        (employee, employee, line),
    )
    db.execute(
        """UPDATE tasks SET assignee=?, version=version+1 WHERE assignee=? AND done=0
        AND chat IN (SELECT id FROM chats WHERE line=?)""",
        (owner, employee, line),
    )
    db.execute(
        "UPDATE chats SET owner=?,version=version+1 WHERE owner=? AND line=?",
        (owner, employee, line),
    )


def audit_access(db, action, actor, employee, line=None):
    db.execute(
        "INSERT INTO access_events(actor,employee,line,action,created) VALUES(?,?,?,?,?)",
        (actor, employee, line, action, now()),
    )


def disable(db, employee, actor=None):
    # Freeze spaces owned by departing employees. A personal number cannot be transferred.
    for grant in db.execute(
        """SELECT line,owner FROM grants JOIN lines ON line=lines.id
                              WHERE employee=?""",
        (employee,),
    ).fetchall():
        return_work(db, grant["line"], grant["owner"], employee)
    db.execute(
        "DELETE FROM grants WHERE employee=? OR line IN (SELECT id FROM lines WHERE owner=?)",
        (employee, employee),
    )
    db.execute("UPDATE employees SET enabled=0 WHERE id=?", (employee,))
    db.execute(
        """DELETE FROM reply_buffers WHERE employee=? OR chat IN (
            SELECT c.id FROM chats c JOIN lines l ON l.id=c.line WHERE l.owner=?)""",
        (employee, employee),
    )
    db.execute("DELETE FROM enrollments WHERE employee=?", (employee,))
    db.execute("DELETE FROM administrators WHERE employee=?", (employee,))
    audit_access(db, "Offboarded employee", actor, employee)
    db.execute("DELETE FROM sessions WHERE employee=?", (employee,))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Manage Sela employees on the server")
    parser.add_argument("operation", choices=["add", "disable", "reset", "grant-admin"])
    parser.add_argument("login", type=str.lower)
    parser.add_argument("--name")
    args = parser.parse_args()
    path = initialize(os.environ.get("SELA_DB", DEFAULT_DB))
    if args.operation in ("add", "reset"):
        secret = getpass.getpass("Employee passphrase: ")
        if not 12 <= len(secret) <= 256 or secret != getpass.getpass(
            "Repeat passphrase: "
        ):
            parser.error("Use matching passphrases of 12 to 256 characters")
    if args.operation == "add":
        if not args.name:
            parser.error("Provide --name")
        provision(path, args.login, args.name, secret)
    else:
        with connection(path, True) as db:
            person = db.execute(
                "SELECT id,enabled FROM employees WHERE login=?", (args.login,)
            ).fetchone()
            if not person:
                parser.error("Unknown employee")
            if args.operation == "disable":
                disable(db, person["id"])
            elif args.operation == "grant-admin":
                if (
                    not person["enabled"]
                    or db.execute(
                        "SELECT 1 FROM enrollments WHERE employee=?", (person["id"],)
                    ).fetchone()
                ):
                    parser.error("An administrator must have an active employee login")
                db.execute(
                    "INSERT OR IGNORE INTO administrators VALUES(?)", (person["id"],)
                )
                audit_access(db, "Granted administrator access", None, person["id"])
            else:
                if not person["enabled"]:
                    parser.error("Use an active employee login")
                salt = secrets.token_bytes(16)
                db.execute(
                    "UPDATE employees SET salt=?,verifier=? WHERE login=?",
                    (salt, password_hash(secret, salt), args.login),
                )
                db.execute("DELETE FROM enrollments WHERE employee=?", (person["id"],))
                audit_access(db, "Reset passphrase from server", None, person["id"])
            db.execute("DELETE FROM sessions WHERE employee=?", (person["id"],))
            db.execute("DELETE FROM failures WHERE login=?", (args.login,))
