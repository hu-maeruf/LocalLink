INSERT INTO messages (
    session_id,
    sender_participant_id,
    request_id,
    original_text,
    source_language,
    target_language
)
VALUES (?, ?, ?, ?, ?, ?);
