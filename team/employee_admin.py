"""Employee access and audit actions independent of work-space permissions."""

import hashlib
import secrets
import sqlite3
from typing import Literal

from fastapi import HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field

from .store import (
    LOGIN_PATTERN,
    audit_access,
    connection,
    disable,
    now,
    password_hash,
    uid,
)

CODE_LIFETIME = 24 * 3600


class AdminInput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Invite(AdminInput):
    login: str = Field(pattern=LOGIN_PATTERN)
    name: str = Field(min_length=1, max_length=80)


class EmployeeAction(AdminInput):
    employee: str = Field(pattern=r"^[0-9a-f]{32}$")
    action: Literal["code", "sign-out", "disable"]


class Activation(AdminInput):
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")
    password: str = Field(min_length=12, max_length=256)


def is_admin(db, employee):
    return (
        db.execute(
            "SELECT 1 FROM administrators WHERE employee=?", (employee,)
        ).fetchone()
        is not None
    )


def issue_code(db, employee, purpose, actor):
    code = secrets.token_urlsafe(32)
    expiry = now() + CODE_LIFETIME
    db.execute(
        """INSERT INTO enrollments(employee,purpose,digest,expires) VALUES(?,?,?,?)
        ON CONFLICT(employee) DO UPDATE SET
        purpose=excluded.purpose,digest=excluded.digest,expires=excluded.expires""",
        (employee, purpose, hashlib.sha256(code.encode()).digest(), expiry),
    )
    db.execute("DELETE FROM sessions WHERE employee=?", (employee,))
    action = (
        "Issued invite code" if purpose == "invite" else "Required passphrase reset"
    )
    audit_access(db, action, actor, employee)
    return {"code": code, "expires": expiry}


def register_employee_routes(app, path, user):
    def administrator(db, req):
        me = user(db, req)
        if not is_admin(db, me):
            raise HTTPException(
                403, "Employee administration requires administrator access."
            )
        return me

    @app.get("/api/admin")
    def directory(req: Request):
        with connection(path) as db:
            administrator(db, req)
            employees = db.execute(
                """SELECT e.id,e.name,e.login,e.enabled,
                       a.employee IS NOT NULL AS admin, n.purpose,
                       n.digest IS NOT NULL AND n.expires>? AS code_active,
                       (SELECT count(*) FROM lines WHERE owner=e.id) AS owned,
                       (SELECT count(*) FROM grants WHERE employee=e.id) AS shared,
                       (SELECT count(*) FROM sessions WHERE employee=e.id AND expires>?) AS sessions
                FROM employees e LEFT JOIN administrators a ON a.employee=e.id
                LEFT JOIN enrollments n ON n.employee=e.id ORDER BY e.name,e.login""",
                (now(), now()),
            )
            events = db.execute(
                """SELECT * FROM access_events ORDER BY seq DESC LIMIT 100"""
            )
            return {
                "employees": [dict(e) for e in employees],
                "events": [dict(e) for e in events],
            }

    @app.post("/api/admin/invite")
    def invite(req: Request, fields: Invite):
        name = fields.name.strip()
        if not name:
            raise HTTPException(422, "Enter a display name.")
        with connection(path, True) as db:
            actor = administrator(db, req)
            employee = uid()
            try:
                db.execute(
                    "INSERT INTO employees VALUES(?,?,?,?,?,0)",
                    (
                        employee,
                        fields.login.lower(),
                        name,
                        secrets.token_bytes(16),
                        secrets.token_bytes(64),
                    ),
                )
            except sqlite3.IntegrityError:
                raise HTTPException(
                    409, "This employee login is already in use."
                ) from None
            return issue_code(db, employee, "invite", actor)

    @app.post("/api/admin/employee")
    def update(req: Request, fields: EmployeeAction):
        with connection(path, True) as db:
            actor = administrator(db, req)
            employee = fields.employee
            target = db.execute(
                """SELECT e.enabled,n.purpose FROM employees e
                LEFT JOIN enrollments n ON n.employee=e.id WHERE e.id=?""",
                (employee,),
            ).fetchone()
            if target is None:
                raise HTTPException(404, "Employee unavailable.")
            if is_admin(db, employee) and (
                employee != actor or fields.action != "sign-out"
            ):
                raise HTTPException(
                    403, "Use the server console to manage administrator credentials."
                )
            if not target["enabled"] and target["purpose"] != "invite":
                raise HTTPException(409, "This employee has been offboarded.")
            if fields.action == "code":
                purpose = "reset" if target["enabled"] else "invite"
                return issue_code(db, employee, purpose, actor)
            if fields.action == "disable":
                disable(db, employee, actor)
            else:
                db.execute("DELETE FROM sessions WHERE employee=?", (employee,))
                audit_access(db, "Signed out all sessions", actor, employee)
            return {"ok": True}

    @app.post("/api/activate")
    def activate(fields: Activation):
        digest = hashlib.sha256(fields.code.encode()).digest()
        with connection(path, True) as db:
            entry = db.execute(
                "SELECT employee,purpose FROM enrollments WHERE digest=? AND expires>?",
                (digest, now()),
            ).fetchone()
            if entry is None:
                raise HTTPException(
                    400,
                    "This code is invalid or expired. Ask your administrator for a new code.",
                )
            employee = entry["employee"]
            salt = secrets.token_bytes(16)
            db.execute(
                "UPDATE employees SET salt=?,verifier=?,enabled=1 WHERE id=?",
                (salt, password_hash(fields.password, salt), employee),
            )
            db.execute("DELETE FROM enrollments WHERE employee=?", (employee,))
            db.execute(
                "DELETE FROM failures WHERE login=(SELECT login FROM employees WHERE id=?)",
                (employee,),
            )
            audit_access(db, "Set passphrase", employee, employee)
            return {"ok": True}
