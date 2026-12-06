from fastapi import FastAPI

app = FastAPI()

@app.get("/health")
def health_check():
  return {"status": "ok", "message": "LocalLink backend is running!"}