CREATE TABLE server (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE accounts (
    id TEXT PRIMARY KEY, address TEXT NOT NULL UNIQUE COLLATE NOCASE, display_name TEXT NOT NULL,
    role TEXT NOT NULL, password_hash TEXT NOT NULL, disabled INTEGER NOT NULL DEFAULT 0,
    settings TEXT NOT NULL, signature TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL);

CREATE TABLE sessions (
    id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE, csrf_token TEXT NOT NULL, created INTEGER NOT NULL,
    last_seen INTEGER NOT NULL, expires INTEGER NOT NULL, user_agent TEXT);

CREATE TABLE app_tokens (
    id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,
    name TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, scopes TEXT NOT NULL,
    created INTEGER NOT NULL, last_used INTEGER, revoked INTEGER);

CREATE TABLE audit (
    seq INTEGER PRIMARY KEY AUTOINCREMENT, time INTEGER NOT NULL, action TEXT NOT NULL,
    account_address TEXT, remote_address TEXT, detail TEXT);

-- One stored message, however many accounts have it. The .eml file is never changed.
CREATE TABLE messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, message_id TEXT NOT NULL, from_address TEXT NOT NULL,
    from_name TEXT, subject TEXT NOT NULL, date INTEGER NOT NULL, size INTEGER NOT NULL, file TEXT NOT NULL,
    text TEXT NOT NULL, snippet TEXT NOT NULL, has_html INTEGER NOT NULL, has_attachments INTEGER NOT NULL,
    app_name TEXT);

CREATE TABLE recipients (
    message INTEGER NOT NULL REFERENCES messages ON DELETE CASCADE, ord INTEGER NOT NULL,
    kind TEXT NOT NULL, address TEXT NOT NULL, name TEXT);
CREATE INDEX recipients_message ON recipients (message, ord);

-- The Message-IDs a message answers, for conversations.
CREATE TABLE message_refs (message INTEGER NOT NULL REFERENCES messages ON DELETE CASCADE, ref TEXT NOT NULL);
CREATE INDEX message_refs_ref ON message_refs (ref);
CREATE INDEX message_refs_message ON message_refs (message);
CREATE INDEX messages_message_id ON messages (message_id);

-- One per account that has a message. The API's message id is entries.id.
CREATE TABLE entries (
    num INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE,
    account_id TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,
    message INTEGER NOT NULL REFERENCES messages, conversation_id TEXT NOT NULL,
    received INTEGER NOT NULL, read INTEGER NOT NULL, inbox INTEGER NOT NULL, sent INTEGER NOT NULL,
    starred INTEGER NOT NULL DEFAULT 0, spam_at INTEGER, trashed_at INTEGER,
    UNIQUE (account_id, message));
CREATE INDEX entries_list ON entries (account_id, received DESC, num DESC);
CREATE INDEX entries_conversation ON entries (account_id, conversation_id);
CREATE INDEX entries_message ON entries (message);

CREATE TABLE labels (
    id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,
    name TEXT NOT NULL COLLATE NOCASE, colour TEXT, UNIQUE (account_id, name));

CREATE TABLE entry_labels (
    entry INTEGER NOT NULL REFERENCES entries ON DELETE CASCADE,
    label_id TEXT NOT NULL REFERENCES labels ON DELETE CASCADE, PRIMARY KEY (entry, label_id));
CREATE INDEX entry_labels_label ON entry_labels (label_id);

CREATE TABLE drafts (
    id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,
    revision INTEGER NOT NULL, content TEXT NOT NULL, conversation_id TEXT, submission_id TEXT,
    updated INTEGER NOT NULL);
CREATE INDEX drafts_account ON drafts (account_id, updated DESC);

-- Either an upload (account_id, file) or a part of a stored message (message, part).
CREATE TABLE attachments (
    id TEXT PRIMARY KEY, account_id TEXT REFERENCES accounts ON DELETE CASCADE,
    message INTEGER REFERENCES messages ON DELETE CASCADE, part INTEGER, name TEXT NOT NULL,
    content_type TEXT NOT NULL, size INTEGER NOT NULL, inline INTEGER NOT NULL, content_id TEXT,
    file TEXT, created INTEGER NOT NULL);
CREATE INDEX attachments_message ON attachments (message);
CREATE INDEX attachments_account ON attachments (account_id);

-- All sending goes through here, so that undo and restart work the same way for every source.
CREATE TABLE submissions (
    id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,
    state TEXT NOT NULL, send_after INTEGER NOT NULL, created INTEGER NOT NULL, file TEXT NOT NULL,
    envelope TEXT NOT NULL, content TEXT, draft_id TEXT, app_name TEXT, entry_id TEXT, error TEXT,
    idempotency_key TEXT, sender_copy INTEGER NOT NULL DEFAULT 1);
CREATE INDEX submissions_pending ON submissions (state, send_after);
CREATE UNIQUE INDEX submissions_key ON submissions (account_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

CREATE TABLE events (
    seq INTEGER PRIMARY KEY AUTOINCREMENT, account_id TEXT NOT NULL, type TEXT NOT NULL,
    payload TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX events_account ON events (account_id, seq);

CREATE VIRTUAL TABLE search USING fts5 (from_text, recipients, subject, body, tokenize = "unicode61 remove_diacritics 2");
