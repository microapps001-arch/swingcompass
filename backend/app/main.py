from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api.routes_analysis import router as analysis_router
from app.api.routes_coach import router as coach_router
from app.api.routes_sessions import router as sessions_router
from app.config import settings
from app.db.database import Base, engine

Base.metadata.create_all(bind=engine)

app = FastAPI(title="SwingCompass API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "capacitor://localhost",
        "http://localhost",
    ],
    allow_origin_regex=r"https://.*\.(up\.railway\.app|vercel\.app)",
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
    return {"status": "ok", "service": "swingcompass-api"}


# Serve compiled SwingCompass React SPA (Landing '/' & Mobile App '/app') in production
_DIST_CANDIDATES = [
    Path("/app/static_dist"),
    Path(__file__).resolve().parent.parent / "static_dist",
    Path(__file__).resolve().parent.parent.parent / "frontend" / "dist",
]
STATIC_DIST = next((p for p in _DIST_CANDIDATES if p.exists() and (p / "index.html").exists()), None)

if STATIC_DIST is not None:
    if (STATIC_DIST / "assets").exists():
        app.mount("/assets", StaticFiles(directory=str(STATIC_DIST / "assets")), name="spa-assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path.startswith("media/"):
            raise HTTPException(status_code=404, detail="Not found")
        candidate = (STATIC_DIST / full_path).resolve()
        if full_path and candidate.is_file() and STATIC_DIST.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(STATIC_DIST / "index.html")
