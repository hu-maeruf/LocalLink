import hashlib
import secrets

from fastapi import HTTPException

from app.database import load_sql, write_transaction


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

    with write_transaction(conn):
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
    return {
        "session_id": session_id,
        "participant_token": participant_token,
    }


def _language_exists(conn, language_code: str) -> bool:
    return any(
        row["code"] == language_code
        for row in conn.execute(load_sql("list_languages.sql")).fetchall()
    )


def join_session(conn, session_id: str, language_code: str):
    if not _language_exists(conn, language_code):
        raise HTTPException(status_code=404, detail="Unknown language")

    participant_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(participant_token.encode("utf-8")).hexdigest()

    with write_transaction(conn):
        session = conn.execute(
            load_sql("get_session.sql"), (session_id,)
        ).fetchone()
        if session is None:
            raise HTTPException(status_code=404, detail="Unknown session")
        if session["status"] != "active":
            raise HTTPException(status_code=403, detail="Session is closed")

        participant_count = conn.execute(
            load_sql("count_participants.sql"), (session_id,)
        ).fetchone()["participant_count"]
        if participant_count >= 2:
            raise HTTPException(status_code=409, detail="Session already has two participants")

        conn.execute(
            load_sql("create_participant.sql"),
            (token_hash, session_id, language_code),
        )

    return {"session_id": session_id, "participant_token": participant_token}


def authenticate(conn, authorization: str | None, session_id: str):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid participant token")

    token = authorization[len("Bearer "):].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Missing or invalid participant token")
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    participant = conn.execute(
        load_sql("get_participant_by_token.sql"), (token_hash,)
    ).fetchone()
    if participant is None:
        raise HTTPException(status_code=401, detail="Missing or invalid participant token")
    if participant["session_id"] != session_id:
        raise HTTPException(status_code=403, detail="Token does not belong to this session")
    return participant


def end_session(conn, session_id: str):
    with write_transaction(conn):
        conn.execute(load_sql("end_session.sql"), (session_id,))
    return {"status": "closed"}
