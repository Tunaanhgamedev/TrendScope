"""30-day YouTube cache retention policy & APScheduler lifecycle (PLAN.md §10.3, PDF p.28, T14)."""

from __future__ import annotations

from datetime import datetime, timezone

from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy import delete
from sqlalchemy.orm import Session

from backend.database.connection import SessionLocal
from backend.database.models import (
    ChannelCache,
    JobHistory,
    VideoCache,
    YouTubeSearchCache,
)

_scheduler: BackgroundScheduler | None = None


def purge_expired_youtube_cache(db: Session, now: datetime | None = None) -> dict[str, int]:
    """Delete public YouTube API cache records whose ``expires_at`` has passed (<= 29–30 days)."""
    now = now or datetime.now(timezone.utc)
    job = JobHistory(job_name="purge_expired_youtube_cache", status="success", started_at=now)
    db.add(job)
    db.flush()

    searches_removed = (
        db.execute(
            delete(YouTubeSearchCache).where(
                YouTubeSearchCache.source_mode == "youtube_api",
                YouTubeSearchCache.expires_at <= now,
            )
        ).rowcount
        or 0
    )
    videos_removed = (
        db.execute(
            delete(VideoCache).where(
                VideoCache.source_mode == "youtube_api",
                VideoCache.expires_at <= now,
            )
        ).rowcount
        or 0
    )
    channels_removed = (
        db.execute(
            delete(ChannelCache).where(
                ChannelCache.source_mode == "youtube_api",
                ChannelCache.expires_at <= now,
            )
        ).rowcount
        or 0
    )

    counts = {
        "searches_removed": int(searches_removed),
        "videos_removed": int(videos_removed),
        "channels_removed": int(channels_removed),
    }
    job.details = (
        f"Đã dọn cache quá hạn: {counts['searches_removed']} tìm kiếm, "
        f"{counts['videos_removed']} video, {counts['channels_removed']} kênh."
    )
    job.finished_at = datetime.now(timezone.utc)
    db.commit()
    return counts


def _scheduled_purge() -> None:
    with SessionLocal() as db:
        purge_expired_youtube_cache(db)


def start_retention_scheduler() -> BackgroundScheduler:
    global _scheduler
    if _scheduler and _scheduler.running:
        return _scheduler
    scheduler = BackgroundScheduler(timezone="UTC")
    scheduler.add_job(
        _scheduled_purge,
        trigger="interval",
        hours=1,
        id="hourly_youtube_cache_purge",
        replace_existing=True,
    )
    scheduler.start()
    _scheduler = scheduler
    return scheduler


def stop_retention_scheduler() -> None:
    global _scheduler
    if _scheduler and _scheduler.running:
        _scheduler.shutdown(wait=False)
    _scheduler = None
