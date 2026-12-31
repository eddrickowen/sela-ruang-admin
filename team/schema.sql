PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS employees (
    id TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
    salt BLOB NOT NULL, verifier BLOB NOT NULL, enabled INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS sessions (
    digest BLOB PRIMARY KEY, employee TEXT NOT NULL REFERENCES employees, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS failures (login TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS lines (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, owner TEXT NOT NULL REFERENCES employees
);
CREATE TABLE IF NOT EXISTS grants (
    line TEXT REFERENCES lines, employee TEXT REFERENCES employees,
    permission TEXT NOT NULL CHECK(permission IN ('read','work','draft')),
    PRIMARY KEY(line,employee)
);
CREATE TABLE IF NOT EXISTS chats (
    id TEXT PRIMARY KEY, line TEXT NOT NULL REFERENCES lines, name TEXT NOT NULL,
    phone TEXT, owner TEXT NOT NULL REFERENCES employees, version INTEGER NOT NULL DEFAULT 1,
    UNIQUE(line,phone)
);
CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY, chat TEXT NOT NULL REFERENCES chats, author TEXT NOT NULL REFERENCES employees,
    body TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('shared','note','draft')),
    created INTEGER NOT NULL, receipt TEXT, filename TEXT, mime TEXT, content BLOB,
    nonce TEXT NOT NULL, UNIQUE(author,nonce)
);
CREATE TABLE IF NOT EXISTS bundles (
    id TEXT PRIMARY KEY, chat TEXT NOT NULL REFERENCES chats, name TEXT NOT NULL,
    author TEXT NOT NULL REFERENCES employees, refs TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY, chat TEXT NOT NULL REFERENCES chats, title TEXT NOT NULL, assignee TEXT NOT NULL REFERENCES employees,
    deadline INTEGER NOT NULL, refs TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS transfers (
    id TEXT PRIMARY KEY, chat TEXT NOT NULL REFERENCES chats, sender TEXT NOT NULL REFERENCES employees,
    recipient TEXT NOT NULL REFERENCES employees, note TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending'
);
CREATE UNIQUE INDEX IF NOT EXISTS one_pending ON transfers(chat) WHERE status='pending';
CREATE TABLE IF NOT EXISTS events (
    seq INTEGER PRIMARY KEY, line TEXT NOT NULL REFERENCES lines, chat TEXT REFERENCES chats,
    actor TEXT NOT NULL REFERENCES employees, action TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS message_chat ON messages(chat,created);
CREATE INDEX IF NOT EXISTS event_line ON events(line,seq);
CREATE INDEX IF NOT EXISTS task_chat ON tasks(chat,done,assignee);
CREATE INDEX IF NOT EXISTS event_chat ON events(chat,seq);
CREATE INDEX IF NOT EXISTS bundle_chat ON bundles(chat);
CREATE INDEX IF NOT EXISTS transfer_chat ON transfers(chat);

-- A contact has a phone. A group has no individual recipient.
CREATE UNIQUE INDEX IF NOT EXISTS group_name ON chats(line,lower(name)) WHERE phone IS NULL;
CREATE TABLE IF NOT EXISTS message_sources (
    message TEXT PRIMARY KEY REFERENCES messages,
    chat TEXT NOT NULL REFERENCES chats,
    sender TEXT NOT NULL,
    phone_time TEXT NOT NULL,
    fingerprint BLOB NOT NULL,
    UNIQUE(chat,fingerprint)
);

CREATE INDEX IF NOT EXISTS task_owner_due ON tasks(assignee,done,deadline,id);
CREATE INDEX IF NOT EXISTS task_due ON tasks(done,deadline,id);
CREATE INDEX IF NOT EXISTS task_chat_due ON tasks(chat,done,deadline,assignee);

CREATE TABLE IF NOT EXISTS administrators (
    employee TEXT PRIMARY KEY REFERENCES employees
);
CREATE TABLE IF NOT EXISTS enrollments (
    employee TEXT PRIMARY KEY REFERENCES employees,
    purpose TEXT NOT NULL CHECK(purpose IN ('invite','reset')),
    digest BLOB UNIQUE,
    expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS access_events (
    seq INTEGER PRIMARY KEY,
    actor TEXT REFERENCES employees,
    employee TEXT NOT NULL REFERENCES employees,
    line TEXT REFERENCES lines,
    action TEXT NOT NULL,
    created INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS inbox_preferences (
    employee TEXT NOT NULL REFERENCES employees,
    chat TEXT NOT NULL REFERENCES chats,
    seen TEXT REFERENCES messages,
    favorite INTEGER NOT NULL DEFAULT 0,
    pinned INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(employee,chat)
);
CREATE TABLE IF NOT EXISTS reply_buffers (
    employee TEXT NOT NULL REFERENCES employees,
    chat TEXT NOT NULL REFERENCES chats,
    body TEXT NOT NULL,
    version INTEGER NOT NULL,
    PRIMARY KEY(employee,chat)
);
CREATE TABLE IF NOT EXISTS employee_updates (
    id INTEGER PRIMARY KEY,
    recipient TEXT NOT NULL REFERENCES employees,
    actor TEXT NOT NULL REFERENCES employees,
    chat TEXT NOT NULL REFERENCES chats,
    kind TEXT NOT NULL,
    target TEXT NOT NULL,
    created INTEGER NOT NULL,
    seen INTEGER NOT NULL DEFAULT 0,
    dismissed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS updates_recipient ON employee_updates(recipient,dismissed,seen,id);

CREATE TABLE IF NOT EXISTS evidence_collections (
    id TEXT PRIMARY KEY,
    employee TEXT NOT NULL REFERENCES employees,
    name TEXT NOT NULL COLLATE NOCASE,
    version INTEGER NOT NULL DEFAULT 1,
    rule_line TEXT REFERENCES lines,
    rule_kind TEXT NOT NULL CHECK(rule_kind IN ('all','images','documents')),
    rule_term TEXT NOT NULL,
    UNIQUE(employee,name)
);
CREATE TABLE IF NOT EXISTS evidence_items (
    collection TEXT NOT NULL REFERENCES evidence_collections ON DELETE CASCADE,
    message TEXT NOT NULL REFERENCES messages ON DELETE CASCADE,
    saved_at INTEGER NOT NULL,
    PRIMARY KEY(collection,message)
);
CREATE INDEX IF NOT EXISTS evidence_message ON evidence_items(message);
CREATE INDEX IF NOT EXISTS attachments_chat ON messages(chat,created) WHERE mime IS NOT NULL;

CREATE TABLE IF NOT EXISTS task_reminder_state (
    task TEXT NOT NULL REFERENCES tasks ON DELETE CASCADE,
    employee TEXT NOT NULL REFERENCES employees,
    deadline INTEGER NOT NULL,
    seen INTEGER NOT NULL DEFAULT 0,
    dismissed INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(task,employee,deadline)
);
