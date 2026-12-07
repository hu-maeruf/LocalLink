SELECT
    sessions.id,
    sessions.context_id,
    sessions.created_at,
    sessions.status,
    contexts.name AS context_name,
    contexts.instructions AS context_instructions
FROM sessions
JOIN contexts ON contexts.id = sessions.context_id
WHERE sessions.id = ?;
