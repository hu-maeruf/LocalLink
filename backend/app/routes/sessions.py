from fastapi import APIRouter, Depends, Header

from app.database import get_db
from app.schemas import CreateSessionRequest, JoinSessionRequest
from app.services import session_service


router = APIRouter()


@router.get("/contexts")
def get_contexts(conn=Depends(get_db)):
    return session_service.list_contexts(conn)


@router.get("/languages")
def get_languages(conn=Depends(get_db)):
    return session_service.list_languages(conn)


@router.post("/sessions")
def create_session(body: CreateSessionRequest, conn=Depends(get_db)):
    return session_service.create_session(conn, body.context_id, body.language_code)


@router.post("/sessions/{session_id}/join")
def join_session(session_id: str, body: JoinSessionRequest, conn=Depends(get_db)):
    return session_service.join_session(conn, session_id, body.language_code)


@router.post("/sessions/{session_id}/end")
def end_session(
    session_id: str,
    authorization: str | None = Header(default=None),
    conn=Depends(get_db),
):
    session_service.authenticate(conn, authorization, session_id)
    return session_service.end_session(conn, session_id)
