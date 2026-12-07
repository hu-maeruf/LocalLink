WITH requester AS (
    SELECT ? AS session_id, ? AS participant_id
)
SELECT
    messages.id,
    messages.sender_participant_id,
    CASE
        WHEN messages.sender_participant_id = requester.participant_id THEN 1
        ELSE 0
    END AS is_mine,
    messages.original_text,
    messages.source_language,
    messages.target_language,
    messages.translation,
    CASE
        WHEN messages.sender_participant_id = requester.participant_id THEN NULL
        ELSE messages.explanation
    END AS explanation,
    CASE
        WHEN messages.sender_participant_id = requester.participant_id THEN NULL
        ELSE messages.suggested_reply
    END AS suggested_reply,
    messages.translation_status,
    messages.created_at
FROM messages
CROSS JOIN requester
WHERE messages.session_id = requester.session_id
ORDER BY messages.id;
