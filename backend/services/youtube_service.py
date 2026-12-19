"""High-level YouTube search, video & channel profile service with caching & quota safety."""

from __future__ import annotations

import json
import re
from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import urlparse

import httpx
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from backend.connectors.youtube_connector import YouTubeApiError, YouTubeConnector
from backend.database.models import ChannelCache, Market, VideoCache, YouTubeSearchCache
from backend.services.quota_manager import (
    QuotaExceeded,
    ensure_search_allowed,
    ensure_units_allowed,
    record_usage,
)
from backend.services.settings_service import get_api_key, get_bool, get_int, get_setting

_ISO_DURATION_RE = re.compile(
    r"^PT(?:(?P<hours>\d+)H)?(?:(?P<minutes>\d+)M)?(?:(?P<seconds>\d+)S)?$"
)
VALID_CONFIRMED_FORMATS = {"unconfirmed", "confirmed_shorts", "confirmed_long"}
PUBLISHED_WINDOWS_DAYS = {"24h": 1, "7d": 7, "30d": 30, "90d": 90}


def parse_iso_duration(duration_iso: str | None) -> int:
    if not duration_iso:
        return 0
    match = _ISO_DURATION_RE.match(duration_iso.strip().upper())
    if not match:
        return 0
    hours = int(match.group("hours") or 0)
    minutes = int(match.group("minutes") or 0)
    seconds = int(match.group("seconds") or 0)
    return hours * 3600 + minutes * 60 + seconds


def format_duration_human(seconds: int) -> str:
    if seconds <= 0:
        return "0:00"
    h, rem = divmod(seconds, 3600)
    m, s = divmod(rem, 60)
    if h > 0:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m}:{s:02d}"


def extract_channel_identifier(raw_input: str) -> tuple[str, str]:
    """Parse @handle, channel ID (UC...), or full youtube.com URL.

    Returns (kind, value) where kind is 'channel_id' or 'handle'.
    """
    value = raw_input.strip()
    if value.startswith(("http://", "https://")):
        parsed = urlparse(value)
        parts = [p for p in parsed.path.split("/") if p]
        if parts:
            if parts[0].startswith("@"):
                return "handle", parts[0]
            if parts[0] == "channel" and len(parts) >= 2:
                return "channel_id", parts[1]
            return "handle", f"@{parts[-1].lstrip('@')}"
    if value.startswith("UC") and len(value) >= 16 and not value.startswith("@"):
        return "channel_id", value
    return "handle", f"@{value.lstrip('@')}"


def _published_after_iso(published_range: str, now: datetime) -> str | None:
    days = PUBLISHED_WINDOWS_DAYS.get(published_range)
    if not days:
        return None
    dt = (now - timedelta(days=days)).replace(microsecond=0)
    return dt.isoformat().replace("+00:00", "Z")


def _cache_ttl_bounds(db: Session, now: datetime) -> tuple[datetime, datetime]:
    # PDF p.28: Reuse within 30 minutes; purge entries older than 29 days (<= 30-day policy)
    ttl_days = min(get_int(db, "youtube_cache_ttl_days", 29), 30)
    refresh_at = now + timedelta(minutes=30)
    expires_at = now + timedelta(days=ttl_days)
    return refresh_at, expires_at


def _as_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def serialize_video(v: VideoCache) -> dict[str, Any]:
    return {
        "video_id": v.video_id,
        "channel_id": v.channel_id,
        "channel_title": v.channel_title,
        "title": v.title,
        "description": v.description,
        "thumbnail_url": v.thumbnail_url,
        "published_at": v.published_at,
        "duration_iso": v.duration_iso,
        "duration_seconds": v.duration_seconds,
        "duration_label": format_duration_human(v.duration_seconds),
        "aspect_hint": v.aspect_hint,
        "confirmed_format": v.confirmed_format,
        "view_count": v.view_count,
        "like_count": v.like_count,
        "comment_count": v.comment_count,
        "market_code": v.market_code,
        "availability_status": v.availability_status,
        "source_mode": v.source_mode,
        "youtube_url": f"https://www.youtube.com/watch?v={v.video_id}",
        "fetched_at": _as_utc(v.fetched_at).isoformat() if v.fetched_at else None,
    }


def serialize_channel(c: ChannelCache) -> dict[str, Any]:
    try:
        checklist = json.loads(c.evaluation_checklist_json or "{}")
    except json.JSONDecodeError:
        checklist = {}
    return {
        "channel_id": c.channel_id,
        "title": c.title,
        "handle": c.handle,
        "description": c.description,
        "thumbnail_url": c.thumbnail_url,
        "banner_url": c.banner_url,
        "uploads_playlist_id": c.uploads_playlist_id,
        "subscriber_count": None if c.hidden_subscriber_count else c.subscriber_count,
        "hidden_subscriber_count": bool(c.hidden_subscriber_count),
        "subscriber_label": "Đã ẩn người đăng ký"
        if c.hidden_subscriber_count
        else (f"{c.subscriber_count:,}" if c.subscriber_count is not None else "—"),
        "view_count": c.view_count,
        "video_count": c.video_count,
        "country": c.country,
        "published_at": c.published_at,
        "evaluation_checklist": checklist,
        "is_verified_leader": bool(c.is_verified_leader),
        "source_mode": c.source_mode,
        "youtube_url": f"https://www.youtube.com/{c.handle}"
        if c.handle
        else f"https://www.youtube.com/channel/{c.channel_id}",
        "fetched_at": _as_utc(c.fetched_at).isoformat() if c.fetched_at else None,
    }


def _upsert_video_from_api(
    db: Session,
    item: dict[str, Any],
    market_code: str,
    now: datetime,
) -> VideoCache:
    vid = str(item.get("id", ""))
    snippet = item.get("snippet", {}) or {}
    content_details = item.get("contentDetails", {}) or {}
    stats = item.get("statistics", {}) or {}
    status_obj = item.get("status", {}) or {}
    privacy = status_obj.get("privacyStatus", "public")

    thumbs = snippet.get("thumbnails", {}) or {}
    thumb_info = thumbs.get("high") or thumbs.get("medium") or thumbs.get("default") or {}
    thumb_url = str(thumb_info.get("url", ""))
    width = int(thumb_info.get("width") or 0)
    height = int(thumb_info.get("height") or 0)
    aspect_hint = "unknown"
    if width and height:
        if height > width:
            aspect_hint = "vertical"
        elif height == width:
            aspect_hint = "square"
        else:
            aspect_hint = "landscape"

    duration_iso = str(content_details.get("duration", "PT0S"))
    duration_seconds = parse_iso_duration(duration_iso)
    refresh_at, expires_at = _cache_ttl_bounds(db, now)

    existing = db.get(VideoCache, vid)
    # CRITICAL (T12 & PDF p.32 #4): Never overwrite a user's manual format confirmation,
    # and never auto-conclude a <4 min video is Shorts!
    preserved_format = (
        existing.confirmed_format
        if existing and existing.confirmed_format in {"confirmed_shorts", "confirmed_long"}
        else "unconfirmed"
    )
    availability = "available" if privacy == "public" else "unavailable_or_private"

    def _opt_int(val: Any) -> int | None:
        try:
            return int(val) if val is not None else None
        except (TypeError, ValueError):
            return None

    record = existing or VideoCache(video_id=vid, channel_id=str(snippet.get("channelId", "")))
    record.channel_id = str(snippet.get("channelId", record.channel_id))
    record.channel_title = str(snippet.get("channelTitle", record.channel_title))
    record.title = str(snippet.get("title", record.title or vid))
    record.description = str(snippet.get("description", ""))
    record.thumbnail_url = thumb_url
    record.published_at = str(snippet.get("publishedAt", ""))
    record.duration_iso = duration_iso
    record.duration_seconds = duration_seconds
    record.aspect_hint = aspect_hint
    record.confirmed_format = preserved_format
    record.view_count = _opt_int(stats.get("viewCount"))
    record.like_count = _opt_int(stats.get("likeCount"))
    record.comment_count = _opt_int(stats.get("commentCount"))
    record.market_code = market_code
    record.availability_status = availability
    record.raw_payload_json = json.dumps(item, ensure_ascii=False)
    record.source_mode = "youtube_api"
    record.fetched_at = now
    record.refresh_at = refresh_at
    record.expires_at = expires_at
    if existing is None:
        db.add(record)
    return record


def _upsert_channel_from_api(
    db: Session,
    item: dict[str, Any],
    now: datetime,
) -> ChannelCache:
    cid = str(item.get("id", ""))
    snippet = item.get("snippet", {}) or {}
    stats = item.get("statistics", {}) or {}
    content_details = item.get("contentDetails", {}) or {}
    branding = (item.get("brandingSettings", {}) or {}).get("image", {}) or {}

    hidden = bool(stats.get("hiddenSubscriberCount", False))

    def _opt_int(val: Any) -> int | None:
        try:
            return int(val) if val is not None else None
        except (TypeError, ValueError):
            return None

    thumbs = snippet.get("thumbnails", {}) or {}
    thumb_url = str((thumbs.get("high") or thumbs.get("medium") or thumbs.get("default") or {}).get("url", ""))
    uploads_id = str((content_details.get("relatedPlaylists", {}) or {}).get("uploads", ""))
    custom_url = str(snippet.get("customUrl", ""))
    if custom_url and not custom_url.startswith("@"):
        custom_url = f"@{custom_url}"

    refresh_at, expires_at = _cache_ttl_bounds(db, now)
    existing = db.get(ChannelCache, cid)
    record = existing or ChannelCache(channel_id=cid, title=str(snippet.get("title", cid)))
    record.title = str(snippet.get("title", record.title))
    record.handle = custom_url or record.handle
    record.description = str(snippet.get("description", ""))
    record.thumbnail_url = thumb_url
    record.banner_url = str(branding.get("bannerExternalUrl", record.banner_url or ""))
    record.uploads_playlist_id = uploads_id or record.uploads_playlist_id
    record.hidden_subscriber_count = hidden
    record.subscriber_count = None if hidden else _opt_int(stats.get("subscriberCount"))
    record.view_count = _opt_int(stats.get("viewCount"))
    record.video_count = _opt_int(stats.get("videoCount"))
    record.country = snippet.get("country")
    record.published_at = snippet.get("publishedAt")
    record.raw_payload_json = json.dumps(item, ensure_ascii=False)
    record.source_mode = "youtube_api"
    record.fetched_at = now
    record.refresh_at = refresh_at
    record.expires_at = expires_at
    if existing is None:
        db.add(record)
    return record


def _demo_search(
    db: Session,
    query: str,
    market_code: str,
    duration_filter: str,
    confirmed_format: str,
    order_by: str,
) -> list[VideoCache]:
    stmt = select(VideoCache).where(
        VideoCache.source_mode == "demo_seed",
        VideoCache.market_code == market_code,
        VideoCache.availability_status == "available",
    )
    candidates = list(db.scalars(stmt).all())
    needle = query.strip().lower()
    if needle:
        matched = [
            v
            for v in candidates
            if needle in v.title.lower()
            or needle in v.description.lower()
            or needle in v.channel_title.lower()
        ]
        # T05: If query genuinely matches nothing in demo mode, return empty list cleanly!
        candidates = matched

    if duration_filter == "short":
        candidates = [v for v in candidates if v.duration_seconds < 240]
    elif duration_filter == "medium":
        candidates = [v for v in candidates if 240 <= v.duration_seconds <= 1200]
    elif duration_filter == "long":
        candidates = [v for v in candidates if v.duration_seconds > 1200]

    if confirmed_format in {"confirmed_shorts", "confirmed_long", "unconfirmed"}:
        candidates = [v for v in candidates if v.confirmed_format == confirmed_format]

    if order_by == "date":
        candidates.sort(key=lambda v: v.published_at or "", reverse=True)
    else:
        candidates.sort(key=lambda v: v.view_count or 0, reverse=True)
    return candidates


def search_youtube_videos(
    db: Session,
    query: str,
    market_code: str = "US",
    published_range: str = "30d",
    duration_filter: str = "any",
    order_by: str = "viewCount",
    confirmed_format: str = "all",
    data_mode: str | None = None,
    transport: httpx.BaseTransport | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    now = now or datetime.now(timezone.utc)
    market_code = market_code.upper()
    market = db.get(Market, market_code)
    language = market.language if market else "en"
    effective_mode = data_mode or str(get_setting(db, "data_mode", "demo"))
    api_key = get_api_key(db)
    demo_fallback = get_bool(db, "demo_fallback_enabled", True)

    if not query.strip():
        return {
            "query": query,
            "market_code": market_code,
            "source_mode": "empty",
            "cached": False,
            "videos": [],
            "channels": [],
            "message": "Hãy nhập từ khóa và nhấn Enter hoặc nút Tìm kiếm.",
        }

    # Explicit Demo Workspace Mode (or missing key with demo fallback allowed)
    if effective_mode == "demo" or (not api_key and demo_fallback):
        videos = _demo_search(db, query, market_code, duration_filter, confirmed_format, order_by)
        channel_ids = list(dict.fromkeys(v.channel_id for v in videos))
        channels = (
            list(db.scalars(select(ChannelCache).where(ChannelCache.channel_id.in_(channel_ids))).all())
            if channel_ids
            else []
        )
        msg = (
            "Không tìm thấy video phù hợp với từ khóa này trong bộ dữ liệu mẫu."
            if not videos
            else "Đang hiển thị dữ liệu minh họa (không tốn hạn mức YouTube API)."
        )
        return {
            "query": query,
            "market_code": market_code,
            "source_mode": "demo_seed",
            "cached": True,
            "videos": [serialize_video(v) for v in videos],
            "channels": [serialize_channel(c) for c in channels],
            "message": msg,
        }

    if not api_key:
        return {
            "query": query,
            "market_code": market_code,
            "source_mode": "missing_key",
            "cached": False,
            "videos": [],
            "channels": [],
            "message": "Chưa cấu hình khóa YouTube Data API v3. Vào Cài đặt để nhập khóa hoặc chuyển sang chế độ Dữ liệu mẫu.",
        }

    # Strict market-isolated cache key (T13)
    cache_key = (
        f"live:{market_code}:{language}:{query.strip().lower()}:"
        f"{published_range}:{duration_filter}:{order_by}"
    )
    cached_entry = db.scalar(
        select(YouTubeSearchCache).where(YouTubeSearchCache.cache_key == cache_key)
    )

    def _load_cached_bundle(entry: YouTubeSearchCache, stale_warning: str | None = None) -> dict[str, Any]:
        ids = json.loads(entry.video_ids_json or "[]")
        vids_map = {
            v.video_id: v
            for v in db.scalars(
                select(VideoCache).where(
                    VideoCache.video_id.in_(ids),
                    VideoCache.availability_status == "available",
                )
            ).all()
        } if ids else {}
        ordered = [vids_map[i] for i in ids if i in vids_map]
        if confirmed_format in VALID_CONFIRMED_FORMATS:
            ordered = [v for v in ordered if v.confirmed_format == confirmed_format]
        c_ids = list(dict.fromkeys(v.channel_id for v in ordered))
        chans = (
            list(db.scalars(select(ChannelCache).where(ChannelCache.channel_id.in_(c_ids))).all())
            if c_ids
            else []
        )
        return {
            "query": query,
            "market_code": market_code,
            "source_mode": "youtube_api",
            "cached": True,
            "warning": stale_warning,
            "videos": [serialize_video(v) for v in ordered],
            "channels": [serialize_channel(c) for c in chans],
            "message": stale_warning
            or ("Không tìm thấy video công khai nào cho truy vấn này." if not ordered else "Kết quả từ bộ nhớ đệm hợp lệ."),
        }

    if cached_entry and (_as_utc(cached_entry.refresh_at) or now) > now and (_as_utc(cached_entry.expires_at) or now) > now:
        return _load_cached_bundle(cached_entry)

    # Check quota BEFORE calling search.list (T10)
    try:
        ensure_search_allowed(db, now=now)
    except QuotaExceeded as exc:
        if cached_entry and (_as_utc(cached_entry.expires_at) or now) > now:
            return _load_cached_bundle(cached_entry, stale_warning=str(exc))
        return {
            "query": query,
            "market_code": market_code,
            "source_mode": "quota_exhausted",
            "cached": False,
            "warning": str(exc),
            "videos": [],
            "channels": [],
            "message": str(exc),
        }

    connector = YouTubeConnector(api_key=api_key, transport=transport)
    try:
        search_payload = connector.search_videos(
            query=query.strip(),
            region_code=market_code,
            relevance_language=language,
            published_after=_published_after_iso(published_range, now),
            video_duration=duration_filter,
            order=order_by,
            max_results=25,
        )
        record_usage(db, "search.list", search_calls=1, units=0, market_code=market_code, query_context=query, now=now)

        raw_items = search_payload.get("items", []) or []
        found_video_ids = [
            str((it.get("id") or {}).get("videoId", ""))
            for it in raw_items
            if (it.get("id") or {}).get("videoId")
        ]

        stored_videos: list[VideoCache] = []
        stored_channels: list[ChannelCache] = []
        if found_video_ids:
            ensure_units_allowed(db, 2, now=now)
            video_items = connector.videos(found_video_ids)
            record_usage(db, "videos.list", units=1, market_code=market_code, query_context=query, now=now)

            returned_ids = {str(it.get("id", "")) for it in video_items}
            # T09: Any video missing from videos.list was deleted or made private
            for missing_id in set(found_video_ids) - returned_ids:
                ghost = db.get(VideoCache, missing_id)
                if ghost:
                    ghost.availability_status = "unavailable_or_private"

            for v_item in video_items:
                rec = _upsert_video_from_api(db, v_item, market_code, now)
                if rec.availability_status == "available":
                    stored_videos.append(rec)

            channel_ids = list(dict.fromkeys(v.channel_id for v in stored_videos if v.channel_id))
            if channel_ids:
                channel_items = connector.channels(channel_ids)
                record_usage(db, "channels.list", units=1, market_code=market_code, query_context=query, now=now)
                for c_item in channel_items:
                    stored_channels.append(_upsert_channel_from_api(db, c_item, now))

        refresh_at, expires_at = _cache_ttl_bounds(db, now)
        valid_ids = [v.video_id for v in stored_videos]
        entry = cached_entry or YouTubeSearchCache(
            cache_key=cache_key,
            query=query.strip(),
            market_code=market_code,
        )
        entry.language = language
        entry.published_range = published_range
        entry.duration_filter = duration_filter
        entry.order_by = order_by
        entry.video_ids_json = json.dumps(valid_ids)
        entry.total_results_estimate = len(valid_ids)
        entry.source_mode = "youtube_api"
        entry.fetched_at = now
        entry.refresh_at = refresh_at
        entry.expires_at = expires_at
        if cached_entry is None:
            db.add(entry)
        db.commit()

        filtered_videos = (
            [v for v in stored_videos if v.confirmed_format == confirmed_format]
            if confirmed_format in VALID_CONFIRMED_FORMATS
            else stored_videos
        )
        return {
            "query": query,
            "market_code": market_code,
            "source_mode": "youtube_api",
            "cached": False,
            "videos": [serialize_video(v) for v in filtered_videos],
            "channels": [serialize_channel(c) for c in stored_channels],
            "message": "Không tìm thấy video công khai nào cho từ khóa này."
            if not filtered_videos
            else f"Tìm thấy {len(filtered_videos)} video công khai từ YouTube Data API v3.",
        }
    except (YouTubeApiError, QuotaExceeded) as exc:
        db.commit()
        # T11: Graceful offline / API failure fallback to valid local cache
        if cached_entry and (_as_utc(cached_entry.expires_at) or now) > now:
            return _load_cached_bundle(cached_entry, stale_warning=str(exc))
        return {
            "query": query,
            "market_code": market_code,
            "source_mode": "error",
            "cached": False,
            "warning": str(exc),
            "videos": [],
            "channels": [],
            "message": str(exc),
        }
    finally:
        connector.close()


def get_or_fetch_channel_profile(
    db: Session,
    identifier: str,
    include_uploads: bool = True,
    data_mode: str | None = None,
    transport: httpx.BaseTransport | None = None,
    now: datetime | None = None,
) -> dict[str, Any] | None:
    """Open channel by channel_id, @handle, or YouTube URL and fetch recent uploads via playlistItems.list."""
    now = now or datetime.now(timezone.utc)
    kind, clean_val = extract_channel_identifier(identifier)
    effective_mode = data_mode or str(get_setting(db, "data_mode", "demo"))
    api_key = get_api_key(db)

    if kind == "channel_id":
        channel = db.get(ChannelCache, clean_val)
    else:
        channel = db.scalar(
            select(ChannelCache).where(
                or_(
                    ChannelCache.handle.ilike(clean_val),
                    ChannelCache.title.ilike(clean_val.lstrip("@")),
                )
            )
        )

    need_remote = (
        effective_mode == "live"
        and bool(api_key)
        and (
            channel is None
            or channel.source_mode == "demo_seed"
            or (_as_utc(channel.refresh_at) or now) <= now
        )
    )

    if need_remote:
        connector = YouTubeConnector(api_key=api_key, transport=transport)
        try:
            ensure_units_allowed(db, 1, now=now)
            item: dict[str, Any] | None = None
            if kind == "channel_id":
                items = connector.channels([clean_val])
                item = items[0] if items else None
            else:
                item = connector.channel_by_handle(clean_val)
            record_usage(db, "channels.list", units=1, query_context=clean_val, now=now)
            if item:
                channel = _upsert_channel_from_api(db, item, now)
                db.commit()
        except (YouTubeApiError, QuotaExceeded):
            db.commit()
        finally:
            connector.close()

    if channel is None:
        return None

    uploads: list[VideoCache] = []
    if include_uploads:
        recent_ids = json.loads(channel.recent_video_ids_json or "[]")
        if (
            effective_mode == "live"
            and api_key
            and channel.uploads_playlist_id
            and channel.source_mode == "youtube_api"
            and (not recent_ids or (_as_utc(channel.refresh_at) or now) <= now)
        ):
            connector = YouTubeConnector(api_key=api_key, transport=transport)
            try:
                ensure_units_allowed(db, 2, now=now)
                pl_items = connector.playlist_items(channel.uploads_playlist_id, max_results=24)
                record_usage(db, "playlistItems.list", units=1, query_context=channel.channel_id, now=now)
                v_ids = [
                    str((it.get("contentDetails") or {}).get("videoId", ""))
                    for it in pl_items
                    if (it.get("contentDetails") or {}).get("videoId")
                ]
                if v_ids:
                    v_items = connector.videos(v_ids)
                    record_usage(db, "videos.list", units=1, query_context=channel.channel_id, now=now)
                    returned_ids = {str(v.get("id", "")) for v in v_items}
                    for missing_id in set(v_ids) - returned_ids:
                        ghost = db.get(VideoCache, missing_id)
                        if ghost:
                            ghost.availability_status = "unavailable_or_private"
                    kept_ids: list[str] = []
                    for v_item in v_items:
                        rec = _upsert_video_from_api(db, v_item, channel.country or "US", now)
                        if rec.availability_status == "available":
                            kept_ids.append(rec.video_id)
                    channel.recent_video_ids_json = json.dumps(kept_ids)
                    recent_ids = kept_ids
                    db.commit()
            except (YouTubeApiError, QuotaExceeded):
                db.commit()
            finally:
                connector.close()

        if recent_ids:
            v_map = {
                v.video_id: v
                for v in db.scalars(
                    select(VideoCache).where(
                        VideoCache.video_id.in_(recent_ids),
                        VideoCache.availability_status == "available",
                    )
                ).all()
            }
            uploads = [v_map[i] for i in recent_ids if i in v_map]
        else:
            uploads = list(
                db.scalars(
                    select(VideoCache)
                    .where(
                        VideoCache.channel_id == channel.channel_id,
                        VideoCache.availability_status == "available",
                    )
                    .order_by(VideoCache.published_at.desc())
                ).all()
            )

    return {
        "channel": serialize_channel(channel),
        "uploads": [serialize_video(v) for v in uploads],
    }


def update_video_confirmed_format(db: Session, video_id: str, confirmed_format: str) -> dict[str, Any] | None:
    if confirmed_format not in VALID_CONFIRMED_FORMATS:
        raise ValueError(f"Trạng thái định dạng không hợp lệ: {confirmed_format}")
    video = db.get(VideoCache, video_id)
    if video is None:
        return None
    video.confirmed_format = confirmed_format
    db.commit()
    return serialize_video(video)


def update_channel_evaluation(
    db: Session,
    channel_id: str,
    checklist: dict[str, Any],
    is_verified_leader: bool | None = None,
) -> dict[str, Any] | None:
    channel = db.get(ChannelCache, channel_id)
    if channel is None:
        return None
    channel.evaluation_checklist_json = json.dumps(checklist, ensure_ascii=False)
    if is_verified_leader is not None:
        channel.is_verified_leader = bool(is_verified_leader)
    db.commit()
    return serialize_channel(channel)
