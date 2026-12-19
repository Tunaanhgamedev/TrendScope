"""02, 03 & 07. Trends CSV import/preview, Keyword Research & 3-Market Comparison endpoints."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from backend.connectors.trends_csv_parser import TrendsCsvError, parse_trends_csv, sha256_bytes
from backend.database.connection import get_db
from backend.database.models import (
    Keyword,
    Market,
    Niche,
    NicheKeyword,
    SavedItem,
    TrendImport,
)
from backend.services.settings_service import get_setting, set_setting
from backend.services.trend_analysis_service import keyword_trend_table
from backend.services.trends_import_service import import_trends_file, load_sample_trends

router = APIRouter(prefix="/api", tags=["trends-keywords"])

MAX_CSV_BYTES = 4 * 1024 * 1024  # 4 MB per file (PDF p.7)


class CompareKeywordsRequest(BaseModel):
    keyword_ids: list[int] = Field(..., min_length=1, max_length=5)
    market_code: str = "US"
    data_mode: str | None = None


class SavedFilterPayload(BaseModel):
    name: str
    market_code: str = "US"
    timeframe: str = "7d"
    filter_type: str = "all"
    category: str = "all"
    query: str = ""


@router.post("/trends/preview")
async def preview_trends_csv(
    files: list[UploadFile] = File(...),
    csv_type: str | None = Form(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Preview CSV structure, keyword count & duplicate status before confirming import (PDF p.7)."""
    previews: list[dict[str, Any]] = []
    for f in files:
        raw = await f.read()
        fname = f.filename or "upload.csv"
        if len(raw) > MAX_CSV_BYTES:
            previews.append(
                {
                    "filename": fname,
                    "status": "error",
                    "message": "Tệp vượt quá giới hạn 4 MB/tệp.",
                }
            )
            continue
        file_hash = sha256_bytes(raw)
        existing = db.scalar(select(TrendImport).where(TrendImport.file_hash_sha256 == file_hash))
        try:
            override = None if csv_type in (None, "", "auto") else csv_type
            parsed = parse_trends_csv(raw, fname, override)
            previews.append(
                {
                    "filename": fname,
                    "status": "duplicate" if existing else "ready",
                    "csv_type": parsed.csv_type,
                    "encoding": parsed.encoding,
                    "detected_market": parsed.detected_market,
                    "timeframe": parsed.timeframe,
                    "category": parsed.category,
                    "row_count": len(parsed.records),
                    "keywords_count": len(parsed.keywords),
                    "keywords_preview": parsed.keywords[:6],
                    "existing_import_id": existing.id if existing else None,
                    "message": "Tệp này đã từng được nhập trước đó." if existing else "Hợp lệ, sẵn sàng nhập.",
                }
            )
        except TrendsCsvError as exc:
            previews.append(
                {
                    "filename": fname,
                    "status": "error",
                    "message": str(exc),
                }
            )
    return {"files": previews}


@router.post("/trends/import")
async def upload_trends_csv(
    files: list[UploadFile] = File(...),
    market_code: str = Form(default="US"),
    timeframe: str = Form(default="30d"),
    csv_type: str | None = Form(default=None),
    property_name: str = Form(default="YouTube Search"),
    switch_to_live: bool = Form(default=True),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    results: list[dict[str, Any]] = []
    override = None if csv_type in (None, "", "auto") else csv_type
    for f in files:
        raw = await f.read()
        fname = f.filename or "upload.csv"
        if len(raw) > MAX_CSV_BYTES:
            results.append(
                {
                    "status": "error",
                    "filename": fname,
                    "message": "Tệp vượt quá 4 MB/tệp.",
                    "rows_inserted": 0,
                }
            )
            continue
        res = import_trends_file(
            db=db,
            content=raw,
            filename=fname,
            market_code=market_code,
            timeframe=timeframe,
            csv_type=override,
            property_name=property_name,
            source_label="user_upload",
        )
        results.append(res)

    if switch_to_live and any(r.get("status") == "imported" for r in results):
        set_setting(db, "data_mode", "live")

    return {
        "results": results,
        "imported_files": sum(1 for r in results if r.get("status") == "imported"),
        "duplicate_files": sum(1 for r in results if r.get("status") == "duplicate"),
        "error_files": sum(1 for r in results if r.get("status") == "error"),
    }


@router.post("/trends/load-samples")
def reload_sample_trends_endpoint(db: Session = Depends(get_db)) -> dict[str, Any]:
    results = load_sample_trends(db)
    return {"results": results}


@router.get("/trends/imports")
def list_trend_imports(
    market: str | None = Query(default=None),
    data_mode: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    effective_mode = data_mode or str(get_setting(db, "data_mode", "demo"))
    stmt = select(TrendImport).order_by(TrendImport.imported_at.desc())
    if market:
        stmt = stmt.where(TrendImport.market_code == market.upper())
    if effective_mode == "demo":
        stmt = stmt.where(TrendImport.source_label == "demo_sample")
    elif effective_mode == "live":
        stmt = stmt.where(TrendImport.source_label != "demo_sample")

    items = [
        {
            "id": imp.id,
            "filename": imp.filename,
            "csv_type": imp.csv_type,
            "market_code": imp.market_code,
            "property_name": imp.property_name,
            "timeframe": imp.timeframe,
            "category": imp.category,
            "comparison_group": imp.comparison_group,
            "row_count": imp.row_count,
            "period_start": imp.period_start,
            "period_end": imp.period_end,
            "source_label": imp.source_label,
            "imported_at": imp.imported_at.isoformat() if imp.imported_at else None,
        }
        for imp in db.scalars(stmt).all()
    ]
    return {"imports": items}


@router.delete("/trends/imports/{import_id}")
def delete_trend_import(import_id: int, db: Session = Depends(get_db)) -> dict[str, Any]:
    imp = db.get(TrendImport, import_id)
    if imp is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy lô dữ liệu Trends này.")
    db.execute(delete(TrendImport).where(TrendImport.id == import_id))
    db.commit()
    return {"deleted_id": import_id, "message": "Đã xóa lô dữ liệu CSV khỏi cơ sở dữ liệu."}


@router.get("/trends")
def list_trends(
    market: str = Query(default="US"),
    filter_type: str = Query(default="all"),  # all | rising | breakout | top
    category: str = Query(default="all"),
    sort_by: str = Query(default="growth"),  # growth | top | score
    q: str = Query(default=""),
    data_mode: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    market_code = market.upper()
    effective_mode = data_mode or str(get_setting(db, "data_mode", "demo"))
    rows = keyword_trend_table(db, market_code, search=q or None, data_mode=effective_mode)

    categories = sorted({r["category"] for r in rows if r.get("category")})
    if category and category != "all":
        rows = [r for r in rows if r["category"].lower() == category.lower()]

    if filter_type == "breakout":
        rows = [r for r in rows if r["is_breakout"]]
    elif filter_type == "rising":
        rows = [r for r in rows if r["is_breakout"] or (r["growth_percent"] is not None and r["growth_percent"] > 0)]
    elif filter_type == "top":
        rows = [r for r in rows if r["top_index"] is not None]

    if sort_by == "top":
        rows.sort(key=lambda r: (r["top_index"] if r["top_index"] is not None else -1.0), reverse=True)
    elif sort_by == "score":
        rows.sort(
            key=lambda r: (
                r["trend"]["score"] if r["trend"]["score"] is not None else -1.0,
                1e9 if r["is_breakout"] else (r["growth_percent"] or -1.0),
            ),
            reverse=True,
        )
    else:
        rows.sort(
            key=lambda r: (
                1e9 if r["is_breakout"] else (r["growth_percent"] if r["growth_percent"] is not None else -1e9),
                r["top_index"] or 0.0,
            ),
            reverse=True,
        )

    saved_set = {
        s.lower()
        for s in db.scalars(
            select(SavedItem.item_id).where(
                SavedItem.market_code == market_code,
                SavedItem.item_type == "keyword",
            )
        ).all()
    }
    for row in rows:
        row["is_saved"] = row["keyword"].lower() in saved_set or str(row["keyword_id"]) in saved_set

    return {
        "market_code": market_code,
        "data_mode": effective_mode,
        "categories": categories,
        "total": len(rows),
        "items": rows,
    }


@router.get("/keywords")
def search_keywords(
    market: str = Query(default="US"),
    q: str = Query(default=""),
    data_mode: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    res = list_trends(
        market=market,
        filter_type="all",
        category="all",
        sort_by="growth",
        q=q,
        data_mode=data_mode,
        db=db,
    )
    saved_filters = get_setting(db, "saved_keyword_filters", []) or []
    recent_history = get_setting(db, f"recent_keywords_{market.upper()}", []) or []
    res["saved_filters"] = saved_filters
    res["recent_history"] = recent_history[:6]
    return res


@router.post("/keywords/saved-filters")
def save_keyword_filter(payload: SavedFilterPayload, db: Session = Depends(get_db)) -> dict[str, Any]:
    current: list[dict[str, Any]] = list(get_setting(db, "saved_keyword_filters", []) or [])
    entry = payload.model_dump()
    current = [f for f in current if f.get("name") != entry["name"]]
    current.insert(0, entry)
    set_setting(db, "saved_keyword_filters", current[:15])
    return {"saved_filters": current[:15]}


@router.delete("/keywords/history")
def clear_keyword_history(
    market: str = Query(default="US"),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    set_setting(db, f"recent_keywords_{market.upper()}", [])
    return {"cleared": True, "market_code": market.upper()}


@router.get("/keywords/{keyword_id}")
def get_keyword_detail(
    keyword_id: int,
    market: str = Query(default="US"),
    data_mode: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    kw = db.get(Keyword, keyword_id)
    if kw is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy từ khóa này.")
    market_code = (market or kw.market_code or "US").upper()
    effective_mode = data_mode or str(get_setting(db, "data_mode", "demo"))

    # Record into up-to-6 recent viewed topics per market (PDF p.28)
    hist_key = f"recent_keywords_{market_code}"
    recent = [
        item
        for item in (get_setting(db, hist_key, []) or [])
        if item.get("keyword_id") != kw.id
    ]
    recent.insert(0, {"keyword_id": kw.id, "keyword": kw.original_text, "market_code": market_code})
    set_setting(db, hist_key, recent[:6])

    table = keyword_trend_table(db, market_code, data_mode=effective_mode)
    row = next((r for r in table if r["keyword_id"] == keyword_id), None)
    if row is None:
        row = {
            "keyword_id": kw.id,
            "keyword": kw.original_text,
            "category": kw.category or "Khám phá chung",
            "language": kw.language,
            "market_code": market_code,
            "growth_percent": None,
            "is_breakout": False,
            "raw_growth_label": None,
            "top_index": None,
            "sparkline": [],
            "series_comparison_group": None,
            "trend": {
                "score": None,
                "components": {"G": None, "I": None, "P": None, "M": None},
                "rating_label": "Chưa đủ dữ liệu",
                "rating_action": "Cần nhập chuỗi thời gian và tệp tăng trưởng cho từ khóa này.",
                "partial_data": True,
                "missing_components": ["G", "I", "P", "M"],
            },
            "niches": [],
            "sources": [],
        }

    # Sibling keywords sharing the same niche(s)
    niche_ids = [int(n["id"]) for n in row["niches"]]
    siblings: list[dict[str, Any]] = []
    if niche_ids:
        sib_rows = db.execute(
            select(Keyword)
            .join(NicheKeyword, NicheKeyword.keyword_id == Keyword.id)
            .where(NicheKeyword.niche_id.in_(niche_ids), Keyword.id != kw.id)
        ).scalars().all()
        seen_ids: set[int] = set()
        for s in sib_rows:
            if s.id not in seen_ids:
                seen_ids.add(s.id)
                siblings.append({"keyword_id": s.id, "keyword": s.original_text, "language": s.language})

    is_saved = (
        db.scalar(
            select(SavedItem).where(
                SavedItem.item_type == "keyword",
                SavedItem.market_code == market_code,
                SavedItem.item_id.in_([kw.original_text, str(kw.id)]),
            )
        )
        is not None
    )
    row["is_saved"] = is_saved
    row["related_keywords"] = siblings[:10]
    return row


@router.post("/keywords/compare")
def compare_keywords(
    payload: CompareKeywordsRequest,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Compare up to 5 keywords from the SAME timeline export (PDF p.10 & p.32 Test #2)."""
    market_code = payload.market_code.upper()
    effective_mode = payload.data_mode or str(get_setting(db, "data_mode", "demo"))
    table = keyword_trend_table(db, market_code, data_mode=effective_mode)
    by_id = {r["keyword_id"]: r for r in table}

    selected: list[dict[str, Any]] = []
    for kid in payload.keyword_ids:
        if kid not in by_id:
            raise HTTPException(status_code=404, detail=f"Từ khóa #{kid} chưa có dữ liệu ở thị trường {market_code}.")
        row = by_id[kid]
        if not row["sparkline"] or not row.get("series_comparison_group"):
            raise HTTPException(
                status_code=400,
                detail=f"Từ khóa '{row['keyword']}' chưa có chuỗi thời gian (multiTimeline) để vẽ biểu đồ so sánh.",
            )
        selected.append(row)

    groups = {r["series_comparison_group"] for r in selected}
    if len(groups) > 1:
        raise HTTPException(
            status_code=400,
            detail=(
                "Không thể so sánh trực tiếp các chuỗi đến từ hai tệp Google Trends độc lập "
                "(mỗi tệp có mốc chuẩn hóa 100 riêng). Hãy xuất các từ khóa này trong cùng một lần so sánh."
            ),
        )

    return {
        "market_code": market_code,
        "comparison_group": next(iter(groups)),
        "series": [
            {
                "keyword_id": r["keyword_id"],
                "keyword": r["keyword"],
                "points": r["sparkline"],
                "growth_percent": r["growth_percent"],
                "is_breakout": r["is_breakout"],
                "top_index": r["top_index"],
                "trend_score": r["trend"]["score"],
            }
            for r in selected
        ],
    }


@router.get("/markets/compare")
def compare_three_markets(
    topic_slug: str = Query(default="ai-cat-stories"),
    us_query: str = Query(default=""),
    vn_query: str = Query(default=""),
    jp_query: str = Query(default=""),
    data_mode: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Compare localized keyword expressions across US, VN, and JP (PLAN.md §8.3 & PDF p.13)."""
    effective_mode = data_mode or str(get_setting(db, "data_mode", "demo"))

    # Build topic presets from niches that have multi-market localized keywords
    all_niches = list(db.scalars(select(Niche).order_by(Niche.level.asc(), Niche.id.asc())).all())
    presets: list[dict[str, Any]] = []
    selected_defaults = {"US": "", "VN": "", "JP": ""}

    for n in all_niches:
        links = db.scalars(select(NicheKeyword).where(NicheKeyword.niche_id == n.id)).all()
        by_mkt: dict[str, str] = {}
        for lk in links:
            if lk.market_code not in by_mkt and lk.localized_query:
                by_mkt[lk.market_code] = lk.localized_query
        if len(by_mkt) >= 2:
            presets.append(
                {
                    "slug": n.slug,
                    "name": n.name,
                    "queries": {
                        "US": by_mkt.get("US", n.name),
                        "VN": by_mkt.get("VN", n.name),
                        "JP": by_mkt.get("JP", n.name),
                    },
                }
            )
            if n.slug == topic_slug:
                selected_defaults = {
                    "US": by_mkt.get("US", ""),
                    "VN": by_mkt.get("VN", ""),
                    "JP": by_mkt.get("JP", ""),
                }

    queries = {
        "US": us_query.strip() or selected_defaults["US"] or "AI Cat Story",
        "VN": vn_query.strip() or selected_defaults["VN"] or "chuyện mèo AI",
        "JP": jp_query.strip() or selected_defaults["JP"] or "AI猫動画",
    }

    columns: list[dict[str, Any]] = []
    for code in ("US", "VN", "JP"):
        mkt = db.get(Market, code)
        q_text = queries[code]
        table = keyword_trend_table(db, code, data_mode=effective_mode)
        exact = next((r for r in table if r["keyword"].lower() == q_text.lower()), None)
        if exact is None and q_text:
            exact = next((r for r in table if q_text.lower() in r["keyword"].lower()), None)

        columns.append(
            {
                "market_code": code,
                "market_name": mkt.name if mkt else code,
                "language": mkt.language if mkt else "en",
                "query": q_text,
                "matched": exact is not None,
                "keyword_id": exact["keyword_id"] if exact else None,
                "growth_percent": exact["growth_percent"] if exact else None,
                "is_breakout": exact["is_breakout"] if exact else False,
                "raw_growth_label": exact["raw_growth_label"] if exact else None,
                "top_index": exact["top_index"] if exact else None,
                "sparkline": exact["sparkline"] if exact else [],
                "trend_score": exact["trend"]["score"] if exact else None,
                "google_trends_url": (
                    f"https://trends.google.com/trends/explore?geo={code}&gprop=youtube&q={q_text}"
                ),
            }
        )

    return {
        "topic_slug": topic_slug,
        "data_mode": effective_mode,
        "presets": presets,
        "columns": columns,
        "disclaimer": (
            "Tỷ lệ tăng trưởng (%) và mốc Top 0–100 phản ánh biến động nội bộ tại từng quốc gia. "
            "Không thể suy ra số lượt tìm kiếm tuyệt đối hay so sánh trực tiếp quy mô dân số tìm kiếm giữa hai nước."
        ),
    }
