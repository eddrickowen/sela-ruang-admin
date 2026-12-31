"""Authenticated, explicitly shared team work. No personal inbox ingestion."""

import base64
import hashlib
import json
import os
import secrets
import sqlite3
from contextlib import closing
from datetime import datetime
from typing import Annotated, Literal
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from .attachments import MAX_ATTACHMENT, media_type, thumbnail
from .daily_work import (
    INBOX_FILTERS,
    INBOX_JOIN,
    VISIBLE,
    InboxView,
    close_request_update,
    draft_for,
    notify,
    register_daily_routes,
    save_draft,
    update_count,
)
from .employee_admin import is_admin, register_employee_routes
from .evidence import register_evidence_routes
from .store import (
    BASE,
    DEFAULT_DB,
    audit_access,
    connection,
    initialize,
    now,
    password_hash,
    return_work,
    uid,
)
from .work_queue import TaskQuery, day_start, list_tasks

Id = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{32}$")]
Label = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]
Body = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)
]
Refs = Annotated[list[Id], Field(max_length=60)]
LEVEL = {"none": 0, "read": 1, "work": 2, "draft": 3, "owner": 4}
SESSION_AGE = 8 * 3600
WEB = BASE / "web"


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Login(Input):
    login: Label
    password: str = Field(min_length=1, max_length=256)


class Line(Input):
    name: Label


class Search(Input):
    query: Label
    line: Id | None = None
    view: InboxView = "all"


class Grant(Input):
    employee: Id
    permission: Literal["none", "read", "work", "draft"]


class Chat(Input):
    name: Label
    phone: str | None = Field(pattern=r"^[1-9][0-9]{6,14}$")


class Message(Input):
    kind: Literal["shared", "note", "draft"]
    body: Body
    nonce: Id
    filename: Label | None = None
    file: str | None = Field(default=None, max_length=4 * 1024 * 1024)
    buffer_version: int | None = Field(default=None, ge=0)
    audience: list[Id] | None = Field(default=None, min_length=1)


class SelectedMessage(Input):
    sender: Label
    phone_time: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$")
    body: Body
    filename: Label | None = None
    file: str | None = Field(default=None, max_length=4 * 1024 * 1024)

    @field_validator("phone_time")
    @classmethod
    def valid_phone_time(cls, value):
        datetime.fromisoformat(value)
        return value


class Selection(Input):
    audience: list[Id] = Field(min_length=1)
    items: list[SelectedMessage] = Field(min_length=1, max_length=30)
    group: Label | None = None


class Bundle(Input):
    name: Label
    refs: Refs


class TaskFields(Input):
    title: Label
    assignee: Id
    deadline: int = Field(gt=0, lt=4102444800)


class Task(TaskFields):
    refs: Refs


class TaskEdit(TaskFields):
    version: int = Field(ge=1)


class Completion(Input):
    version: int
    done: bool


class Transfer(Input):
    recipient: Id
    note: Body


class Decision(Input):
    outcome: Literal["accepted", "declined", "cancelled"]


class Confirmation(Input):
    result: Literal["sent manually", "failed"]
    previous: Literal["failed"] | None = None


def row(db, query, *args):
    item = db.execute(query, args).fetchone()
    if not item:
        raise HTTPException(404, "This item is unavailable or your access has changed.")
    return dict(item)


def rows(db, query, *args, params=None):
    return [
        dict(item) for item in db.execute(query, args if params is None else params)
    ]


def access(db, me, line, need="read"):
    record = row(
        db,
        """SELECT CASE WHEN l.owner=? THEN 'owner' ELSE coalesce(g.permission,'none') END AS role
        FROM lines l JOIN employees e ON e.id=? AND e.enabled
        LEFT JOIN grants g ON g.employee=e.id AND g.line=l.id WHERE l.id=?""",
        me,
        me,
        line,
    )
    if LEVEL[record["role"]] < LEVEL[need]:
        raise HTTPException(
            403 if record["role"] != "none" else 404,
            "Access unavailable for this account.",
        )
    return record["role"]


def conversation(db, me, cid, need="work"):
    chat = row(db, "SELECT * FROM chats WHERE id=?", cid)
    access(db, me, chat["line"], need)
    return chat


def record(db, me, line, action, chat=None):
    db.execute(
        "INSERT INTO events(line,chat,actor,action,created) VALUES(?,?,?,?,?)",
        (line, chat, me, action, now()),
    )


def references(db, cid, refs):
    # A linked record cannot grant access to a different conversation.

    unique = list(dict.fromkeys(refs))
    for mid in unique:
        row(db, "SELECT id FROM messages WHERE id=? AND chat=?", mid, cid)
    return json.dumps(unique)


def upload(data, allowed):
    if not data.file and not data.filename:
        return None, None
    if not allowed:
        raise HTTPException(403, "New attachments are disabled for this workspace.")
    if (
        (isinstance(data, Message) and data.kind != "shared")
        or not data.file
        or not data.filename
    ):
        raise HTTPException(
            422, "Only a shared work message can include an attachment."
        )
    try:
        binary = base64.b64decode(data.file, validate=True)
    except ValueError:
        raise HTTPException(422, "Invalid file") from None
    mime = media_type(binary)
    if mime is None:
        raise HTTPException(422, "Choose a JPEG, PNG, WebP or PDF of up to 3 MB.")
    return binary, mime


def check_audience(db, line, audience):
    members = db.execute(
        """SELECT owner FROM lines WHERE id=?
            UNION SELECT employee FROM grants WHERE line=?""",
        (line, line),
    )
    if {r[0] for r in members} != set(audience):
        raise HTTPException(
            409,
            "Account access changed. Review who can see the chat before sharing again.",
        )


def save_selection(db, me, chat, selection, uploads):
    """Commit only reviewed entries, including any linked group, in one transaction."""
    cid, line = chat["id"], chat["line"]
    check_audience(db, line, selection.audience)
    ids = []
    added = total = 0
    for item in selection.items:
        binary, mime = upload(item, uploads)
        total += len(binary or b"")
        if total > MAX_ATTACHMENT:
            raise HTTPException(413, "Choose up to 3 MB of attachments in total.")
        # Fingerprint selected content only, never an employee's original export.
        identity = json.dumps(
            [item.sender, item.phone_time, item.body, item.filename]
        ).encode()
        fingerprint = hashlib.sha256(identity + (binary or b"")).digest()
        existing = db.execute(
            "SELECT message FROM message_sources WHERE chat=? AND fingerprint=?",
            (cid, fingerprint),
        ).fetchone()
        if existing:
            if existing[0] not in ids:
                ids.append(existing[0])
            continue
        mid = uid()
        db.execute(
            """INSERT INTO messages(id,chat,author,body,kind,created,filename,mime,content,nonce)
              VALUES(?,?,?,?,'shared',?,?,?,?,?)""",
            (mid, cid, me, item.body, now(), item.filename, mime, binary, uid()),
        )
        db.execute(
            "INSERT INTO message_sources(message,chat,sender,phone_time,fingerprint) VALUES(?,?,?,?,?)",
            (mid, cid, item.sender, item.phone_time, fingerprint),
        )
        ids.append(mid)
        added += 1
    if added:
        record(
            db,
            me,
            line,
            f"Shared {added} selected WhatsApp message" + ("s" if added != 1 else ""),
            cid,
        )
    group = None
    if selection.group:
        refs = json.dumps(ids)
        previous = db.execute(
            "SELECT id FROM bundles WHERE chat=? AND name=? AND refs=?",
            (cid, selection.group, refs),
        ).fetchone()
        if previous:
            group = previous[0]
        else:
            group = uid()
            db.execute(
                "INSERT INTO bundles VALUES(?,?,?,?,?,?)",
                (group, cid, selection.group, me, refs, now()),
            )
            record(db, me, line, "Grouped selected messages", cid)
    return {
        "ids": ids,
        "added": added,
        "skipped": len(selection.items) - added,
        "group": group,
    }


def create_app(db_path=None, origin=None):
    path = initialize(db_path or os.environ.get("SELA_DB", DEFAULT_DB))
    origin = origin or os.environ.get("SELA_ORIGIN", "http://127.0.0.1:8000")
    site = urlsplit(origin)
    secure = site.scheme == "https"
    if (
        not site.hostname
        or site.username
        or site.path
        or site.query
        or site.fragment
        or (
            not secure
            and (
                site.scheme != "http" or site.hostname not in ("localhost", "127.0.0.1")
            )
        )
    ):
        raise ValueError(
            "Set SELA_ORIGIN to the exact HTTPS site origin or local loopback origin"
        )
    upload_setting = os.environ.get("SELA_UPLOADS", "on")
    if upload_setting not in ("on", "off"):
        raise ValueError("SELA_UPLOADS must be on or off")
    uploads = upload_setting == "on"
    cookie = "__Host-sela" if secure else "sela_local"
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @app.middleware("http")
    async def boundaries(req: Request, call_next):
        if req.headers.get("host") != site.netloc:
            return Response(status_code=400)
        if req.method not in ("GET", "HEAD"):
            if (
                req.headers.get("origin") != origin
                or req.headers.get("content-type", "").split(";")[0]
                != "application/json"
            ):
                return Response(status_code=403)
            size = req.headers.get("content-length", "")
            if not size.isdigit() or len(size) > 8 or int(size) > 5300000:
                return Response(status_code=413)
        response = await call_next(req)
        response.headers.update(
            {
                "Cache-Control": "no-store",
                **({"Strict-Transport-Security": "max-age=86400"} if secure else {}),
                "X-Content-Type-Options": "nosniff",
                "Referrer-Policy": "no-referrer",
                "Content-Security-Policy": response.headers.get(
                    "Content-Security-Policy",
                    "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
                ),
            }
        )
        return response

    @app.exception_handler(RequestValidationError)
    async def invalid(req, err):
        return JSONResponse(
            {"detail": "Check the required fields and file size."}, status_code=422
        )

    @app.get("/health/ready")
    def ready():
        try:
            with closing(
                sqlite3.connect(path.as_uri() + "?mode=ro", uri=True, timeout=1)
            ) as db:
                db.execute("SELECT id FROM employees LIMIT 1").fetchone()
                db.execute("SELECT id FROM tasks LIMIT 1").fetchone()
                db.execute("SELECT seq FROM access_events LIMIT 1").fetchone()
                db.execute("SELECT id FROM evidence_collections LIMIT 1").fetchone()
                db.execute("SELECT task FROM task_reminder_state LIMIT 1").fetchone()
        except sqlite3.Error:
            return Response(status_code=503)
        return Response(status_code=204)

    @app.get("/")
    def home():
        return FileResponse(WEB / "index.html")

    @app.get("/import.js")
    def import_script():
        return FileResponse(WEB / "import.js", media_type="text/javascript")

    @app.get("/queue.js")
    def queue_script():
        return FileResponse(WEB / "queue.js", media_type="text/javascript")

    @app.get("/employees.js")
    def employee_script():
        return FileResponse(WEB / "employees.js", media_type="text/javascript")

    @app.get("/daily.js")
    def daily_script():
        return FileResponse(WEB / "daily.js", media_type="text/javascript")

    @app.get("/evidence.js")
    def evidence_script():
        return FileResponse(WEB / "evidence.js", media_type="text/javascript")

    @app.get("/app.js")
    def script():
        return FileResponse(WEB / "app.js", media_type="text/javascript")

    @app.get("/team.css")
    def styles():
        return FileResponse(WEB / "team.css")

    @app.get("/theme.css")
    def theme():
        return FileResponse(BASE.parent / "theme-tokens.css")

    @app.get("/sela.svg")
    def mark():
        return FileResponse(BASE.parent / "assets" / "sela.svg")

    def digest(req):
        return hashlib.sha256(req.cookies.get(cookie, "").encode()).digest()

    def user(db, req):
        person = db.execute(
            """SELECT e.id FROM employees e JOIN sessions s ON e.id=s.employee
            WHERE s.digest=? AND s.expires>? AND e.enabled""",
            (digest(req), now()),
        ).fetchone()
        if person is None:
            raise HTTPException(401, "Sign in to your team workspace.")
        expected = req.headers.get("X-Sela-Employee")
        if (req.method == "POST" or expected is not None) and expected != person["id"]:
            raise HTTPException(409, "Your session changed. Reload the workspace.")
        return person["id"]

    register_employee_routes(app, path, user)
    register_daily_routes(app, path, user, conversation)
    register_evidence_routes(app, path, user, access)

    @app.post("/api/login")
    def login(req: Request, data: Login, response: Response):
        login_name = data.login.lower()
        # Serialize login attempts and bound concurrent password hashing.
        with connection(path, True) as db:
            db.execute("DELETE FROM failures WHERE at<?", (now() - 300,))
            db.execute("DELETE FROM sessions WHERE expires<=?", (now(),))
            if (
                db.execute(
                    "SELECT count(*) FROM failures WHERE login=?", (login_name,)
                ).fetchone()[0]
                >= 8
            ):
                raise HTTPException(429, "Wait five minutes before trying again.")
            person = db.execute(
                """SELECT * FROM employees e WHERE login=? AND enabled AND NOT EXISTS (
                    SELECT 1 FROM enrollments WHERE employee=e.id)""",
                (login_name,),
            ).fetchone()
            candidate = password_hash(
                data.password, person["salt"] if person else bytes(16)
            )
            if not person or not secrets.compare_digest(candidate, person["verifier"]):
                db.execute("INSERT INTO failures VALUES(?,?)", (login_name, now()))
                return JSONResponse(
                    {"detail": "Check your login and passphrase."}, status_code=401
                )
            db.execute("DELETE FROM failures WHERE login=?", (login_name,))
            db.execute("DELETE FROM sessions WHERE digest=?", (digest(req),))
            token = secrets.token_urlsafe(32)
            db.execute(
                "INSERT INTO sessions VALUES(?,?,?)",
                (
                    hashlib.sha256(token.encode()).digest(),
                    person["id"],
                    now() + SESSION_AGE,
                ),
            )
        response.set_cookie(
            cookie,
            token,
            httponly=True,
            secure=secure,
            samesite="strict",
            max_age=SESSION_AGE,
        )
        return {"ok": True}

    @app.post("/api/logout")
    def logout(req: Request, response: Response):
        with connection(path, True) as db:
            db.execute("DELETE FROM sessions WHERE digest=?", (digest(req),))
        response.delete_cookie(cookie, secure=secure, httponly=True, samesite="strict")
        return {"ok": True}

    @app.get("/api/workspace")
    def workspace(req: Request):
        with connection(path) as db:
            me = user(db, req)
            people = rows(
                db, "SELECT id,name,login,enabled FROM employees ORDER BY name"
            )
            lines = rows(
                db,
                """SELECT l.*,CASE WHEN l.owner=? THEN 'owner' ELSE g.permission END AS role
                FROM lines l LEFT JOIN grants g ON l.id=g.line AND g.employee=?
                WHERE l.owner=? OR g.employee IS NOT NULL ORDER BY l.name""",
                me,
                me,
                me,
            )
            at = now()
            result = {
                "workday": day_start(at),
                "me": me,
                "admin": is_admin(db, me),
                "uploads": uploads,
                "people": people,
                "lines": lines,
                "chats": [],
                "activity": [],
                "updates": update_count(db, me),
            }
            for line in lines:
                lid = line["id"]
                line["grants"] = rows(
                    db, "SELECT employee,permission FROM grants WHERE line=?", lid
                )
                result["chats"].extend(
                    rows(
                        db,
                        f"""SELECT c.*,
                    coalesce(p.favorite,0) AS favorite,coalesce(p.pinned,0) AS pinned,
                    coalesce(p.archived,0) AS archived,
                    (SELECT count(*) FROM messages m WHERE m.chat=c.id AND m.author!=:me
                       AND m.rowid>coalesce(seen.rowid,0)) AS unread,
                    (SELECT count(*) FROM tasks WHERE chat=c.id AND done=0) AS open_tasks,
                    (SELECT count(*) FROM tasks WHERE chat=c.id AND done=0 AND assignee=:me) AS my_tasks,
                    (SELECT count(*) FROM tasks WHERE chat=c.id AND done=0 AND deadline<:at) AS overdue,
                    (SELECT count(*) FROM tasks WHERE chat=c.id AND done=0 AND deadline<:at AND assignee=:me) AS my_overdue,
                    (SELECT substr(body,1,100) FROM messages WHERE chat=c.id ORDER BY rowid DESC LIMIT 1) AS preview,
                    (SELECT recipient FROM transfers WHERE chat=c.id AND status='pending') AS pending,
                    (SELECT max(seq) FROM events WHERE chat=c.id) AS latest
                    FROM chats c {INBOX_JOIN} WHERE line=:line""",
                        params={"me": me, "at": at, "line": lid},
                    )
                )
                result["activity"].extend(
                    rows(
                        db,
                        """SELECT * FROM events WHERE line=?
                    ORDER BY seq DESC LIMIT 100""",
                        lid,
                    )
                )
            return result

    @app.post("/api/search")
    def search(req: Request, data: Search):
        # Keep work terms out of request URLs and apply membership before matching.
        with connection(path) as db:
            me = user(db, req)
            db.create_function(
                "fold", 1, lambda text: (text or "").casefold(), deterministic=True
            )
            hits = rows(
                db,
                f"""WITH visible AS (
                SELECT c.id FROM chats c JOIN lines l ON c.line=l.id {INBOX_JOIN}
                WHERE {VISIBLE} AND (:line IS NULL OR l.id=:line) AND ({INBOX_FILTERS[data.view]})
            ), candidates AS (
                SELECT 'message' kind,m.chat,m.id,coalesce(s.sender||' · ','')||m.body label,m.filename
                FROM messages m JOIN visible v ON m.chat=v.id LEFT JOIN message_sources s ON s.message=m.id
                UNION ALL SELECT 'task',t.chat,t.id,t.title,NULL FROM tasks t JOIN visible v ON t.chat=v.id
                UNION ALL SELECT 'group',b.chat,b.id,b.name,NULL FROM bundles b JOIN visible v ON b.chat=v.id
                UNION ALL SELECT 'handover',h.chat,h.id,h.note,NULL FROM transfers h JOIN visible v ON h.chat=v.id
            )
            SELECT kind,chat,id,substr(label,1,150) label,filename FROM candidates
            WHERE instr(fold(label),:query) OR instr(fold(filename),:query)
            ORDER BY kind,chat,id LIMIT 51""",
                params={"me": me, "line": data.line, "query": data.query.casefold()},
            )
            return {"items": hits[:50], "more": len(hits) > 50}

    @app.post("/api/lines")
    def create_line(req: Request, data: Line):
        with connection(path, True) as db:
            me, lid = user(db, req), uid()
            db.execute("INSERT INTO lines VALUES(?,?,?)", (lid, data.name, me))
            record(db, me, lid, "Created a private account workspace")
            return {"id": lid}

    @app.post("/api/lines/{lid}/access")
    def grant(req: Request, lid: Id, data: Grant):
        with connection(path, True) as db:
            me = user(db, req)
            access(db, me, lid, "owner")
            target = data.employee
            if target == me:
                raise HTTPException(400, "The owner keeps control of this account.")
            member = row(db, "SELECT name,enabled FROM employees WHERE id=?", target)
            if not member["enabled"] and data.permission != "none":
                raise HTTPException(409, "This employee is disabled.")
            db.execute("DELETE FROM grants WHERE line=? AND employee=?", (lid, target))
            if data.permission != "none":
                db.execute(
                    "INSERT INTO grants VALUES(?,?,?)", (lid, target, data.permission)
                )
            if data.permission != "draft":
                # Retain a version tombstone so an old browser can't restore removed text
                # if the employee later gets reply access again.
                db.execute(
                    """UPDATE reply_buffers SET body='',version=version+1
                    WHERE employee=? AND chat IN (SELECT id FROM chats WHERE line=?)""",
                    (target, lid),
                )
            if data.permission in ("none", "read"):
                return_work(db, lid, me, target)
            record(db, me, lid, f"Changed {member['name']} access to {data.permission}")
            audit_access(db, f"Set space access to {data.permission}", me, target, lid)
            return {"ok": True}

    @app.post("/api/lines/{lid}/chats")
    def new_chat(req: Request, lid: Id, data: Chat):
        with connection(path, True) as db:
            me, cid = user(db, req), uid()
            access(db, me, lid, "work")
            try:
                db.execute(
                    "INSERT INTO chats(id,line,name,phone,owner) VALUES(?,?,?,?,?)",
                    (cid, lid, data.name, data.phone, me),
                )
            except sqlite3.IntegrityError:
                raise HTTPException(
                    409, "This contact or group already has a chat on this account."
                ) from None
            record(db, me, lid, "Started a work chat", cid)
            return {"id": cid}

    @app.get("/api/chats/{cid}")
    def details(req: Request, cid: Id):

        with connection(path) as db:
            me = user(db, req)
            chat = conversation(db, me, cid, "read")
            chat["messages"] = rows(
                db,
                """SELECT m.id,m.author,m.body,m.kind,m.created,m.receipt,m.filename,m.mime,
                    s.sender,s.phone_time FROM messages m LEFT JOIN message_sources s ON s.message=m.id
                    WHERE m.chat=? ORDER BY m.rowid""",
                cid,
            )
            role = access(db, me, chat["line"])
            if role in ("owner", "draft"):
                chat["reply_buffer"] = draft_for(db, me, cid)
            for key in ("tasks", "bundles", "transfers"):
                chat[key] = rows(
                    db, f"SELECT * FROM {key} WHERE chat=? ORDER BY rowid DESC", cid
                )
                if key != "transfers":
                    for entry in chat[key]:
                        entry["refs"] = json.loads(entry["refs"])
            return chat

    @app.post("/api/chats/{cid}/imports")
    def import_selection(req: Request, cid: Id, data: Selection):
        with connection(path, True) as db:
            me = user(db, req)
            chat = conversation(db, me, cid, "work")
            return save_selection(db, me, chat, data, uploads)

    @app.post("/api/chats/{cid}/messages")
    def message(req: Request, cid: Id, data: Message):
        with connection(path, True) as db:
            me, mid = user(db, req), uid()
            chat = conversation(
                db, me, cid, "draft" if data.kind == "draft" else "work"
            )
            binary, mime = upload(data, uploads)
            old = db.execute(
                "SELECT * FROM messages WHERE author=? AND nonce=?", (me, data.nonce)
            ).fetchone()
            if old:
                if (
                    old["chat"],
                    old["body"],
                    old["kind"],
                    old["filename"],
                    old["content"],
                ) != (cid, data.body, data.kind, data.filename, binary):
                    raise HTTPException(409, "This request has already been used.")
                return {"id": old["id"]}
            if data.audience is not None:
                check_audience(db, chat["line"], data.audience)
            if data.buffer_version is not None:
                if data.kind != "draft":
                    raise HTTPException(422, "Only replies use a saved reply buffer.")
                draft = draft_for(db, me, cid)
                if draft["version"] != data.buffer_version:
                    raise HTTPException(409, "Your reply changed on another device.")
                save_draft(db, me, cid, "", data.buffer_version)
            db.execute(
                """INSERT INTO messages(id,chat,author,body,kind,created,filename,mime,content,nonce)
                VALUES(?,?,?,?,?,?,?,?,?,?)""",
                (
                    mid,
                    cid,
                    me,
                    data.body,
                    data.kind,
                    now(),
                    data.filename,
                    mime,
                    binary,
                    data.nonce,
                ),
            )
            action = {
                "shared": "Shared a work message",
                "note": "Added an internal note",
                "draft": "Prepared a reply",
            }
            record(db, me, chat["line"], action[data.kind], cid)
            if data.kind == "draft":
                owner = row(db, "SELECT owner FROM lines WHERE id=?", chat["line"])[
                    "owner"
                ]
                notify(db, owner, me, cid, "reply ready", mid)
            return {"id": mid}

    @app.get("/api/files/{mid}")
    def attachment(req: Request, mid: Id):
        with connection(path) as db:
            me = user(db, req)
            ref = row(
                db, "SELECT chat FROM messages WHERE id=? AND mime IS NOT NULL", mid
            )
            conversation(db, me, ref["chat"], "read")
            data = row(db, "SELECT content,mime FROM messages WHERE id=?", mid)
            mime = data["mime"]
            ext = mime.split("/")[1]
            action = "attachment" if mime == "application/pdf" else "inline"
            return Response(
                data["content"],
                media_type=mime,
                headers={
                    "Content-Disposition": f'{action}; filename="work-{mid}.{ext}"',
                    "Content-Security-Policy": "default-src 'none'; sandbox",
                },
            )

    @app.get("/api/files/{mid}/thumbnail")
    def attachment_thumbnail(req: Request, mid: Id):
        with connection(path) as db:
            me = user(db, req)
            ref = row(
                db,
                "SELECT chat,mime FROM messages WHERE id=? AND mime IS NOT NULL",
                mid,
            )
            conversation(db, me, ref["chat"], "read")
            if not ref["mime"].startswith("image/"):
                raise HTTPException(404, "No image preview is available.")
            data = row(db, "SELECT content FROM messages WHERE id=?", mid)
        preview = thumbnail(data["content"])
        if preview is None:
            raise HTTPException(404, "No image preview is available.")
        return Response(
            preview,
            media_type="image/png",
            headers={"Content-Security-Policy": "default-src 'none'; sandbox"},
        )

    @app.post("/api/chats/{cid}/groups")
    def group(req: Request, cid: Id, data: Bundle):
        with connection(path, True) as db:
            me, group_id = user(db, req), uid()
            chat = conversation(db, me, cid)
            if not data.refs:
                raise HTTPException(422, "Select messages first.")
            db.execute(
                "INSERT INTO bundles VALUES(?,?,?,?,?,?)",
                (group_id, cid, data.name, me, references(db, cid, data.refs), now()),
            )
            record(db, me, chat["line"], "Grouped messages", cid)
            return {"id": group_id}

    @app.post("/api/chats/{cid}/tasks")
    def create_task(req: Request, cid: Id, data: Task):
        with connection(path, True) as db:
            me, tid = user(db, req), uid()
            chat = conversation(db, me, cid)
            access(db, data.assignee, chat["line"], "work")
            db.execute(
                "INSERT INTO tasks(id,chat,title,assignee,deadline,refs) VALUES(?,?,?,?,?,?)",
                (
                    tid,
                    cid,
                    data.title,
                    data.assignee,
                    data.deadline,
                    references(db, cid, data.refs),
                ),
            )
            record(db, me, chat["line"], "Assigned a follow-up", cid)
            notify(db, data.assignee, me, cid, "task assigned", tid)
            return {"id": tid}

    @app.post("/api/tasks/query")
    def query_tasks(req: Request, data: TaskQuery):
        with connection(path) as db:
            return list_tasks(db, user(db, req), data, now())

    def editable_task(db, me, tid, version):
        task = row(db, "SELECT * FROM tasks WHERE id=?", tid)
        chat = conversation(db, me, task["chat"])
        if me != task["assignee"] and access(db, me, chat["line"]) != "owner":
            raise HTTPException(
                403, "Only the assignee or account owner can update this task."
            )
        if task["version"] != version:
            raise HTTPException(409, "The task changed. Review it again.")
        return task, chat

    @app.post("/api/tasks/{tid}/edit")
    def edit_task(req: Request, tid: Id, data: TaskEdit):
        with connection(path, True) as db:
            me = user(db, req)
            task, chat = editable_task(db, me, tid, data.version)
            if task["done"]:
                raise HTTPException(409, "Reopen the task before editing it.")
            access(db, data.assignee, chat["line"], "work")
            db.execute(
                """UPDATE tasks SET title=?,deadline=?,assignee=?,version=version+1
                        WHERE id=?""",
                (data.title, data.deadline, data.assignee, tid),
            )
            action = (
                "Reassigned a task"
                if data.assignee != task["assignee"]
                else "Edited a task"
            )
            record(db, me, chat["line"], action, chat["id"])
            if data.assignee != task["assignee"]:
                notify(db, data.assignee, me, chat["id"], "task assigned", tid)
            return {"ok": True}

    @app.post("/api/tasks/{tid}")
    def complete(req: Request, tid: Id, data: Completion):
        with connection(path, True) as db:
            me = user(db, req)
            task, chat = editable_task(db, me, tid, data.version)
            assignee = task["assignee"]
            if not data.done and assignee != me:
                # Reopen on the owner if the previous assignee has since lost work access.
                can_work = db.execute(
                    """SELECT 1 FROM grants WHERE line=? AND employee=?
                    AND permission IN ('work','draft')""",
                    (chat["line"], assignee),
                ).fetchone()
                if not can_work:
                    assignee = me
            result = db.execute(
                "UPDATE tasks SET done=?,assignee=?,version=version+1 WHERE id=? AND version=?",
                (data.done, assignee, tid, data.version),
            )
            if not result.rowcount:
                raise HTTPException(409, "The task changed. Review it again.")
            record(
                db,
                me,
                chat["line"],
                "Completed a task" if data.done else "Reopened a task",
                chat["id"],
            )
            return {"ok": True}

    @app.post("/api/chats/{cid}/transfers")
    def request_transfer(req: Request, cid: Id, data: Transfer):
        with connection(path, True) as db:
            me, xid = user(db, req), uid()
            chat = conversation(db, me, cid)
            if me != chat["owner"] or data.recipient == me:
                raise HTTPException(
                    403, "The current assignee must choose another employee."
                )
            access(db, data.recipient, chat["line"], "work")
            try:
                db.execute(
                    "INSERT INTO transfers(id,chat,sender,recipient,note) VALUES(?,?,?,?,?)",
                    (xid, cid, me, data.recipient, data.note),
                )
            except sqlite3.IntegrityError:
                raise HTTPException(409, "A handover is already pending.") from None
            record(db, me, chat["line"], "Requested handover", cid)
            notify(db, data.recipient, me, cid, "handover requested", xid)
            return {"id": xid}

    @app.post("/api/transfers/{xid}")
    def decide(req: Request, xid: Id, data: Decision):
        with connection(path, True) as db:
            me = user(db, req)
            ticket = row(db, "SELECT * FROM transfers WHERE id=?", xid)
            cid = ticket["chat"]
            chat = conversation(db, me, cid)
            required = (
                ticket["sender"] if data.outcome == "cancelled" else ticket["recipient"]
            )
            if me != required:
                raise HTTPException(403, "Only the named employee can do that.")
            if ticket["status"] != "pending" or ticket["sender"] != chat["owner"]:
                raise HTTPException(409, "This request is no longer pending.")
            if data.outcome == "accepted":
                db.execute(
                    "UPDATE chats SET owner=?,version=version+1 WHERE id=?", (me, cid)
                )
                db.execute(
                    "UPDATE tasks SET assignee=?,version=version+1 WHERE chat=? AND assignee=? AND done=0",
                    (me, cid, ticket["sender"]),
                )
            db.execute("UPDATE transfers SET status=? WHERE id=?", (data.outcome, xid))
            record(db, me, chat["line"], "Handover " + data.outcome, cid)
            close_request_update(db, xid)
            recipient = (
                ticket["recipient"] if data.outcome == "cancelled" else ticket["sender"]
            )
            notify(db, recipient, me, cid, "handover " + data.outcome, xid)
            return {"ok": True}

    @app.post("/api/drafts/{mid}/confirm")
    def confirm(req: Request, mid: Id, data: Confirmation):
        # A self-report, never a WhatsApp delivery receipt.
        with connection(path, True) as db:
            me = user(db, req)
            draft = row(
                db,
                "SELECT chat,receipt,author FROM messages WHERE id=? AND kind='draft'",
                mid,
            )
            chat = conversation(db, me, draft["chat"], "owner")
            if draft["receipt"] != data.previous or data.previous == data.result:
                raise HTTPException(409, "Review the latest reply status first.")
            db.execute("UPDATE messages SET receipt=? WHERE id=?", (data.result, mid))
            record(
                db, me, chat["line"], "Owner reported reply " + data.result, chat["id"]
            )
            if data.result == "failed":
                notify(db, draft["author"], me, chat["id"], "reply failed", mid)
            return {"ok": True}

    return app
