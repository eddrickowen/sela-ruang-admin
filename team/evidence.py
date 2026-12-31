"""Browse shared evidence and organize it with personal collections."""

import json
import sqlite3
from datetime import date
from typing import Annotated, Literal

from fastapi import HTTPException, Request
from pydantic import Field, StringConstraints, field_validator, model_validator

from .daily_work import VISIBLE, DailyInput
from .store import connection, now, uid

Id = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{32}$")]
Kind = Literal["all", "images", "documents", "messages"]
RuleKind = Literal["all", "images", "documents"]
PAGE_SIZE = 24
MEDIA_FILTER = {
    "all": "1",
    "images": "m.mime IN ('image/png','image/jpeg','image/webp')",
    "documents": "m.mime='application/pdf'",
    "messages": "m.mime IS NULL",
}


class EvidenceQuery(DailyInput):
    collection: Id | None = None
    line: Id | None = None
    day: str | None = Field(default=None, pattern=r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$")
    kind: Kind = "all"
    term: str = Field(default="", max_length=100)
    page: int = Field(default=1, ge=1, le=1000000)

    @field_validator("day")
    @classmethod
    def valid_day(cls, value):
        if value:
            date.fromisoformat(value)
        return value


class CollectionFields(DailyInput):
    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
    ]
    rule_line: Id | None = None
    rule_kind: RuleKind = "all"
    rule_term: Annotated[
        str, StringConstraints(strip_whitespace=True, max_length=100)
    ] = ""

    @model_validator(mode="after")
    def rule_requires_account(self):
        if not self.rule_line and (self.rule_kind != "all" or self.rule_term):
            raise ValueError("Choose an account for the automatic rule")
        return self


class CollectionEdit(CollectionFields):
    version: int = Field(ge=1)


class CollectionDelete(DailyInput):
    version: int = Field(ge=1)


class SaveItems(DailyInput):
    collection: Id | None = None
    name: (
        Annotated[
            str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
        ]
        | None
    ) = None
    messages: list[Id] = Field(min_length=1, max_length=60)

    @model_validator(mode="after")
    def choose_collection_or_name(self):
        if (self.collection is None) == (self.name is None):
            raise ValueError("Choose a collection or enter a new name")
        return self


class RemoveItem(DailyInput):
    message: Id


def personal_collection(db, me, cid):
    entry = db.execute(
        "SELECT * FROM evidence_collections WHERE id=? AND employee=?", (cid, me)
    ).fetchone()
    if entry is None:
        raise HTTPException(404, "That collection is unavailable.")
    return entry


def new_collection(db, me, fields):
    cid = uid()
    try:
        db.execute(
            """INSERT INTO evidence_collections(id,employee,name,rule_line,rule_kind,rule_term)
               VALUES(?,?,?,?,?,?)""",
            (
                cid,
                me,
                fields.name,
                fields.rule_line,
                fields.rule_kind,
                fields.rule_term,
            ),
        )
    except sqlite3.IntegrityError:
        raise HTTPException(409, "A collection already uses this name.") from None
    return cid


def list_evidence(db, me, filters):
    entry = (
        personal_collection(db, me, filters.collection) if filters.collection else None
    )
    db.create_function(
        "fold", 1, lambda value: (value or "").casefold(), deterministic=True
    )
    match = """instr(fold(m.body),{term}) OR instr(fold(m.filename),{term})
               OR instr(fold(s.sender),{term})"""
    joined = f"""FROM messages m JOIN chats c ON c.id=m.chat JOIN lines l ON l.id=c.line
                 LEFT JOIN message_sources s ON s.message=m.id
                 WHERE {VISIBLE} AND (:line IS NULL OR c.line=:line)
                 AND (:day IS NULL OR date(m.created,'unixepoch','+7 hours')=:day)
                 AND ({MEDIA_FILTER[filters.kind]})"""
    arguments = {
        "me": me,
        "line": filters.line,
        "day": filters.day,
        "term": filters.term.strip().casefold(),
        "cid": filters.collection,
    }
    if arguments["term"]:
        joined += (
            " AND ("
            + match.format(term=":term")
            + " OR instr(fold(c.name),:term) OR instr(fold(l.name),:term))"
        )

    manual = rule = "0"
    if entry is not None:
        manual = "EXISTS(SELECT 1 FROM evidence_items e WHERE e.collection=:cid AND e.message=m.id)"
        if entry["rule_line"]:
            arguments.update(
                rule_line=entry["rule_line"], rule_term=entry["rule_term"].casefold()
            )
            rule = f"(c.line=:rule_line AND ({MEDIA_FILTER[entry['rule_kind']]}) AND ({match.format(term=':rule_term')}))"
        joined += f" AND ({manual} OR {rule})"

    total = db.execute("SELECT count(*) " + joined, arguments).fetchone()[0]
    pages = max(1, (total + PAGE_SIZE - 1) // PAGE_SIZE)
    page = min(filters.page, pages)
    arguments.update(limit=PAGE_SIZE, offset=(page - 1) * PAGE_SIZE)
    matches = db.execute(
        f"""SELECT m.id,m.chat,c.line,c.name,l.name AS account,m.kind,m.created,m.mime,m.filename,
                   substr(m.body,1,340) AS excerpt,s.sender,date(m.created,'unixepoch','+7 hours') AS day,
                   {manual} AS saved,{rule} AS matched
            {joined} ORDER BY m.created DESC,m.rowid DESC LIMIT :limit OFFSET :offset""",
        arguments,
    )
    return {
        "items": [dict(m) for m in matches],
        "page": page,
        "pages": pages,
        "total": total,
    }


def register_evidence_routes(app, path, user, access):
    @app.post("/api/evidence/query")
    def evidence_query(req: Request, filters: EvidenceQuery):
        with connection(path) as db:
            return list_evidence(db, user(db, req), filters)

    @app.get("/api/collections")
    def collections(req: Request):
        with connection(path) as db:
            me = user(db, req)
            cursor = db.execute(
                """SELECT id,name,version,rule_line,rule_kind,rule_term FROM evidence_collections
                   WHERE employee=? ORDER BY name COLLATE NOCASE,id""",
                (me,),
            )
            return [dict(collection) for collection in cursor]

    @app.post("/api/collections")
    def create_collection(req: Request, fields: CollectionFields):
        with connection(path, True) as db:
            me = user(db, req)
            if fields.rule_line:
                access(db, me, fields.rule_line)
            return {"id": new_collection(db, me, fields)}

    @app.post("/api/collections/{cid}/edit")
    def edit_collection(req: Request, cid: Id, fields: CollectionEdit):
        with connection(path, True) as db:
            me = user(db, req)
            entry = personal_collection(db, me, cid)
            if fields.version != entry["version"]:
                raise HTTPException(
                    409, "This collection changed. Reopen it and try again."
                )
            if fields.rule_line:
                access(db, me, fields.rule_line)
            try:
                db.execute(
                    """UPDATE evidence_collections
                       SET name=?,rule_line=?,rule_kind=?,rule_term=?,version=version+1 WHERE id=?""",
                    (
                        fields.name,
                        fields.rule_line,
                        fields.rule_kind,
                        fields.rule_term,
                        cid,
                    ),
                )
            except sqlite3.IntegrityError:
                raise HTTPException(
                    409, "A collection already uses this name."
                ) from None
            return {"ok": True}

    @app.post("/api/collections/{cid}/delete")
    def delete_collection(req: Request, cid: Id, fields: CollectionDelete):
        with connection(path, True) as db:
            me = user(db, req)
            entry = personal_collection(db, me, cid)
            if fields.version != entry["version"]:
                raise HTTPException(
                    409, "This collection changed. Reopen it and try again."
                )
            db.execute("DELETE FROM evidence_collections WHERE id=?", (cid,))
            return {"ok": True}

    @app.post("/api/evidence/save")
    def save_items(req: Request, fields: SaveItems):
        with connection(path, True) as db:
            me = user(db, req)
            cid = fields.collection
            name = personal_collection(db, me, cid)["name"] if cid else fields.name
            messages = set(fields.messages)
            visible = db.execute(
                f"""SELECT m.id FROM messages m JOIN chats c ON c.id=m.chat
                    JOIN lines l ON l.id=c.line WHERE {VISIBLE}
                    AND m.id IN (SELECT value FROM json_each(:messages))""",
                {"me": me, "messages": json.dumps(sorted(messages))},
            )
            if {m["id"] for m in visible} != messages:
                raise HTTPException(404, "One or more messages are unavailable.")
            if cid is None:
                cid = new_collection(db, me, CollectionFields(name=name))
            changes = db.executemany(
                "INSERT OR IGNORE INTO evidence_items(collection,message,saved_at) VALUES(?,?,?)",
                ((cid, mid, now()) for mid in messages),
            )
            return {"id": cid, "name": name, "added": changes.rowcount}

    @app.post("/api/collections/{cid}/remove")
    def remove_item(req: Request, cid: Id, fields: RemoveItem):
        with connection(path, True) as db:
            personal_collection(db, user(db, req), cid)
            db.execute(
                "DELETE FROM evidence_items WHERE collection=? AND message=?",
                (cid, fields.message),
            )
            return {"ok": True}
