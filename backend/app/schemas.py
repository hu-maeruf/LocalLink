from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints


MessageText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=1000),
]

AIText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1),
]

class CreateSessionRequest(BaseModel):
    context_id: int = Field(gt=0)
    language_code: str = Field(min_length=2, max_length=10)


class JoinSessionRequest(BaseModel):
    language_code: str = Field(min_length=2, max_length=10)


class MessageRequest(BaseModel):
    request_id: UUID
    text: MessageText


class AIResult(BaseModel):
    translation: Annotated[AIText, StringConstraints(max_length=2000)]
    explanation: Annotated[AIText, StringConstraints(max_length=2000)]
    suggested_reply: Annotated[AIText, StringConstraints(max_length=500)]