"""One employee's task list across the account spaces they can currently see."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

PAGE_SIZE = 30
DAY = 86400
WIB = 7 * 3600


def day_start(at):
    # Jakarta has a fixed UTC+7 offset, independent of device and server time zones.
    return ((at + WIB) // DAY) * DAY - WIB


class TaskQuery(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    line: str | None = Field(default=None, pattern="^[0-9a-f]{32}$")
    mine: bool = True
    view: Literal["open", "overdue", "today", "done"] = "open"
    query: str = Field(default="", max_length=100)
    page: int = Field(default=1, ge=1, le=1000000)


def list_tasks(db, me, filters, at):
    """The count and the page share the same permission check and database snapshot."""
    start = day_start(at)
    values = {
        "me": me,
        "line": filters.line,
        "at": at,
        "start": start,
        "end": start + DAY,
        "term": filters.query.strip().casefold(),
    }
    where = """
        FROM tasks t
        JOIN chats c ON c.id=t.chat
        JOIN lines l ON l.id=c.line
        JOIN employees e ON e.id=t.assignee
        WHERE (l.owner=:me OR EXISTS (
            SELECT 1 FROM grants g WHERE g.employee=:me AND g.line=l.id))
          AND (:line IS NULL OR l.id=:line)"""
    if filters.mine:
        where += " AND t.assignee=:me"
    where += {
        "open": " AND t.done=0",
        "today": " AND t.done=0 AND t.deadline>=:start AND t.deadline<:end",
        "overdue": " AND t.done=0 AND t.deadline<:at",
        "done": " AND t.done=1",
    }[filters.view]
    if values["term"]:
        db.create_function(
            "fold", 1, lambda x: (x or "").casefold(), deterministic=True
        )
        where += """ AND (
            instr(fold(t.title),:term) OR instr(fold(c.name),:term)
            OR instr(fold(e.name),:term) OR instr(fold(l.name),:term)
            OR EXISTS (SELECT 1 FROM json_each(t.refs) r
                JOIN messages m ON m.id=r.value AND m.chat=t.chat
                WHERE instr(fold(m.filename),:term) OR instr(fold(m.body),:term)))"""
    total = db.execute("SELECT count(*) " + where, values).fetchone()[0]
    pages = max(1, (total + PAGE_SIZE - 1) // PAGE_SIZE)
    page = min(filters.page, pages)
    values.update(limit=PAGE_SIZE, offset=PAGE_SIZE * (page - 1))
    order = "DESC" if filters.view == "done" else "ASC"
    result = db.execute(
        """SELECT t.id,t.title,t.chat,t.assignee,t.deadline,t.done,c.line,
                             c.name AS contact,l.name AS account,e.name AS employee,
                             json_array_length(t.refs) AS sources,
                             t.done=0 AND t.deadline<:at AS overdue """
        + where
        + f" ORDER BY t.deadline {order},t.id LIMIT :limit OFFSET :offset",
        values,
    )
    return {
        "items": [dict(item) for item in result],
        "page": page,
        "pages": pages,
        "total": total,
    }
