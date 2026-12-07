from pydantic import BaseModel, Field

class CreateSessionRequest(BaseModel):
    context_id: int = Field(gt=0)
    language_code: str = Field(min_length=2, max_length=10)