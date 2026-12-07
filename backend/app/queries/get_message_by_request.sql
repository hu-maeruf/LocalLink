SELECT
    id,
    session_id,
    sender_participant_id,
    request_id,
    original_text,
    source_language,
    target_language,
    translation,
    explanation,
    suggested_reply,
    translation_status,
    created_at
FROM messages
WHERE sender_participant_id = ?
  AND request_id = ?;
