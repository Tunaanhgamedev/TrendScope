"""08 & 09. Workspace (Saved Items, Notes, Ideas, CSV/Excel Export), Settings, Quota & Safe JSON Backup."""

from __future__ import annotations

import csv
import io
import json
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import Response, StreamingResponse
from openpyxl import Workbook
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.connectors.ollama_connector import suggest_ideas_with_ollama
from backend.database.connection import get_db
from backend.database.models import (
    Keyword,
    Niche,
    NicheEdge,
    NicheKeyword,
    ResearchBoard,
    ResearchNote,
    SavedItem,
    TrendImport,
    TrendValue,
    VideoIdea,
)
from backend.database.seed import LEVEL_LABELS, get_or_create_keyword
from backend.scheduler.retention_jobs import purge_expired_youtube_cache
from backend.services.quota_manager import quota_status
from backend.services.settings_service import (
    disconnect_youtube_and_purge_cache,
    public_settings,
    set_session_api_key,
    set_setting,
)

router = APIRouter(prefix="/api", tags=["workspace-settings"])


def _default_board(db: Session) -> ResearchBoard:
    board = db.scalar(select(ResearchBoard).order_by(ResearchBoard.id.asc()))
    if board is None:
        board = ResearchBoard(name="Không gian Nghiên cứu Cá nhân", target_market="US")
        db.add(board)
        db.commit()
    return board


class SavedItemCreate(BaseModel):
    item_type: str = Field(..., pattern="^(channel|keyword|niche|video)$")
    item_id: str
    label: str
    subtitle: str = ""
    market_code: str = "US"
    research_status: str = "new"
    decision_label: str = ""
    metadata: dict[str, Any] = Field(default_factory=dict)


class SavedItemUpdate(BaseModel):
    label: str | None = None
    subtitle: str | None = None
    research_status: str | None = None
    decision_label: str | None = None
    metadata: dict[str, Any] | None = None


class NotePayload(BaseModel):
    target_type: str = Field(..., pattern="^(channel|niche|keyword|video)$")
    target_id: str
    title: str = ""
    audience_note: str = ""
    storytelling_note: str = ""
    hook_note: str = ""
    visual_style_note: str = ""
    learnable_points: str = ""
    differentiation_idea: str = ""
    freeform_body: str = ""


class IdeaCreate(BaseModel):
    niche_id: int | None = None
    title: str = Field(..., min_length=1, max_length=300)
    format_type: str = "long"  # long | shorts
    target_market: str = "US"
    hook_angle: str = ""
    outline: str = ""
    source_inspiration: str = ""
    priority: int = 2
    status: str = "draft"  # draft | scripted | producing | published


class IdeaUpdate(BaseModel):
    title: str | None = None
    format_type: str | None = None
    target_market: str | None = None
    hook_angle: str | None = None
    outline: str | None = None
    source_inspiration: str | None = None
    priority: int | None = None
    status: str | None = None
    niche_id: int | None = None


class OllamaSuggestPayload(BaseModel):
    notes: str
    model_name: str = "qwen2.5:7b"
    base_url: str = "http://127.0.0.1:11434"
    count: int = 5


class YouTubeKeyPayload(BaseModel):
    api_key: str
    consent: bool = False


class SettingsUpdatePayload(BaseModel):
    data_mode: str | None = None
    active_market: str | None = None
    active_timeframe: str | None = None
    us_display_timezone: str | None = None
    demo_fallback_enabled: bool | None = None
    approved_analytics_mode: bool | None = None
    ai_assistant_enabled: bool | None = None
    ollama_base_url: str | None = None
    ollama_model: str | None = None
    search_quota_daily_limit: int | None = None
    general_quota_daily_limit: int | None = None
    theme: str | None = None


def _serialize_saved(item: SavedItem) -> dict[str, Any]:
    try:
        meta = json.loads(item.metadata_json or "{}")
    except json.JSONDecodeError:
        meta = {}
    return {
        "id": item.id,
        "board_id": item.board_id,
        "item_type": item.item_type,
        "item_id": item.item_id,
        "label": item.label,
        "subtitle": item.subtitle,
        "market_code": item.market_code,
        "research_status": item.research_status,
        "decision_label": item.decision_label,
        "collection": meta.get("collection", item.subtitle or ""),
        "metadata": meta,
        "created_at": item.created_at.isoformat() if item.created_at else None,
    }


def _serialize_idea(idea: VideoIdea, niche_name: str | None = None) -> dict[str, Any]:
    return {
        "id": idea.id,
        "board_id": idea.board_id,
        "niche_id": idea.niche_id,
        "niche_name": niche_name,
        "title": idea.title,
        "format_type": idea.format_type,
        "target_market": idea.target_market,
        "hook_angle": idea.hook_angle,
        "outline": idea.outline,
        "source_inspiration": idea.source_inspiration,
        "priority": idea.priority,
        "status": idea.status,
        "created_at": idea.created_at.isoformat() if idea.created_at else None,
    }


# ------------------------------------------------------------------ Saved Items
@router.get("/saved-items")
def list_saved_items(
    market: str | None = Query(default=None),
    item_type: str | None = Query(default=None),
    research_status: str | None = Query(default=None),
    collection: str | None = Query(default=None),
    q: str = Query(default=""),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    stmt = select(SavedItem).order_by(SavedItem.created_at.desc())
    if market and market != "all":
        stmt = stmt.where(SavedItem.market_code == market.upper())
    if item_type and item_type != "all":
        stmt = stmt.where(SavedItem.item_type == item_type)
    if research_status and research_status != "all":
        stmt = stmt.where(SavedItem.research_status == research_status)

    serialized = [_serialize_saved(it) for it in db.scalars(stmt).all()]
    collections = sorted({it["collection"] for it in serialized if it.get("collection")})
    if collection and collection != "all":
        serialized = [it for it in serialized if it.get("collection") == collection]
    if q.strip():
        needle = q.strip().lower()
        serialized = [
            it
            for it in serialized
            if needle in it["label"].lower()
            or needle in it["subtitle"].lower()
            or needle in json.dumps(it["metadata"], ensure_ascii=False).lower()
        ]
    return {"items": serialized, "collections": collections, "total": len(serialized)}


@router.post("/saved-items")
def create_or_toggle_saved_item(payload: SavedItemCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    board = _default_board(db)
    existing = db.scalar(
        select(SavedItem).where(
            SavedItem.board_id == board.id,
            SavedItem.item_type == payload.item_type,
            SavedItem.item_id == payload.item_id,
        )
    )
    if existing:
        existing.label = payload.label
        existing.subtitle = payload.subtitle or existing.subtitle
        existing.research_status = payload.research_status or existing.research_status
        existing.decision_label = payload.decision_label or existing.decision_label
        if payload.metadata:
            existing.metadata_json = json.dumps(payload.metadata, ensure_ascii=False)
        db.commit()
        return {"item": _serialize_saved(existing), "created": False}

    item = SavedItem(
        board_id=board.id,
        item_type=payload.item_type,
        item_id=payload.item_id,
        label=payload.label,
        subtitle=payload.subtitle,
        market_code=payload.market_code.upper(),
        research_status=payload.research_status,
        decision_label=payload.decision_label,
        metadata_json=json.dumps(payload.metadata, ensure_ascii=False),
    )
    db.add(item)
    db.commit()
    return {"item": _serialize_saved(item), "created": True}


@router.patch("/saved-items/{saved_id}")
def update_saved_item(saved_id: int, payload: SavedItemUpdate, db: Session = Depends(get_db)) -> dict[str, Any]:
    item = db.get(SavedItem, saved_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy mục đã lưu.")
    if payload.label is not None:
        item.label = payload.label.strip()
    if payload.subtitle is not None:
        item.subtitle = payload.subtitle.strip()
    if payload.research_status is not None:
        item.research_status = payload.research_status
    if payload.decision_label is not None:
        item.decision_label = payload.decision_label
    if payload.metadata is not None:
        item.metadata_json = json.dumps(payload.metadata, ensure_ascii=False)
    db.commit()
    return _serialize_saved(item)


@router.delete("/saved-items/{saved_id}")
def delete_saved_item(saved_id: int, db: Session = Depends(get_db)) -> dict[str, Any]:
    item = db.get(SavedItem, saved_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy mục đã lưu.")
    db.delete(item)
    db.commit()
    return {"deleted_id": saved_id}


@router.get("/saved-items/export.csv")
def export_saved_csv(
    market: str | None = Query(default=None),
    item_type: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> Response:
    bundle = list_saved_items(
        market=market,
        item_type=item_type,
        research_status=None,
        collection=None,
        q="",
        db=db,
    )
    buf = io.StringIO()
    buf.write("\ufeff")  # UTF-8 BOM for Excel on Windows
    writer = csv.writer(buf)
    writer.writerow(["ID", "Loại", "Tên", "Bộ sưu tập / Phụ đề", "Thị trường", "Trạng thái", "Quyết định", "Ngày lưu"])
    for it in bundle["items"]:
        writer.writerow(
            [
                it["id"],
                it["item_type"],
                it["label"],
                it["subtitle"],
                it["market_code"],
                it["research_status"],
                it["decision_label"],
                it["created_at"] or "",
            ]
        )
    return Response(
        content=buf.getvalue().encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="trendscope_saved_items.csv"'},
    )


@router.get("/saved-items/export.xlsx")
def export_workspace_excel(
    market: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    """Export personal saved items, ideas & notes as Excel workbook (excludes API keys & YT cache)."""
    wb = Workbook()
    ws_saved = wb.active
    ws_saved.title = "Da Luu"
    ws_saved.append(["ID", "Loại", "Tên", "Bộ sưu tập", "Thị trường", "Trạng thái", "Quyết định", "Ngày lưu"])
    for it in list_saved_items(
        market=market,
        item_type=None,
        research_status=None,
        collection=None,
        q="",
        db=db,
    )["items"]:
        ws_saved.append(
            [
                it["id"],
                it["item_type"],
                it["label"],
                it["subtitle"],
                it["market_code"],
                it["research_status"],
                it["decision_label"],
                it["created_at"] or "",
            ]
        )

    ws_ideas = wb.create_sheet("Y Tuong Video")
    ws_ideas.append(["ID", "Tiêu đề", "Định dạng", "Thị trường", "Tiến độ", "Mở đầu / Hook", "Dàn ý", "Nguồn cảm hứng"])
    idea_stmt = select(VideoIdea).order_by(VideoIdea.id.asc())
    if market and market != "all":
        idea_stmt = idea_stmt.where(VideoIdea.target_market == market.upper())
    for idea in db.scalars(idea_stmt).all():
        ws_ideas.append(
            [
                idea.id,
                idea.title,
                idea.format_type,
                idea.target_market,
                idea.status,
                idea.hook_angle,
                idea.outline,
                idea.source_inspiration,
            ]
        )

    ws_notes = wb.create_sheet("Ghi Chu Nghien Cuu")
    ws_notes.append(["ID", "Đối tượng", "Mã", "Tiêu đề", "Khán giả", "Kể chuyện", "Mở đầu", "Hình ảnh", "Học hỏi", "Khác biệt", "Ghi chú thêm"])
    for n in db.scalars(select(ResearchNote).order_by(ResearchNote.updated_at.desc())).all():
        ws_notes.append(
            [
                n.id,
                n.target_type,
                n.target_id,
                n.title,
                n.audience_note,
                n.storytelling_note,
                n.hook_note,
                n.visual_style_note,
                n.learnable_points,
                n.differentiation_idea,
                n.freeform_body,
            ]
        )

    out = io.BytesIO()
    wb.save(out)
    out.seek(0)
    return StreamingResponse(
        out,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="trendscope_workspace.xlsx"'},
    )


# ------------------------------------------------------------------ Notes
@router.get("/notes")
def list_notes(
    target_type: str | None = Query(default=None),
    target_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    stmt = select(ResearchNote).order_by(ResearchNote.updated_at.desc())
    if target_type:
        stmt = stmt.where(ResearchNote.target_type == target_type)
    if target_id:
        stmt = stmt.where(ResearchNote.target_id == target_id)
    items = [
        {
            "id": n.id,
            "target_type": n.target_type,
            "target_id": n.target_id,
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
        for n in db.scalars(stmt).all()
    ]
    return {"items": items}


@router.post("/notes")
def upsert_note(payload: NotePayload, db: Session = Depends(get_db)) -> dict[str, Any]:
    board = _default_board(db)
    existing = db.scalar(
        select(ResearchNote).where(
            ResearchNote.board_id == board.id,
            ResearchNote.target_type == payload.target_type,
            ResearchNote.target_id == payload.target_id,
        )
    )
    note = existing or ResearchNote(
        board_id=board.id,
        target_type=payload.target_type,
        target_id=payload.target_id,
    )
    note.title = payload.title
    note.audience_note = payload.audience_note
    note.storytelling_note = payload.storytelling_note
    note.hook_note = payload.hook_note
    note.visual_style_note = payload.visual_style_note
    note.learnable_points = payload.learnable_points
    note.differentiation_idea = payload.differentiation_idea
    note.freeform_body = payload.freeform_body
    if existing is None:
        db.add(note)
    db.commit()
    return {"id": note.id, "saved": True}


# ------------------------------------------------------------------ Video Ideas & Ollama
@router.get("/ideas")
def list_ideas(
    market: str | None = Query(default=None),
    niche_id: int | None = Query(default=None),
    status: str | None = Query(default=None),
    q: str = Query(default=""),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    stmt = select(VideoIdea).order_by(VideoIdea.priority.asc(), VideoIdea.id.desc())
    if market and market != "all":
        stmt = stmt.where(VideoIdea.target_market == market.upper())
    if niche_id:
        stmt = stmt.where(VideoIdea.niche_id == niche_id)
    if status and status != "all":
        stmt = stmt.where(VideoIdea.status == status)

    niches_map = {n.id: n.name for n in db.scalars(select(Niche)).all()}
    items = [_serialize_idea(idea, niches_map.get(idea.niche_id)) for idea in db.scalars(stmt).all()]
    if q.strip():
        needle = q.strip().lower()
        items = [
            it
            for it in items
            if needle in it["title"].lower()
            or needle in it["hook_angle"].lower()
            or needle in it["outline"].lower()
            or needle in (it["niche_name"] or "").lower()
        ]
    return {"items": items, "total": len(items)}


@router.post("/ideas")
def create_idea(payload: IdeaCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    board = _default_board(db)
    idea = VideoIdea(
        board_id=board.id,
        niche_id=payload.niche_id,
        title=payload.title.strip(),
        format_type=payload.format_type,
        target_market=payload.target_market.upper(),
        hook_angle=payload.hook_angle.strip(),
        outline=payload.outline.strip(),
        source_inspiration=payload.source_inspiration.strip(),
        priority=payload.priority,
        status=payload.status,
    )
    db.add(idea)
    db.commit()
    niche = db.get(Niche, idea.niche_id) if idea.niche_id else None
    return _serialize_idea(idea, niche.name if niche else None)


@router.patch("/ideas/{idea_id}")
def update_idea(idea_id: int, payload: IdeaUpdate, db: Session = Depends(get_db)) -> dict[str, Any]:
    idea = db.get(VideoIdea, idea_id)
    if idea is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy ý tưởng video.")
    for field in ("title", "format_type", "hook_angle", "outline", "source_inspiration", "priority", "status", "niche_id"):
        val = getattr(payload, field)
        if val is not None:
            setattr(idea, field, val.strip() if isinstance(val, str) else val)
    if payload.target_market is not None:
        idea.target_market = payload.target_market.upper()
    db.commit()
    niche = db.get(Niche, idea.niche_id) if idea.niche_id else None
    return _serialize_idea(idea, niche.name if niche else None)


@router.delete("/ideas/{idea_id}")
def delete_idea(idea_id: int, db: Session = Depends(get_db)) -> dict[str, Any]:
    idea = db.get(VideoIdea, idea_id)
    if idea is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy ý tưởng video.")
    db.delete(idea)
    db.commit()
    return {"deleted_id": idea_id}


@router.post("/ai/suggest-ideas")
def ai_suggest_ideas_endpoint(payload: OllamaSuggestPayload) -> dict[str, Any]:
    try:
        return suggest_ideas_with_ollama(
            user_notes=payload.notes,
            model_name=payload.model_name,
            base_url=payload.base_url,
            count=payload.count,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


# ------------------------------------------------------------------ Quota, Settings & Safe JSON Backup
@router.get("/quota")
def get_quota_endpoint(
    tz: str = Query(default="Asia/Ho_Chi_Minh"),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return quota_status(db, local_tz=tz)


@router.get("/settings")
def get_settings_endpoint(db: Session = Depends(get_db)) -> dict[str, Any]:
    return public_settings(db)


@router.put("/settings")
def update_settings_endpoint(payload: SettingsUpdatePayload, db: Session = Depends(get_db)) -> dict[str, Any]:
    updates = payload.model_dump(exclude_none=True)
    for key, val in updates.items():
        set_setting(db, key, val, commit=False)
    db.commit()
    return public_settings(db)


@router.post("/settings/youtube-key")
def connect_youtube_api_key(payload: YouTubeKeyPayload, db: Session = Depends(get_db)) -> dict[str, Any]:
    try:
        set_session_api_key(payload.api_key, consent=payload.consent)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return public_settings(db)


@router.post("/settings/youtube-disconnect")
def disconnect_youtube_endpoint(db: Session = Depends(get_db)) -> dict[str, Any]:
    cleared = disconnect_youtube_and_purge_cache(db)
    return {"cleared": cleared, "settings": public_settings(db)}


@router.post("/cache/purge")
def manual_purge_expired_cache(db: Session = Depends(get_db)) -> dict[str, Any]:
    return purge_expired_youtube_cache(db)


@router.get("/backup/export")
def export_safe_json_backup(db: Session = Depends(get_db)) -> Response:
    """Export personal items, notes, ideas, niches & user Trends JSON.

    STRICT POLICY (PLAN.md §10.3 & PDF p.6, p.28, p.32 #6):
    Never export YouTube API cache or API keys.
    """
    user_imports = list(
        db.scalars(select(TrendImport).where(TrendImport.source_label != "demo_sample")).all()
    )
    user_import_ids = [imp.id for imp in user_imports]
    user_values = (
        list(db.scalars(select(TrendValue).where(TrendValue.import_id.in_(user_import_ids))).all())
        if user_import_ids
        else []
    )
    kw_map = {k.id: k for k in db.scalars(select(Keyword)).all()}

    payload = {
        "schema_version": "1.0",
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "excludes": ["youtube_api_key", "youtube_search_cache", "video_cache", "channel_cache"],
        "niches": [
            {
                "slug": n.slug,
                "name": n.name,
                "level": n.level,
                "description": n.description,
                "market_code": n.market_code,
                "source_type": n.source_type,
                "feasibility_scores_json": n.feasibility_scores_json,
                "feasibility_total": n.feasibility_total,
                "position_x": n.position_x,
                "position_y": n.position_y,
            }
            for n in db.scalars(select(Niche)).all()
        ],
        "niche_edges": [
            {
                "parent_slug": db.get(Niche, e.parent_niche_id).slug,
                "child_slug": db.get(Niche, e.child_niche_id).slug,
                "relation_type": e.relation_type,
            }
            for e in db.scalars(select(NicheEdge)).all()
            if db.get(Niche, e.parent_niche_id) and db.get(Niche, e.child_niche_id)
        ],
        "saved_items": [_serialize_saved(s) for s in db.scalars(select(SavedItem)).all()],
        "research_notes": [
            {
                "target_type": n.target_type,
                "target_id": n.target_id,
                "title": n.title,
                "audience_note": n.audience_note,
                "storytelling_note": n.storytelling_note,
                "hook_note": n.hook_note,
                "visual_style_note": n.visual_style_note,
                "learnable_points": n.learnable_points,
                "differentiation_idea": n.differentiation_idea,
                "freeform_body": n.freeform_body,
            }
            for n in db.scalars(select(ResearchNote)).all()
        ],
        "video_ideas": [
            {
                "title": i.title,
                "format_type": i.format_type,
                "target_market": i.target_market,
                "hook_angle": i.hook_angle,
                "outline": i.outline,
                "source_inspiration": i.source_inspiration,
                "priority": i.priority,
                "status": i.status,
            }
            for i in db.scalars(select(VideoIdea)).all()
        ],
        "user_trend_imports": [
            {
                "filename": imp.filename,
                "file_hash_sha256": imp.file_hash_sha256,
                "csv_type": imp.csv_type,
                "market_code": imp.market_code,
                "property_name": imp.property_name,
                "timeframe": imp.timeframe,
                "category": imp.category,
                "comparison_group": imp.comparison_group,
                "row_count": imp.row_count,
                "period_start": imp.period_start,
                "period_end": imp.period_end,
                "values": [
                    {
                        "keyword": kw_map[v.keyword_id].original_text,
                        "language": kw_map[v.keyword_id].language,
                        "record_type": v.record_type,
                        "point_date": v.point_date,
                        "interest_index": v.interest_index,
                        "growth_percent": v.growth_percent,
                        "is_breakout": v.is_breakout,
                        "raw_growth_label": v.raw_growth_label,
                        "region_name": v.region_name,
                    }
                    for v in user_values
                    if v.import_id == imp.id and v.keyword_id in kw_map
                ],
            }
            for imp in user_imports
        ],
    }

    content = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
    return Response(
        content=content,
        media_type="application/json; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="trendscope_backup.json"'},
    )


@router.post("/backup/import")
async def import_safe_json_backup(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Non-destructive restore: add missing items by identifier without overwriting edited notes (PDF p.20 & p.32 #6)."""
    raw = await file.read()
    try:
        data = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=400, detail="Tệp JSON sao lưu không hợp lệ.") from exc

    board = _default_board(db)
    added = {"niches": 0, "saved_items": 0, "notes": 0, "ideas": 0, "trend_imports": 0}

    for n_data in data.get("niches", []):
        slug = n_data.get("slug")
        if not slug or db.scalar(select(Niche).where(Niche.slug == slug)):
            continue
        lvl = int(n_data.get("level", 3))
        db.add(
            Niche(
                slug=slug,
                name=n_data.get("name", slug),
                level=lvl,
                level_label=LEVEL_LABELS.get(lvl, "Ngách"),
                description=n_data.get("description", ""),
                market_code=n_data.get("market_code", "US"),
                source_type=n_data.get("source_type", "manual"),
                feasibility_scores_json=n_data.get("feasibility_scores_json", "{}"),
                feasibility_total=float(n_data.get("feasibility_total", 0.0)),
                position_x=float(n_data.get("position_x", 0.0)),
                position_y=float(n_data.get("position_y", 0.0)),
            )
        )
        added["niches"] += 1
    db.flush()

    for s_data in data.get("saved_items", []):
        exists = db.scalar(
            select(SavedItem).where(
                SavedItem.board_id == board.id,
                SavedItem.item_type == s_data.get("item_type"),
                SavedItem.item_id == str(s_data.get("item_id")),
            )
        )
        if exists:
            continue
        db.add(
            SavedItem(
                board_id=board.id,
                item_type=s_data.get("item_type", "keyword"),
                item_id=str(s_data.get("item_id", "")),
                label=s_data.get("label", ""),
                subtitle=s_data.get("subtitle", ""),
                market_code=s_data.get("market_code", "US"),
                research_status=s_data.get("research_status", "new"),
                decision_label=s_data.get("decision_label", ""),
                metadata_json=json.dumps(s_data.get("metadata", {}), ensure_ascii=False),
            )
        )
        added["saved_items"] += 1

    for note_data in data.get("research_notes", []):
        exists_note = db.scalar(
            select(ResearchNote).where(
                ResearchNote.board_id == board.id,
                ResearchNote.target_type == note_data.get("target_type"),
                ResearchNote.target_id == str(note_data.get("target_id")),
            )
        )
        if exists_note:
            # Never overwrite user's already-edited local note!
            continue
        db.add(
            ResearchNote(
                board_id=board.id,
                target_type=note_data.get("target_type", "channel"),
                target_id=str(note_data.get("target_id", "")),
                title=note_data.get("title", ""),
                audience_note=note_data.get("audience_note", ""),
                storytelling_note=note_data.get("storytelling_note", ""),
                hook_note=note_data.get("hook_note", ""),
                visual_style_note=note_data.get("visual_style_note", ""),
                learnable_points=note_data.get("learnable_points", ""),
                differentiation_idea=note_data.get("differentiation_idea", ""),
                freeform_body=note_data.get("freeform_body", ""),
            )
        )
        added["notes"] += 1

    for idea_data in data.get("video_ideas", []):
        exists_idea = db.scalar(
            select(VideoIdea).where(
                VideoIdea.board_id == board.id,
                VideoIdea.title == idea_data.get("title"),
                VideoIdea.target_market == idea_data.get("target_market", "US"),
            )
        )
        if exists_idea:
            continue
        db.add(
            VideoIdea(
                board_id=board.id,
                title=idea_data.get("title", ""),
                format_type=idea_data.get("format_type", "long"),
                target_market=idea_data.get("target_market", "US"),
                hook_angle=idea_data.get("hook_angle", ""),
                outline=idea_data.get("outline", ""),
                source_inspiration=idea_data.get("source_inspiration", ""),
                priority=int(idea_data.get("priority", 2)),
                status=idea_data.get("status", "draft"),
            )
        )
        added["ideas"] += 1

    for imp_data in data.get("user_trend_imports", []):
        fhash = imp_data.get("file_hash_sha256")
        if not fhash or db.scalar(select(TrendImport).where(TrendImport.file_hash_sha256 == fhash)):
            continue
        imp = TrendImport(
            filename=imp_data.get("filename", "restored.csv"),
            file_hash_sha256=fhash,
            csv_type=imp_data.get("csv_type", "relatedQueries"),
            market_code=imp_data.get("market_code", "US"),
            property_name=imp_data.get("property_name", "YouTube Search"),
            timeframe=imp_data.get("timeframe", "30d"),
            category=imp_data.get("category", "All categories"),
            comparison_group=imp_data.get("comparison_group", f"restored:{fhash[:10]}"),
            row_count=int(imp_data.get("row_count", 0)),
            period_start=imp_data.get("period_start"),
            period_end=imp_data.get("period_end"),
            source_label="user_upload",
        )
        db.add(imp)
        db.flush()
        for v_data in imp_data.get("values", []):
            kw = get_or_create_keyword(
                db,
                v_data.get("keyword", ""),
                v_data.get("language", "en"),
                market_code=imp.market_code,
                source="trends_csv",
            )
            db.add(
                TrendValue(
                    import_id=imp.id,
                    keyword_id=kw.id,
                    market_code=imp.market_code,
                    property_name=imp.property_name,
                    record_type=v_data.get("record_type", "rising"),
                    timeframe=imp.timeframe,
                    point_date=v_data.get("point_date"),
                    interest_index=v_data.get("interest_index"),
                    growth_percent=v_data.get("growth_percent"),
                    is_breakout=bool(v_data.get("is_breakout", False)),
                    raw_growth_label=v_data.get("raw_growth_label"),
                    region_name=v_data.get("region_name"),
                    comparison_group=imp.comparison_group,
                )
            )
        added["trend_imports"] += 1

    db.commit()
    return {
        "restored": added,
        "message": "Đã khôi phục các mục chưa có mà không ghi đè nội dung bạn đã chỉnh sửa.",
    }
