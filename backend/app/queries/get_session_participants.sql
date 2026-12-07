SELECT
    participants.id,
    participants.session_id,
    participants.preferred_language,
    participants.preferred_language AS language_code,
    languages.name AS language_name,
    participants.joined_at
FROM participants
JOIN languages ON languages.code = participants.preferred_language
WHERE participants.session_id = ?
ORDER BY participants.id;
