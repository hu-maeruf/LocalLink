import logging
from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException

from app.database import load_sql, write_transaction
from app.services import translation_service


logger = logging.getLogger(__name__)


def _serialize_utc_timestamp(value: str) -> str:
    if value.endswith("Z"):
        value = f"{value[:-1]}+00:00"
    timestamp = datetime.fromisoformat(value)
    if timestamp.tzinfo is None:
        # SQLite CURRENT_TIMESTAMP stores UTC without an explicit timezone.
        timestamp = timestamp.replace(tzinfo=timezone.utc)
    return timestamp.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def _serialize_message(row, caller_id: int):
    is_mine = row["sender_participant_id"] == caller_id
    return {
        "id": row["id"],
        "is_mine": is_mine,
        "original_text": row["original_text"],
        "source_language": row["source_language"],
        "target_language": row["target_language"],
        "translation": row["translation"],
        "explanation": None if is_mine else row["explanation"],
        "suggested_reply": None if is_mine else row["suggested_reply"],
        "translation_status": row["translation_status"],
        "created_at": _serialize_utc_timestamp(row["created_at"]),
    }


def send_message(conn, participant, session_id: str, request_id: UUID, text: str):
    request_id_str = str(request_id)
    message_id = None

    with write_transaction(conn):
        session = conn.execute(
            load_sql("get_session.sql"), (session_id,)
        ).fetchone()
        if session is None or session["status"] != "active":
            raise HTTPException(status_code=403, detail="Session is closed")

        participants = conn.execute(
            load_sql("get_session_participants.sql"), (session_id,)
        ).fetchall()
        if len(participants) < 2:
            raise HTTPException(
                status_code=409,
                detail="The other participant has not joined yet",
            )

        existing = conn.execute(
            load_sql("get_message_by_request.sql"),
            (participant["id"], request_id_str),
        ).fetchone()
        if existing is not None:
            return _serialize_message(existing, participant["id"])

        other = next(row for row in participants if row["id"] != participant["id"])
        message_id = conn.execute(
            load_sql("create_message.sql"),
            (
                session_id,
                participant["id"],
                request_id_str,
                text,
                participant["language_code"],
                other["language_code"],
            ),
        ).lastrowid

    all_languages = {
        row["code"]: row["name"]
        for row in conn.execute(load_sql("list_languages.sql")).fetchall()
    }
    history_rows = conn.execute(
        load_sql("get_messages.sql"),
        (session_id, participant["id"]),
    ).fetchall()
    history = [
        {"language": row["source_language"], "text": row["original_text"]}
        for row in history_rows
        if row["id"] < message_id
    ][-15:]

    try:
        result = translation_service.translate(
            {"name": session["context_name"], "instructions": session["context_instructions"]},
            (participant["language_code"], all_languages[participant["language_code"]]),
            (other["language_code"], all_languages[other["language_code"]]),
            history,
            text,
        )
        values = (
            result.translation,
            result.explanation,
            result.suggested_reply,
            "completed",
        )
    except translation_service.TranslationError as exc:
        logger.error(
            "Translation failed for message %s: %s",
            message_id,
            exc,
        )
        values = (None, None, None, "failed")

    with write_transaction(conn):
        conn.execute(
            load_sql("update_message_translation.sql"),
            (*values, message_id),
        )

    row = conn.execute(
        load_sql("get_message_by_request.sql"),
        (participant["id"], request_id_str),
    ).fetchone()
    return _serialize_message(row, participant["id"])


def get_messages(conn, participant, session_id: str):
    session = conn.execute(
        load_sql("get_session.sql"), (session_id,)
    ).fetchone()
    if session is None:
        raise HTTPException(status_code=404, detail="Unknown session")

    participants = conn.execute(
        load_sql("get_session_participants.sql"), (session_id,)
    ).fetchall()
    messages = conn.execute(
        load_sql("get_messages.sql"),
        (session_id, participant["id"]),
    ).fetchall()

    return {
        "session": {
            "status": session["status"],
            "participant_count": len(participants),
            "my_language": participant["language_code"],
        },
        "messages": [_serialize_message(row, participant["id"]) for row in messages],
    }
