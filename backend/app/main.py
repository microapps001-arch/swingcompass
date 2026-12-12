from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routes_analysis import router as analysis_router
from app.api.routes_coach import router as coach_router
from app.api.routes_sessions import router as sessions_router
from app.config import settings
from app.db.database import Base, engine

Base.metadata.create_all(bind=engine)

app = FastAPI(title="GolfVision API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "capacitor://localhost",
        "http://localhost",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/media", StaticFiles(directory=str(settings.storage_path)), name="media")

app.include_router(analysis_router)
app.include_router(sessions_router)
app.include_router(coach_router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "golfvision-api"}
