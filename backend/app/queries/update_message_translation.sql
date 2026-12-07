UPDATE messages
SET
    translation = ?,
    explanation = ?,
    suggested_reply = ?,
    translation_status = ?
WHERE id = ?
  AND translation_status = 'pending';
