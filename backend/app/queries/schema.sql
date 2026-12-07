CREATE TABLE IF NOT EXISTS contexts (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    instructions TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1
        CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS languages (
    code TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY NOT NULL,
    context_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'closed')),
    FOREIGN KEY (context_id) REFERENCES contexts(id)
);

CREATE TABLE IF NOT EXISTS participants (
    id INTEGER PRIMARY KEY,
    participant_token_hash TEXT NOT NULL UNIQUE,
    session_id TEXT NOT NULL,
    preferred_language TEXT NOT NULL,
    joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES sessions(id),
    FOREIGN KEY (preferred_language) REFERENCES languages(code),
    UNIQUE (session_id, id)
);

CREATE TRIGGER IF NOT EXISTS enforce_two_participants_per_session
BEFORE INSERT ON participants
WHEN (
    SELECT COUNT(*)
    FROM participants
    WHERE session_id = NEW.session_id
) >= 2
BEGIN
    SELECT RAISE(ABORT, 'session is full');
END;

CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    sender_participant_id INTEGER NOT NULL,
    request_id TEXT NOT NULL CHECK (length(trim(request_id)) > 0),
    original_text TEXT NOT NULL,
    source_language TEXT NOT NULL,
    target_language TEXT NOT NULL,
    translation TEXT,
    explanation TEXT,
    suggested_reply TEXT,
    translation_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (translation_status IN ('pending', 'completed', 'failed')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id, sender_participant_id)
        REFERENCES participants (session_id, id),
    FOREIGN KEY (source_language) REFERENCES languages(code),
    FOREIGN KEY (target_language) REFERENCES languages(code),
    UNIQUE (sender_participant_id, request_id)
);

CREATE INDEX IF NOT EXISTS idx_messages_session_id
    ON messages (session_id, id);

CREATE INDEX IF NOT EXISTS idx_messages_session_created
    ON messages (session_id, created_at, id);