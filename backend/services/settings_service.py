"""Read/write application settings and manage in-memory YouTube session API key (PDF p.6 & p.28)."""

from __future__ import annotations

import json
from typing import Any

from sqlalchemy import delete
from sqlalchemy.orm import Session

from backend.database.models import (
    AppSetting,
    ChannelCache,
    VideoCache,
    YouTubeSearchCache,
)
from backend.settings.config import settings as env_settings

# Per PDF p.6 & p.28: API keys entered via UI stay in process memory only until server stops or disconnects.
_SESSION_YOUTUBE_API_KEY: str = ""
_SESSION_YOUTUBE_CONSENT: bool = False


def set_session_api_key(api_key: str, consent: bool) -> None:
    global _SESSION_YOUTUBE_API_KEY, _SESSION_YOUTUBE_CONSENT
    cleaned = api_key.strip()
    if cleaned and not consent:
        raise ValueError("Bạn cần đồng ý với chính sách quyền riêng tư và điều khoản YouTube trước khi dùng khóa.")
    _SESSION_YOUTUBE_API_KEY = cleaned
    _SESSION_YOUTUBE_CONSENT = bool(consent and cleaned)


def clear_session_api_key() -> None:
    global _SESSION_YOUTUBE_API_KEY, _SESSION_YOUTUBE_CONSENT
    _SESSION_YOUTUBE_API_KEY = ""
    _SESSION_YOUTUBE_CONSENT = False


def disconnect_youtube_and_purge_cache(db: Session) -> dict[str, int]:
    """Clear session API key and purge public YouTube API cache (PDF p.28)."""
    clear_session_api_key()
    # Also remove any legacy persisted key if present
    legacy = db.get(AppSetting, "youtube_api_key")
    if legacy is not None:
        db.delete(legacy)
    s_del = db.execute(
        delete(YouTubeSearchCache).where(YouTubeSearchCache.source_mode == "youtube_api")
    ).rowcount or 0
    v_del = db.execute(
        delete(VideoCache).where(VideoCache.source_mode == "youtube_api")
    ).rowcount or 0
    c_del = db.execute(
        delete(ChannelCache).where(ChannelCache.source_mode == "youtube_api")
    ).rowcount or 0
    db.commit()
    return {
        "searches_cleared": int(s_del),
        "videos_cleared": int(v_del),
        "channels_cleared": int(c_del),
    }


def get_setting(db: Session, key: str, default: Any = None) -> Any:
    row = db.get(AppSetting, key)
    if row is None:
        return default
    try:
        return json.loads(row.value_json)
    except json.JSONDecodeError:
        return default


def set_setting(db: Session, key: str, value: Any, commit: bool = True) -> None:
    if key == "youtube_api_key":
        # Never persist raw YouTube API key to SQLite disk
        set_session_api_key(str(value or ""), consent=True)
        return
    row = db.get(AppSetting, key)
    payload = json.dumps(value, ensure_ascii=False)
    if row is None:
        db.add(AppSetting(key=key, value_json=payload))
    else:
        row.value_json = payload
    if commit:
        db.commit()


def get_api_key(db: Session | None = None) -> str:
    if _SESSION_YOUTUBE_API_KEY:
        return _SESSION_YOUTUBE_API_KEY
    return env_settings.YOUTUBE_API_KEY or ""


def mask_secret(value: str) -> str:
    if not value:
        return ""
    if len(value) <= 8:
        return "•" * len(value)
    return f"{value[:4]}{'•' * 8}{value[-3:]}"


def get_bool(db: Session, key: str, default: bool) -> bool:
    return bool(get_setting(db, key, default))


def get_int(db: Session, key: str, default: int) -> int:
    try:
        return int(get_setting(db, key, default))
    except (TypeError, ValueError):
        return default


def public_settings(db: Session) -> dict[str, Any]:
    key = get_api_key(db)
    source = "session_memory" if _SESSION_YOUTUBE_API_KEY else ("env" if key else "none")
    return {
        "youtube_api_key_masked": mask_secret(key),
        "youtube_api_key_configured": bool(key),
        "youtube_api_key_source": source,
        "youtube_terms_accepted": bool(_SESSION_YOUTUBE_CONSENT or key),
        "data_mode": get_setting(db, "data_mode", "demo"),
        "force_demo_mode": get_setting(db, "data_mode", "demo") == "demo",
        "demo_fallback_enabled": get_bool(db, "demo_fallback_enabled", env_settings.DEMO_FALLBACK_ENABLED),
        "approved_analytics_mode": get_bool(db, "approved_analytics_mode", env_settings.APPROVED_ANALYTICS_MODE),
        "ai_assistant_enabled": get_bool(db, "ai_assistant_enabled", env_settings.AI_ASSISTANT_ENABLED),
        "ollama_base_url": get_setting(db, "ollama_base_url", "http://127.0.0.1:11434"),
        "ollama_model": get_setting(db, "ollama_model", "qwen2.5:7b"),
        "active_market": get_setting(db, "active_market", "US"),
        "active_timeframe": get_setting(db, "active_timeframe", "7d"),
        "us_display_timezone": get_setting(db, "us_display_timezone", "America/New_York"),
        "search_quota_daily_limit": get_int(db, "search_quota_daily_limit", env_settings.SEARCH_QUOTA_DAILY_LIMIT),
        "general_quota_daily_limit": get_int(db, "general_quota_daily_limit", env_settings.GENERAL_QUOTA_DAILY_LIMIT),
        "youtube_cache_ttl_days": min(get_int(db, "youtube_cache_ttl_days", 29), 30),
        "theme": get_setting(db, "theme", "dark"),
    }
