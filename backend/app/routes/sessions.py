from fastapi import APIRouter, Depends

from app.database import get_db
from app.schemas import CreateSessionRequest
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
