"""05 & 06. YouTube Video Explorer, 3-state Shorts Confirmation & Channel Profile/30-day Scorecard."""

from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.analysis.advanced_metrics_gate import AdvancedAnalyticsDisabled, ensure_advanced_allowed
from backend.database.connection import get_db
from backend.database.models import (
    ChannelCache,
    ResearchBoard,
    ResearchNote,
    SavedItem,
    VideoCache,
)
from backend.services.settings_service import get_bool, get_setting
from backend.services.youtube_service import (
    get_or_fetch_channel_profile,
    search_youtube_videos,
    serialize_channel,
    serialize_video,
    update_channel_evaluation,
    update_video_confirmed_format,
)

router = APIRouter(prefix="/api/youtube", tags=["youtube"])


class VideoFormatPayload(BaseModel):
    confirmed_format: str  # unconfirmed | confirmed_shorts | confirmed_long


class ChannelEvaluationPayload(BaseModel):
    same_niche_recent_month: bool = False
    three_breakout_videos: bool = False
    multi_week_consistency: bool = False
    repeatable_series: bool = False
    learnable_with_current_resources: bool = False
    differentiation_potential: bool = False
    one_off_event_dependency: str = "low"
    evidence_note: str = ""
    topic_label: str = ""
    collection_name: str = ""
    research_status: str = "reviewing"  # new | reviewing | potential | verified | dropped
    review_date: str = ""


@router.get("/search")
def youtube_search_endpoint(
    q: str = Query(default=""),
    market: str = Query(default="US"),
    published_range: str = Query(default="30d"),
    duration: str = Query(default="any"),
    order: str = Query(default="viewCount"),
    confirmed_format: str = Query(default="all"),
    data_mode: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return search_youtube_videos(
        db=db,
        query=q,
        market_code=market.upper(),
        published_range=published_range,
        duration_filter=duration,
        order_by=order,
        confirmed_format=confirmed_format,
        data_mode=data_mode,
    )


@router.get("/videos/{video_id}")
def get_video_detail(video_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    video = db.get(VideoCache, video_id)
    if video is None or video.availability_status != "available":
        raise HTTPException(status_code=404, detail="Không tìm thấy video công khai này (có thể đã bị gỡ hoặc chuyển riêng tư).")
    channel = db.get(ChannelCache, video.channel_id)
    return {
        "video": serialize_video(video),
        "channel": serialize_channel(channel) if channel else None,
    }


@router.patch("/videos/{video_id}/format")
def set_video_format(
    video_id: str,
    payload: VideoFormatPayload,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    try:
        updated = update_video_confirmed_format(db, video_id, payload.confirmed_format)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if updated is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy video cần gán nhãn.")
    return updated


@router.get("/channels")
def list_cached_channels(
    market: str | None = Query(default=None),
    verified_only: bool = Query(default=False),
    data_mode: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    effective_mode = data_mode or str(get_setting(db, "data_mode", "demo"))
    stmt = select(ChannelCache).order_by(ChannelCache.fetched_at.desc())
    if effective_mode == "demo":
        stmt = stmt.where(ChannelCache.source_mode == "demo_seed")
    elif effective_mode == "live":
        stmt = stmt.where(ChannelCache.source_mode == "youtube_api")
    if market:
        stmt = stmt.where(ChannelCache.country == market.upper())
    if verified_only:
        stmt = stmt.where(ChannelCache.is_verified_leader.is_(True))

    channels = list(db.scalars(stmt).all())
    # Pair each channel with its top/latest sample video for candidate card view (PDF p.16)
    items: list[dict[str, Any]] = []
    for ch in channels:
        sample_vid = db.scalar(
            select(VideoCache)
            .where(
                VideoCache.channel_id == ch.channel_id,
                VideoCache.availability_status == "available",
            )
            .order_by(VideoCache.view_count.desc())
        )
        serialized = serialize_channel(ch)
        serialized["featured_video"] = serialize_video(sample_vid) if sample_vid else None
        items.append(serialized)
    return {"items": items}


@router.get("/channels/resolve")
def resolve_channel_handle_or_url(
    q: str = Query(..., min_length=1),
    data_mode: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    profile = get_or_fetch_channel_profile(db, q, include_uploads=True, data_mode=data_mode)
    if profile is None:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy hồ sơ kênh tương ứng. Kiểm tra lại @handle, URL hoặc khóa YouTube Data API.",
        )
    return profile


@router.get("/channels/{channel_id}")
def get_channel_detail(
    channel_id: str,
    data_mode: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    profile = get_or_fetch_channel_profile(db, channel_id, include_uploads=True, data_mode=data_mode)
    if profile is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy kênh này.")
    notes = list(
        db.scalars(
            select(ResearchNote)
            .where(
                ResearchNote.target_type == "channel",
                ResearchNote.target_id == profile["channel"]["channel_id"],
            )
            .order_by(ResearchNote.updated_at.desc())
        ).all()
    )
    is_saved = (
        db.scalar(
            select(SavedItem).where(
                SavedItem.item_type == "channel",
                SavedItem.item_id == profile["channel"]["channel_id"],
            )
        )
        is not None
    )
    profile["is_saved"] = is_saved
    profile["notes"] = [
        {
            "id": n.id,
            "title": n.title,
            "audience_note": n.audience_note,
            "storytelling_note": n.storytelling_note,
            "hook_note": n.hook_note,
            "visual_style_note": n.visual_style_note,
            "learnable_points": n.learnable_points,
            "differentiation_idea": n.differentiation_idea,
            "freeform_body": n.freeform_body,
            "updated_at": n.updated_at.isoformat() if n.updated_at else None,
        }
        for n in notes
    ]
    return profile


@router.get("/channels/{channel_id}/uploads")
def get_channel_uploads(
    channel_id: str,
    confirmed_format: str = Query(default="all"),
    data_mode: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    profile = get_or_fetch_channel_profile(db, channel_id, include_uploads=True, data_mode=data_mode)
    if profile is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy kênh này.")
    uploads = profile["uploads"]
    if confirmed_format in {"unconfirmed", "confirmed_shorts", "confirmed_long"}:
        uploads = [u for u in uploads if u["confirmed_format"] == confirmed_format]
    return {"channel": profile["channel"], "uploads": uploads}


@router.put("/channels/{channel_id}/evaluation")
def save_channel_evaluation(
    channel_id: str,
    payload: ChannelEvaluationPayload,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Save 30-day Channel Evaluation Checklist + Evidence Note + Collection (PDF p.18)."""
    checklist = payload.model_dump()
    is_verified = payload.research_status == "verified"
    updated_channel = update_channel_evaluation(
        db, channel_id, checklist=checklist, is_verified_leader=is_verified
    )
    if updated_channel is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy kênh để lưu phiếu đánh giá.")

    board = db.scalar(select(ResearchBoard).order_by(ResearchBoard.id.asc()))
    if board:
        saved = db.scalar(
            select(SavedItem).where(
                SavedItem.board_id == board.id,
                SavedItem.item_type == "channel",
                SavedItem.item_id == channel_id,
            )
        )
        meta = {
            "checklist": checklist,
            "collection": payload.collection_name,
            "topic": payload.topic_label,
            "review_date": payload.review_date,
        }
        if saved is None:
            db.add(
                SavedItem(
                    board_id=board.id,
                    item_type="channel",
                    item_id=channel_id,
                    label=updated_channel["title"],
                    subtitle=payload.collection_name or updated_channel["handle"],
                    market_code=updated_channel.get("country") or "US",
                    research_status=payload.research_status,
                    decision_label="Đã xác minh" if is_verified else "Đang xem",
                    metadata_json=json.dumps(meta, ensure_ascii=False),
                )
            )
        else:
            saved.research_status = payload.research_status
            saved.decision_label = "Đã xác minh" if is_verified else "Đang xem"
            if payload.collection_name:
                saved.subtitle = payload.collection_name
            saved.metadata_json = json.dumps(meta, ensure_ascii=False)

        if payload.evidence_note.strip():
            existing_note = db.scalar(
                select(ResearchNote).where(
                    ResearchNote.board_id == board.id,
                    ResearchNote.target_type == "channel",
                    ResearchNote.target_id == channel_id,
                )
            )
            if existing_note:
                existing_note.freeform_body = payload.evidence_note.strip()
            else:
                db.add(
                    ResearchNote(
                        board_id=board.id,
                        target_type="channel",
                        target_id=channel_id,
                        title=f"Đánh giá 30 ngày · {updated_channel['title']}",
                        freeform_body=payload.evidence_note.strip(),
                    )
                )
        db.commit()

    return {"channel": updated_channel, "saved": True}


@router.get("/advanced-ranking")
def get_advanced_channel_ranking(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Gated P2 endpoint for cross-channel derived ranking (T15)."""
    approved = get_bool(db, "approved_analytics_mode", False)
    try:
        ensure_advanced_allowed(approved)
    except AdvancedAnalyticsDisabled as exc:
        raise HTTPException(status_code=403, detail=exc.message) from exc
    return {"enabled": True, "rankings": []}
