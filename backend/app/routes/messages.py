from fastapi import APIRouter, Depends, Header

from app.database import get_db
from app.schemas import MessageRequest
from app.services import message_service, session_service


router = APIRouter()


@router.post("/sessions/{session_id}/messages")
def send_message(
    session_id: str,
    body: MessageRequest,
    authorization: str | None = Header(default=None),
    conn=Depends(get_db),
):
    participant = session_service.authenticate(conn, authorization, session_id)
    return message_service.send_message(
        conn,
        participant,
        session_id,
        body.request_id,
        body.text,
    )


@router.get("/sessions/{session_id}/messages")
def poll_messages(
    session_id: str,
    authorization: str | None = Header(default=None),
    conn=Depends(get_db),
):
    participant = session_service.authenticate(conn, authorization, session_id)
    return message_service.get_messages(conn, participant, session_id)
