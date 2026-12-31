"""Per-employee inbox state and updates for the shared workspace."""

from typing import Annotated, Literal

from fastapi import HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from .store import connection, now

InboxView = Literal["all", "mine", "incoming", "unread", "favorites", "archived"]

# The same filter is used for conversation rows and matches inside conversations.
INBOX_FILTERS = {
    "all": "coalesce(p.archived,0)=0",
    "mine": """coalesce(p.archived,0)=0 AND (c.owner=:me OR EXISTS (
        SELECT 1 FROM tasks WHERE chat=c.id AND done=0 AND assignee=:me))""",
    "incoming": """EXISTS (
        SELECT 1 FROM transfers WHERE chat=c.id AND recipient=:me AND status='pending')""",
    "unread": """coalesce(p.archived,0)=0 AND EXISTS (
        SELECT 1 FROM messages m WHERE m.chat=c.id AND m.author!=:me
        AND m.rowid>coalesce(seen.rowid,0))""",
    "favorites": "coalesce(p.archived,0)=0 AND p.favorite=1",
    "archived": "p.archived=1",
}
VISIBLE = """(l.owner=:me OR EXISTS (
    SELECT 1 FROM grants g WHERE g.line=l.id AND g.employee=:me))"""
INBOX_JOIN = """
    LEFT JOIN inbox_preferences p ON p.chat=c.id AND p.employee=:me
    LEFT JOIN messages seen ON seen.id=p.seen
"""


DUE_FROM = f"""FROM tasks t JOIN chats c ON c.id=t.chat JOIN lines l ON l.id=c.line
    LEFT JOIN task_reminder_state r ON r.task=t.id AND r.employee=:me AND r.deadline=t.deadline
    WHERE t.assignee=:me AND NOT t.done AND t.deadline<=:at AND {VISIBLE}"""
ReminderId = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{32}/[0-9]{1,10}$")]


class DailyInput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Preference(DailyInput):
    setting: Literal["favorite", "pinned", "archived"]
    enabled: bool


class Seen(DailyInput):
    message: str = Field(pattern=r"^[0-9a-f]{32}$")


class Draft(DailyInput):
    body: str = Field(max_length=5000)
    version: int = Field(ge=0)


class UpdateState(DailyInput):
    id: Annotated[int, Field(gt=0)] | ReminderId | None = None
    action: Literal["read", "dismiss", "read-all"]

    @model_validator(mode="after")
    def target_matches_action(self):
        if (self.id is None) != (self.action == "read-all"):
            raise ValueError("Choose an update")
        return self


def notify(db, recipient, actor, chat, kind, target):
    if recipient != actor:
        db.execute(
            """INSERT INTO employee_updates(recipient,actor,chat,kind,target,created)
               VALUES(?,?,?,?,?,?)""",
            (recipient, actor, chat, kind, target, now()),
        )


def close_request_update(db, ticket):
    db.execute(
        "UPDATE employee_updates SET seen=1 WHERE kind='handover requested' AND target=?",
        (ticket,),
    )


def update_count(db, me):
    ordinary = db.execute(
        f"""SELECT count(*) FROM employee_updates u
            JOIN chats c ON c.id=u.chat JOIN lines l ON c.line=l.id
            WHERE u.recipient=:me AND NOT u.seen AND NOT u.dismissed AND {VISIBLE}""",
        {"me": me},
    ).fetchone()[0]
    due = db.execute(
        "SELECT count(*) "
        + DUE_FROM
        + " AND NOT coalesce(r.seen,0) AND NOT coalesce(r.dismissed,0)",
        {"me": me, "at": now()},
    ).fetchone()[0]
    return ordinary + due


def draft_for(db, employee, chat):
    stored = db.execute(
        "SELECT body,version FROM reply_buffers WHERE employee=? AND chat=?",
        (employee, chat),
    ).fetchone()
    return dict(stored) if stored else {"body": "", "version": 0}


def save_draft(db, employee, chat, body, version):
    stored = draft_for(db, employee, chat)
    if stored["version"] != version:
        # A retry after a lost response can acknowledge identical content.
        if stored["body"] == body:
            return stored
        raise HTTPException(409, "Your reply changed on another device.")
    if stored["body"] == body:
        return stored
    result = {"body": body, "version": version + 1}
    db.execute(
        """INSERT INTO reply_buffers(employee,chat,body,version) VALUES(?,?,?,?)
           ON CONFLICT(employee,chat) DO UPDATE SET body=excluded.body,version=excluded.version""",
        (employee, chat, body, result["version"]),
    )
    return result


def register_daily_routes(app, path, user, conversation):
    @app.post("/api/chats/{cid}/preferences")
    def preference(req: Request, cid: str, fields: Preference):
        with connection(path, True) as db:
            me = user(db, req)
            conversation(db, me, cid, "read")
            db.execute(
                "INSERT OR IGNORE INTO inbox_preferences(employee,chat) VALUES(?,?)",
                (me, cid),
            )
            db.execute(
                f"UPDATE inbox_preferences SET {fields.setting}=? WHERE employee=? AND chat=?",
                (fields.enabled, me, cid),
            )
            return {"ok": True}

    @app.post("/api/chats/{cid}/seen")
    def mark_seen(req: Request, cid: str, fields: Seen):
        with connection(path, True) as db:
            me = user(db, req)
            conversation(db, me, cid, "read")
            message = db.execute(
                "SELECT rowid FROM messages WHERE id=? AND chat=?",
                (fields.message, cid),
            ).fetchone()
            if message is None:
                raise HTTPException(404, "That message is unavailable.")
            db.execute(
                """INSERT INTO inbox_preferences(employee,chat,seen) VALUES(?,?,?)
                   ON CONFLICT(employee,chat) DO UPDATE SET seen=excluded.seen
                   WHERE coalesce((SELECT rowid FROM messages WHERE id=inbox_preferences.seen),0)<?""",
                (me, cid, fields.message, message[0]),
            )
            return {"ok": True}

    @app.post("/api/chats/{cid}/reply-buffer")
    def edit_reply_buffer(req: Request, cid: str, fields: Draft):
        with connection(path, True) as db:
            me = user(db, req)
            conversation(db, me, cid, "draft")
            return save_draft(db, me, cid, fields.body, fields.version)

    @app.get("/api/updates")
    def updates(req: Request):
        with connection(path) as db:
            me = user(db, req)
            records = db.execute(
                f"""WITH entries AS (
                    SELECT u.id,u.actor,u.chat,u.kind,u.target,u.created,u.seen,c.name,l.name AS account
                    FROM employee_updates u JOIN chats c ON c.id=u.chat JOIN lines l ON c.line=l.id
                    WHERE u.recipient=:me AND NOT u.dismissed AND {VISIBLE}
                    UNION ALL
                    SELECT t.id||'/'||t.deadline,NULL,t.chat,'task due',t.id,t.deadline,coalesce(r.seen,0),c.name,l.name
                    {DUE_FROM} AND NOT coalesce(r.dismissed,0)
                    ) SELECT * FROM entries ORDER BY seen,created DESC,id DESC LIMIT 100""",
                {"me": me, "at": now()},
            )
            return [dict(item) for item in records]

    @app.post("/api/updates/state")
    def state(req: Request, fields: UpdateState):
        with connection(path, True) as db:
            me = user(db, req)
            if fields.action == "read-all":
                db.execute(
                    f"""UPDATE employee_updates SET seen=1 WHERE NOT seen AND recipient=:me
                        AND chat IN (SELECT c.id FROM chats c JOIN lines l ON l.id=c.line WHERE {VISIBLE})""",
                    {"me": me},
                )
                db.execute(
                    f"""INSERT INTO task_reminder_state(task,employee,deadline,seen)
                    SELECT t.id,:me,t.deadline,1 {DUE_FROM} AND NOT coalesce(r.seen,0)
                    ON CONFLICT(task,employee,deadline) DO UPDATE SET seen=1""",
                    {"me": me, "at": now()},
                )
            elif isinstance(fields.id, str):
                task, deadline = fields.id.split("/")
                stored = db.execute(
                    "SELECT t.id " + DUE_FROM + " AND t.id=:task AND t.deadline=:due",
                    {"me": me, "at": now(), "task": task, "due": int(deadline)},
                ).fetchone()
                if stored is None:
                    raise HTTPException(
                        404, "That task reminder is no longer available."
                    )
                db.execute(
                    """INSERT INTO task_reminder_state(task,employee,deadline,seen,dismissed)
                       VALUES(?,?,?,1,?) ON CONFLICT(task,employee,deadline)
                       DO UPDATE SET seen=1,dismissed=max(dismissed,excluded.dismissed)""",
                    (task, me, int(deadline), fields.action == "dismiss"),
                )
            else:
                item = db.execute(
                    "SELECT chat FROM employee_updates WHERE id=? AND recipient=?",
                    (fields.id, me),
                ).fetchone()
                if item is None:
                    raise HTTPException(404, "That update is unavailable.")
                conversation(db, me, item["chat"], "read")
                db.execute(
                    """UPDATE employee_updates SET seen=1,dismissed=max(dismissed,?)
                       WHERE id=? AND recipient=?""",
                    (fields.action == "dismiss", fields.id, me),
                )
            return {"ok": True}

    @app.get("/api/handovers")
    def handovers(req: Request):
        with connection(path) as db:
            me = user(db, req)
            records = db.execute(
                f"""SELECT t.id,t.chat,t.sender,t.recipient,t.status,t.note,c.name,l.name AS account
                    FROM transfers t JOIN chats c ON c.id=t.chat JOIN lines l ON c.line=l.id
                    WHERE (t.sender=:me OR t.recipient=:me) AND {VISIBLE}
                    ORDER BY (t.status='pending') DESC,t.rowid DESC LIMIT 200""",
                {"me": me},
            )
            return [dict(item) for item in records]
