import hashlib
import secrets

from fastapi import HTTPException

from app.database import load_sql


def list_contexts(conn):
    rows = conn.execute(load_sql("list_contexts.sql")).fetchall()
    return [dict(row) for row in rows]


def list_languages(conn):
    rows = conn.execute(load_sql("list_languages.sql")).fetchall()
    return [dict(row) for row in rows]


def create_session(conn, context_id: int, language_code: str):
    session_id = secrets.token_urlsafe(16)
    participant_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(participant_token.encode("utf-8")).hexdigest()

    try:
        conn.execute("BEGIN IMMEDIATE")
        context = conn.execute(
            load_sql("list_contexts.sql")
        ).fetchall()
        if not any(row["id"] == context_id for row in context):
            raise HTTPException(status_code=404, detail="Unknown or inactive context")

        languages = conn.execute(load_sql("list_languages.sql")).fetchall()
        if not any(row["code"] == language_code for row in languages):
            raise HTTPException(status_code=404, detail="Unknown language")

        conn.execute(
            load_sql("create_session.sql"),
            (session_id, context_id),
        )
        conn.execute(
            load_sql("create_participant.sql"),
            (token_hash, session_id, language_code),
        )
        conn.execute("COMMIT")
    except Exception:
        if conn.in_transaction:
            conn.execute("ROLLBACK")
        raise

    return {
        "session_id": session_id,
        "participant_token": participant_token,
    }
