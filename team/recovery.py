"""Local operations for trusted Sela SQLite databases. No web endpoint."""

import argparse
import os
import sqlite3
import tempfile
from contextlib import closing
from pathlib import Path

from .attachments import media_type
from .store import BASE, DEFAULT_DB


def private_path(path):
    path = Path(path).expanduser().resolve()
    if path.is_relative_to(BASE.parent):
        raise ValueError("Keep live data and backups outside the repository")
    return path


def readonly(path):
    path = private_path(path)
    if not path.is_file():
        raise FileNotFoundError("The source database does not exist")
    return sqlite3.connect(path.as_uri() + "?mode=ro", uri=True, timeout=10)


def schema(db):
    return {
        table: {
            row[0]
            for row in db.execute("SELECT name FROM pragma_table_info(?)", (table,))
        }
        for (table,) in db.execute(
            "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'"
        )
    }


def check(db):
    with closing(sqlite3.connect(":memory:")) as reference:
        reference.executescript((BASE / "schema.sql").read_text())
        if schema(db) != schema(reference):
            raise ValueError("Workspace schema does not match this Sela version")
    if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
        raise ValueError("SQLite integrity check failed")
    if db.execute("PRAGMA foreign_key_check").fetchone():
        raise ValueError("Workspace references are broken")
    if db.execute("""SELECT 1 FROM message_sources s JOIN messages m ON m.id=s.message
                     WHERE s.chat!=m.chat OR m.kind!='shared' LIMIT 1""").fetchone():
        raise ValueError("A selected message has an invalid source")
    if db.execute("""SELECT 1 FROM inbox_preferences p JOIN messages m ON m.id=p.seen
                     WHERE p.chat!=m.chat LIMIT 1""").fetchone():
        raise ValueError("An inbox read position points to a different chat")
    for pattern, target_table in (
        ("handover %", "transfers"),
        ("task %", "tasks"),
        ("reply %", "messages"),
    ):
        if db.execute(
            f"""SELECT 1 FROM employee_updates u LEFT JOIN {target_table} t
                ON t.id=u.target AND t.chat=u.chat WHERE u.kind LIKE ? AND t.id IS NULL LIMIT 1""",
            (pattern,),
        ).fetchone():
            raise ValueError("An employee update has an invalid chat link")
    for filename, mime, content in db.execute(
        """SELECT filename,mime,content FROM messages
           WHERE filename IS NOT NULL OR mime IS NOT NULL OR content IS NOT NULL"""
    ):
        if not filename or not mime or mime != media_type(content):
            raise ValueError(
                "An attachment is missing or has an invalid file type or size"
            )
    for table in ("bundles", "tasks"):
        # These links live inside JSON, outside SQLite's foreign key checks.
        if db.execute(f"""SELECT 1 FROM {table} AS entry
             WHERE json_type(entry.refs) != 'array' OR EXISTS (
               SELECT 1 FROM json_each(entry.refs) AS ref
               LEFT JOIN messages m ON m.id=ref.value AND m.chat=entry.chat
               WHERE m.id IS NULL) LIMIT 1""").fetchone():
            raise ValueError("A task or message group has invalid source links")


def verify(path):
    with closing(readonly(path)) as db:
        db.execute("BEGIN")
        check(db)


def snapshot(source, destination):
    """Include committed WAL transactions. Publish a verified, session-free copy only."""
    target = private_path(destination)
    if target.exists() or any(
        Path(str(target) + suffix).exists() for suffix in ("-wal", "-shm", "-journal")
    ):
        raise FileExistsError("Choose a new path without a database or SQLite sidecars")
    target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (
        closing(readonly(source)) as live,
        tempfile.TemporaryDirectory(dir=target.parent) as tmp,
    ):
        staging = Path(tmp) / "snapshot.sqlite3"
        staging.touch(mode=0o600)
        with closing(sqlite3.connect(staging)) as copy:
            live.backup(copy, pages=256)
            # Check before writing, including when restoring an old or unrelated file.
            check(copy)
            copy.execute("PRAGMA journal_mode=DELETE")
            copy.execute("PRAGMA secure_delete=ON")
            with copy:
                copy.execute("DELETE FROM sessions")
                copy.execute("DELETE FROM failures")
                # Keep required resets and pending invites, but invalidate any issued code.
                copy.execute("UPDATE enrollments SET digest=NULL,expires=0")
        verify(staging)
        # Atomic create, even if another operator started the same job concurrently.
        os.link(staging, target)
        directory = os.open(target.parent, os.O_RDONLY)
        try:
            os.fsync(directory)
        finally:
            os.close(directory)
    return target


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    operations = parser.add_subparsers(dest="operation", required=True)
    backup = operations.add_parser("backup", help="Copy SELA_DB while the app runs")
    backup.add_argument("--to", required=True, type=Path)
    verify_job = operations.add_parser(
        "verify", help="Check a workspace or backup without modifying records"
    )
    verify_job.add_argument("source", type=Path)
    restore = operations.add_parser(
        "restore", help="Restore to a new path without activating it"
    )
    restore.add_argument("source", type=Path)
    restore.add_argument("--to", required=True, type=Path)
    args = parser.parse_args()
    try:
        if args.operation == "verify":
            verify(args.source)
            print("Integrity and link checks passed.")
        else:
            source = (
                os.getenv("SELA_DB", DEFAULT_DB)
                if args.operation == "backup"
                else args.source
            )
            snapshot(source, args.to)
            print("Verified copy created with sessions and one-time codes invalidated.")
    except (OSError, ValueError, sqlite3.Error) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
