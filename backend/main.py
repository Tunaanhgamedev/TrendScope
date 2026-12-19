"""TrendScope unified FastAPI server (REST API + built React SPA host on http://127.0.0.1:8000)."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select

from backend.api.routes_dashboard import router as dashboard_router
from backend.api.routes_niches import router as niches_router
from backend.api.routes_phase2 import router as phase2_router
from backend.api.routes_trends_keywords import router as trends_keywords_router
from backend.api.routes_workspace_settings import router as workspace_settings_router
from backend.api.routes_youtube import router as youtube_router
from backend.database.connection import Base, SessionLocal, engine
from backend.database.models import TrendImport
from backend.database.seed import seed_initial_data
from backend.scheduler.retention_jobs import (
    purge_expired_youtube_cache,
    start_retention_scheduler,
    stop_retention_scheduler,
)
from backend.services.trends_import_service import load_sample_trends
from backend.settings.config import PROJECT_ROOT

FRONTEND_DIST = PROJECT_ROOT / "frontend" / "dist"


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_initial_data(db)
        # Ensure sample Google Trends datasets exist for the Demo Workspace mode
        has_demo_imports = db.scalar(
            select(TrendImport.id).where(TrendImport.source_label == "demo_sample")
        )
        if not has_demo_imports:
            load_sample_trends(db)
        purge_expired_youtube_cache(db)
    start_retention_scheduler()
    try:
        yield
    finally:
        stop_retention_scheduler()


def create_app(enable_lifespan: bool = True) -> FastAPI:
    app = FastAPI(
        title="TrendScope API",
        description="Hệ thống nghiên cứu từ khóa, bản đồ ngách và kênh YouTube dẫn đầu (VN / US / JP).",
        version="1.0.0",
        lifespan=lifespan if enable_lifespan else None,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://127.0.0.1:5173",
            "http://localhost:5173",
            "http://127.0.0.1:8000",
            "http://localhost:8000",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/api/health")
    def healthcheck() -> dict[str, str]:
        return {"status": "ok", "service": "TrendScope"}

    app.include_router(dashboard_router)
    app.include_router(trends_keywords_router)
    app.include_router(niches_router)
    app.include_router(youtube_router)
    app.include_router(workspace_settings_router)
    app.include_router(phase2_router)

    # Serve packaged React frontend directly from FastAPI when built
    if FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists():
        assets_dir = FRONTEND_DIST / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_spa(full_path: str) -> FileResponse:
            if full_path == "api" or full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="Endpoint API không tồn tại.")
            candidate = (FRONTEND_DIST / full_path).resolve()
            if (
                full_path
                and str(candidate).startswith(str(FRONTEND_DIST.resolve()))
                and candidate.is_file()
            ):
                return FileResponse(str(candidate))
            return FileResponse(str(FRONTEND_DIST / "index.html"))

    return app


app = create_app()
