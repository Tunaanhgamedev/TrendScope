from __future__ import annotations

from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = PROJECT_ROOT / "data" / "database" / "trendscope.db"


class Settings(BaseSettings):
    """Central backend configuration loaded from environment / .env."""

    model_config = SettingsConfigDict(
        env_file=str(PROJECT_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    YOUTUBE_API_KEY: str = ""
    DATABASE_URL: str = f"sqlite:///{DEFAULT_DB_PATH.as_posix()}"
    DEMO_FALLBACK_ENABLED: bool = True
    APPROVED_ANALYTICS_MODE: bool = False
    AI_ASSISTANT_ENABLED: bool = False
    SEARCH_QUOTA_DAILY_LIMIT: int = 100
    SEARCH_QUOTA_RESERVE_BUFFER: int = 10
    GENERAL_QUOTA_DAILY_LIMIT: int = 10000
    YOUTUBE_CACHE_TTL_DAYS: int = 30
    YOUTUBE_CACHE_REFRESH_HOURS: int = 24
    HOST: str = "127.0.0.1"
    PORT: int = 8000


settings = Settings()
