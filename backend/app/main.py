from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv(Path(r"C:\Users\hp\Documents\Full Stack\link\New Folder\.env"))

from app.database import init_db
from app.routes.messages import router as messages_router
from app.routes.sessions import router as sessions_router


@asynccontextmanager
async def lifespan(app: FastAPI):
  init_db()
  yield


app = FastAPI(lifespan=lifespan)

app.add_middleware(
  CORSMiddleware,
  allow_origins=[
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ],
  allow_credentials=False,
  allow_methods=["*"],
  allow_headers=["*"],
)

@app.get("/api/health")
def health_check():
  return {"status": "ok"}


app.include_router(sessions_router, prefix="/api")
app.include_router(messages_router, prefix="/api")